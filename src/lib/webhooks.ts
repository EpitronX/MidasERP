import { createHmac, randomBytes } from "crypto";
import { and, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { webhooksAbonnements, webhooksLivraisons } from "@/db/schema-webhooks";

// Nombre de tentatives avant abandon définitif, et backoff exponentiel
// plafonné entre deux tentatives (1 min, 5 min, 30 min, 2 h, 6 h...).
const TENTATIVES_MAX = 8;
const DELAIS_MINUTES = [1, 5, 30, 120, 360, 720, 1440, 1440];

export function genererSecretWebhook(): string {
  return randomBytes(32).toString("hex");
}

export function signerCharge(secret: string, corps: string): string {
  return createHmac("sha256", secret).update(corps).digest("hex");
}

/**
 * Met en file les livraisons pour un événement métier (ex: "evenements.cree",
 * "billets.cree") : une ligne par abonnement actif qui l'a souscrit. Le
 * traitement effectif (appel HTTP, réessai) se fait dans
 * /api/webhooks/dispatch, appelé par un cron externe.
 */
export async function declencherWebhook(
  evenement: string,
  charge: Record<string, unknown>,
) {
  const abonnes = await db
    .select()
    .from(webhooksAbonnements)
    .where(eq(webhooksAbonnements.actif, true));

  const concernes = abonnes.filter((a) => a.evenements.includes(evenement));
  if (concernes.length === 0) return;

  await db.insert(webhooksLivraisons).values(
    concernes.map((abonnement) => ({
      abonnementId: abonnement.id,
      evenement,
      charge,
    })),
  );
}

function prochaineTentative(tentatives: number): Date {
  const minutes =
    DELAIS_MINUTES[Math.min(tentatives, DELAIS_MINUTES.length - 1)];
  return new Date(Date.now() + minutes * 60_000);
}

export type ResultatDispatch = {
  traitees: number;
  reussies: number;
  echouees: number;
  abandonnees: number;
};

/**
 * Traite les livraisons en attente dont la prochaine tentative est passée.
 * Appelé par /api/webhooks/dispatch (cron externe), jamais par le flux de
 * requête utilisateur : une livraison lente ou en échec ne doit jamais
 * ralentir une écriture métier.
 */
export async function traiterLivraisonsWebhook(
  maxParAppel = 50,
): Promise<ResultatDispatch> {
  const aTraiter = await db
    .select()
    .from(webhooksLivraisons)
    .where(
      and(
        eq(webhooksLivraisons.statut, "en_attente"),
        lte(webhooksLivraisons.prochaineTentative, new Date()),
      ),
    )
    .limit(maxParAppel);

  const resultat: ResultatDispatch = {
    traitees: 0,
    reussies: 0,
    echouees: 0,
    abandonnees: 0,
  };

  for (const livraison of aTraiter) {
    resultat.traitees += 1;

    const [abonnement] = await db
      .select()
      .from(webhooksAbonnements)
      .where(eq(webhooksAbonnements.id, livraison.abonnementId))
      .limit(1);

    if (!abonnement || !abonnement.actif) {
      await db
        .update(webhooksLivraisons)
        .set({ statut: "echec_definitif", derniereErreur: "Abonnement inactif ou supprimé" })
        .where(eq(webhooksLivraisons.id, livraison.id));
      resultat.abandonnees += 1;
      continue;
    }

    const corps = JSON.stringify({
      evenement: livraison.evenement,
      donnees: livraison.charge,
    });
    const signature = signerCharge(abonnement.secret, corps);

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

      if (reponse.ok) {
        await db
          .update(webhooksLivraisons)
          .set({ statut: "succes", dernierCodeReponse: reponse.status })
          .where(eq(webhooksLivraisons.id, livraison.id));
        resultat.reussies += 1;
        continue;
      }

      throw new Error(`Réponse HTTP ${reponse.status}`);
    } catch (erreur) {
      const tentatives = livraison.tentatives + 1;
      const abandon = tentatives >= TENTATIVES_MAX;
      await db
        .update(webhooksLivraisons)
        .set({
          tentatives,
          statut: abandon ? "echec_definitif" : "en_attente",
          prochaineTentative: prochaineTentative(tentatives),
          derniereErreur:
            erreur instanceof Error ? erreur.message : "Erreur inconnue",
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
