// Notification email à l'équipe MIDAS pour chaque nouvelle demande
// d'amélioration / retour utilisateur (voir src/db/schema-metier.ts,
// demandesAmelioration ; choix "Formulaire en base + email admin" du
// bouton de feedback). Repose sur l'API transactionnelle Brevo, déjà le
// prestataire email de l'écosystème MIDAS (voir src/lib/brevo-quota.ts).
//
// Désactivée par défaut si BREVO_CLE_API_TRANSACTIONNEL ou
// FEEDBACK_EMAIL_DESTINATAIRE ne sont pas configurés, et jamais
// d'exception propagée : un échec de notification ne doit jamais faire
// échouer l'enregistrement du retour lui-même (même logique de défense
// que src/lib/push.ts).

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

// Délai maximal de l'appel sortant vers l'API Brevo, constant et documenté :
// 10 s, en cohérence avec le standard du repo (cf. AbortSignal.timeout de
// src/lib/universign.ts T-050, webhooks.ts, registre-cache.ts). Le signal
// borne aussi la lecture du corps de réponse : pas de socket maintenue
// ouverte au-delà du délai (les timeouts par défaut d'undici iraient
// jusqu'à ~300 s), ce qui bloquerait inutilement la route appelante.
const DELAI_APPEL_BREVO_MS = 10_000;

export type ContenuFeedback = {
  titre: string;
  description: string | null;
  page: string | null;
  auteurNom: string | null;
  auteurEmail: string | null;
};

export function estNotificationFeedbackConfiguree(): boolean {
  return Boolean(
    process.env.BREVO_CLE_API_TRANSACTIONNEL &&
      process.env.FEEDBACK_EMAIL_DESTINATAIRE,
  );
}

// Pure et testable séparément de l'appel réseau.
export function construireMessageFeedback(contenu: ContenuFeedback): {
  sujet: string;
  corps: string;
} {
  const lignes = [
    contenu.auteurNom
      ? `De : ${contenu.auteurNom} (${contenu.auteurEmail ?? "e-mail inconnu"})`
      : "De : utilisateur inconnu",
    contenu.page ? `Page : ${contenu.page}` : null,
    "",
    contenu.description?.trim() || "(pas de détail renseigné)",
  ].filter((ligne): ligne is string => ligne !== null);

  return {
    sujet: `[MIDAS ERP] Nouveau retour utilisateur : ${contenu.titre}`,
    corps: lignes.join("\n"),
  };
}

export async function notifierNouveauFeedback(
  contenu: ContenuFeedback,
): Promise<void> {
  if (!estNotificationFeedbackConfiguree()) return;

  try {
    const { sujet, corps } = construireMessageFeedback(contenu);
    const expediteur =
      process.env.FEEDBACK_EMAIL_EXPEDITEUR ||
      process.env.FEEDBACK_EMAIL_DESTINATAIRE!;

    await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "api-key": process.env.BREVO_CLE_API_TRANSACTIONNEL!,
      },
      body: JSON.stringify({
        sender: { name: "MIDAS ERP", email: expediteur },
        to: [{ email: process.env.FEEDBACK_EMAIL_DESTINATAIRE }],
        subject: sujet,
        textContent: corps,
      }),
      signal: AbortSignal.timeout(DELAI_APPEL_BREVO_MS),
    });
  } catch (erreur) {
    console.error(
      "Échec de la notification email de retour utilisateur :",
      erreur,
    );
  }
}
