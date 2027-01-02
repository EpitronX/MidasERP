// Envoi d'e-mails transactionnels via Brevo (API SMTP v3).
//
// Dégradation silencieuse si BREVO_CLE_API_TRANSACTIONNEL est absent /
// sentinel (pattern estSentinelleEnv/D13) : aucun throw vers l'appelant,
// un échec d'envoi ne doit jamais faire échouer une action métier.
//
// Réutilisable par les notifications métier (confirmation billet, rappels,
// alertes quota). Voir aussi src/lib/notification-feedback.ts (même API).

import { estSentinelleEnv } from "@/lib/env";

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

// Délai maximal de l'appel sortant (10 s), cohérent avec le standard du
// repo (notification-feedback.ts, webhooks.ts, registre-cache.ts).
const DELAI_APPEL_BREVO_MS = 10_000;

export type EmailBrevo = {
  destinataire: string;
  nomDestinataire?: string | null;
  sujet: string;
  texte: string;
};

function lireCleApi(): string | undefined {
  const valeur = process.env.BREVO_CLE_API_TRANSACTIONNEL;
  if (typeof valeur !== "string") return undefined;
  const nettoyee = valeur.trim();
  if (nettoyee === "" || estSentinelleEnv(nettoyee)) return undefined;
  return nettoyee;
}

function lireExpediteur(): string {
  const explicite = process.env.FEEDBACK_EMAIL_EXPEDITEUR;
  if (typeof explicite === "string") {
    const nettoyee = explicite.trim();
    if (nettoyee !== "" && !estSentinelleEnv(nettoyee)) return nettoyee;
  }
  const destinataire = process.env.FEEDBACK_EMAIL_DESTINATAIRE;
  if (typeof destinataire === "string") {
    const nettoyee = destinataire.trim();
    if (nettoyee !== "" && !estSentinelleEnv(nettoyee)) return nettoyee;
  }
  return "no-reply@midaserp.local";
}

export function estBrevoEmailConfigure(): boolean {
  return lireCleApi() !== undefined;
}

export async function envoyerEmailBrevo(email: EmailBrevo): Promise<boolean> {
  const cleApi = lireCleApi();
  if (!cleApi) return false;

  const destinataire = email.destinataire.trim();
  if (destinataire === "") return false;

  try {
    const reponse = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "api-key": cleApi,
      },
      body: JSON.stringify({
        sender: { name: "MIDAS ERP", email: lireExpediteur() },
        to: [
          {
            email: destinataire,
            ...(email.nomDestinataire?.trim()
              ? { name: email.nomDestinataire.trim() }
              : {}),
          },
        ],
        subject: email.sujet,
        textContent: email.texte,
      }),
      signal: AbortSignal.timeout(DELAI_APPEL_BREVO_MS),
    });
    if (!reponse.ok) {
      console.error(
        `[brevo] Envoi email échoué (HTTP ${reponse.status}) pour ${destinataire}`,
      );
      return false;
    }
    return true;
  } catch (erreur) {
    console.error("Échec de l'envoi email Brevo :", erreur);
    return false;
  }
}

// Envoie le même message à plusieurs destinataires (best-effort, en parallèle).
// Retourne le nombre d'envois réussis.
export async function envoyerEmailBrevoLot(
  destinataires: Array<{ email: string; nom?: string | null }>,
  sujet: string,
  texte: string,
): Promise<number> {
  if (!estBrevoEmailConfigure()) return 0;
  const uniques = [...new Map(destinataires.map((d) => [d.email.trim().toLowerCase(), d])).values()]
    .filter((d) => d.email.trim() !== "");
  if (uniques.length === 0) return 0;
  const resultats = await Promise.allSettled(
    uniques.map((d) =>
      envoyerEmailBrevo({
        destinataire: d.email,
        nomDestinataire: d.nom,
        sujet,
        texte,
      }),
    ),
  );
  return resultats.filter((r) => r.status === "fulfilled" && r.value === true).length;
}
