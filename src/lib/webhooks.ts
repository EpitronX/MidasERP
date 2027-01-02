import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { and, asc, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { webhooksAbonnements, webhooksLivraisons } from "@/db/schema-webhooks";

// Webhooks sortants (Phase 1, P1.11) : le declenchement met en file une
// livraison par abonnement actif (aucun appel HTTP dans le flux de la
// requete utilisateur) ; le traitement effectif est fait par le script cron
// src/scripts/dispatcher-webhooks.ts ou POST /api/webhooks/dispatch.

export const TENTATIVES_MAX_WEBHOOK = 8;
// Backoff exponentiel plafonne entre deux tentatives (1 min, 5 min, 30 min,
// 2 h, 6 h, 12 h, 24 h, 24 h).
const DELAIS_MINUTES = [1, 5, 30, 120, 360, 720, 1440, 1440];

export function genererSecretWebhook(): string {
  return randomBytes(32).toString("hex");
}

export function signerCharge(secret: string, corps: string): string {
  return createHmac("sha256", secret).update(corps).digest("hex");
}

// Enveloppe commune a toute livraison : c'est cette chaine exacte qui est
// signee puis envoyee comme corps HTTP.
export function corpsLivraison(evenement: string, charge: unknown): string {
  return JSON.stringify({ evenement, donnees: charge });
}

// tentatives = nombre d'echecs deja subis (1 au premier echec). Renvoie la
// date de la prochaine tentative apres un nouvel echec.
export function prochaineTentative(tentatives: number, maintenant: Date): Date {
  const index = Math.min(Math.max(tentatives - 1, 0), DELAIS_MINUTES.length - 1);
  return new Date(maintenant.getTime() + DELAIS_MINUTES[index] * 60_000);
}

// Le secret d'un abonnement ne quitte jamais le serveur apres sa creation.
export function sansSecret<T extends { secret: string }>(abonnement: T): Omit<T, "secret"> {
  const { secret, ...reste } = abonnement;
  void secret;
  return reste;
}

// Comparaison a temps constant du secret partage du dispatch HTTP.
export function secretDispatchValide(recu: string | null, attendu: string | undefined): boolean {
  if (!recu || !attendu) return false;
  const fourni = Buffer.from(recu, "utf8");
  const attenduBuffer = Buffer.from(attendu, "utf8");
  return fourni.length === attenduBuffer.length && timingSafeEqual(fourni, attenduBuffer);
}

// Met en file les livraisons pour un evenement metier. Ne doit jamais faire
// echouer l'ecriture metier qui l'appelle : toute erreur est journalisee.
export async function declencherWebhook(evenement: string, charge: unknown): Promise<void> {
  try {
    const abonnes = await db
      .select()
      .from(webhooksAbonnements)
      .where(eq(webhooksAbonnements.actif, true));

    const concernes = abonnes.filter((abonnement) => abonnement.evenements.includes(evenement));
    if (concernes.length === 0) return;

    await db.insert(webhooksLivraisons).values(
      concernes.map((abonnement) => ({
        abonnementId: abonnement.id,
        evenement,
        charge,
      })),
    );
  } catch (erreur) {
    console.error(
      `[webhooks] Echec de mise en file de "${evenement}":`,
      erreur instanceof Error ? erreur.message : erreur,
    );
  }
}

export type ResultatDispatch = {
  traitees: number;
  reussies: number;
  echouees: number;
  abandonnees: number;
};

// Traite les livraisons en attente dont la prochaine tentative est passee.
export async function traiterLivraisonsWebhook(maxParAppel = 50): Promise<ResultatDispatch> {
  const aTraiter = await db
    .select()
    .from(webhooksLivraisons)
    .where(
      and(
        eq(webhooksLivraisons.statut, "en_attente"),
        lte(webhooksLivraisons.prochaineTentative, new Date()),
      ),
    )
    .orderBy(asc(webhooksLivraisons.prochaineTentative))
    .limit(maxParAppel);

  const resultat: ResultatDispatch = {
    traitees: 0,
    reussies: 0,
    echouees: 0,
    abandonnees: 0,
  };

  for (const livraison of aTraiter) {
    resultat.traitees += 1;
    const maintenant = new Date();

    const [abonnement] = await db
      .select()
      .from(webhooksAbonnements)
      .where(eq(webhooksAbonnements.id, livraison.abonnementId))
      .limit(1);

    if (!abonnement || !abonnement.actif) {
      await db
        .update(webhooksLivraisons)
        .set({
          statut: "echec_definitif",
          derniereErreur: "Abonnement inactif ou supprime",
        })
        .where(eq(webhooksLivraisons.id, livraison.id));
      resultat.abandonnees += 1;
      continue;
    }

    const corps = corpsLivraison(livraison.evenement, livraison.charge);
    const signature = signerCharge(abonnement.secret, corps);
    let codeReponse: number | null = null;

    try {
      const reponse = await fetch(abonnement.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-midas-signature": signature,
          "x-midas-evenement": livraison.evenement,
        },
        body: corps,
        signal: AbortSignal.timeout(10_000),
      });
      codeReponse = reponse.status;

      if (reponse.ok) {
        await db
          .update(webhooksLivraisons)
          .set({
            statut: "succes",
            tentatives: livraison.tentatives + 1,
            dernierCodeReponse: reponse.status,
            derniereErreur: null,
          })
          .where(eq(webhooksLivraisons.id, livraison.id));
        resultat.reussies += 1;
        continue;
      }

      throw new Error(`Reponse HTTP ${reponse.status}`);
    } catch (erreur) {
      const tentatives = livraison.tentatives + 1;
      const abandon = tentatives >= TENTATIVES_MAX_WEBHOOK;
      await db
        .update(webhooksLivraisons)
        .set({
          tentatives,
          statut: abandon ? "echec_definitif" : "en_attente",
          prochaineTentative: prochaineTentative(tentatives, maintenant),
          dernierCodeReponse: codeReponse,
          derniereErreur: erreur instanceof Error ? erreur.message : "Erreur inconnue",
        })
        .where(eq(webhooksLivraisons.id, livraison.id));
      if (abandon) {
        resultat.abandonnees += 1;
      } else {
        resultat.echouees += 1;
      }
    }
  }

  return resultat;
}
