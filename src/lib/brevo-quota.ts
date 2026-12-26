import { sql } from "drizzle-orm";
import { db } from "@/db";
import { comptesBrevo, paliersTarifs, abonnements } from "@/db/schema";

export type DecisionQuota =
  | { autorise: true }
  | { autorise: false; raison: "compte" | "client" | "non_configure" };

type EtatCompte = { nombreEnvoye: number; plafond: number };
type EtatClient = { nombreEnvoye: number; plafond: number | null };

// Logique pure, sans accès base : facile à tester, et c'est la seule
// source de vérité sur "qui a le droit d'envoyer" une fois les compteurs
// lus. plafond client à null = pas encore configuré pour ce palier
// (donnée commerciale non encore décidée) : refusé par défaut plutôt que
// traité comme illimité.
export function evaluerQuota(
  compte: EtatCompte,
  client: EtatClient,
): DecisionQuota {
  if (client.plafond === null) {
    return { autorise: false, raison: "non_configure" };
  }
  if (client.nombreEnvoye >= client.plafond) {
    return { autorise: false, raison: "client" };
  }
  if (compte.nombreEnvoye >= compte.plafond) {
    return { autorise: false, raison: "compte" };
  }
  return { autorise: true };
}

/**
 * Réserve un envoi pour un client sur le compte Brevo mutualisé de son
 * palier actif, de façon atomique (verrouillage de ligne en transaction) :
 * deux clients qui envoient au même instant ne peuvent pas dépasser le
 * plafond du compte à eux deux. Incrémente les compteurs seulement si
 * l'envoi est autorisé.
 */
export async function reserverEnvoiBrevo(
  clientId: string,
): Promise<DecisionQuota> {
  const jour = new Date().toISOString().slice(0, 10);

  return db.transaction(async (tx) => {
    const [configuration] = await tx
      .select({
        plafondClient: paliersTarifs.plafondEnvoisEmailParJour,
        compteBrevoId: paliersTarifs.compteBrevoId,
        plafondCompte: comptesBrevo.plafondEnvoisParJour,
      })
      .from(abonnements)
      .innerJoin(
        paliersTarifs,
        sql`${paliersTarifs.palier} = ${abonnements.palier}`,
      )
      .leftJoin(comptesBrevo, sql`${comptesBrevo.id} = ${paliersTarifs.compteBrevoId}`)
      .where(sql`${abonnements.clientId} = ${clientId}`)
      .limit(1);

    if (
      !configuration ||
      !configuration.compteBrevoId ||
      configuration.plafondCompte === null
    ) {
      // Pas d'abonnement trouvé, ou palier sans compte mutualisé (Custom,
      // BYOK) : ce mécanisme ne s'applique pas, l'appelant doit utiliser
      // sa propre clé API directement.
      return { autorise: false, raison: "non_configure" } as const;
    }

    // Verrouille et lit l'usage du compte pour aujourd'hui (le crée à 0
    // s'il n'existe pas encore).
    await tx.execute(sql`
      INSERT INTO brevo_usage_compte (compte_brevo_id, jour, nombre_envoye)
      VALUES (${configuration.compteBrevoId}, ${jour}, 0)
      ON CONFLICT (compte_brevo_id, jour) DO NOTHING
    `);
    const compteLigne = await tx.execute<{ nombre_envoye: number }>(sql`
      SELECT nombre_envoye FROM brevo_usage_compte
      WHERE compte_brevo_id = ${configuration.compteBrevoId} AND jour = ${jour}
      FOR UPDATE
    `);

    await tx.execute(sql`
      INSERT INTO brevo_usage_client (client_id, jour, nombre_envoye)
      VALUES (${clientId}, ${jour}, 0)
      ON CONFLICT (client_id, jour) DO NOTHING
    `);
    const clientLigne = await tx.execute<{ nombre_envoye: number }>(sql`
      SELECT nombre_envoye FROM brevo_usage_client
      WHERE client_id = ${clientId} AND jour = ${jour}
      FOR UPDATE
    `);

    const decision = evaluerQuota(
      {
        nombreEnvoye: Number(compteLigne[0]?.nombre_envoye ?? 0),
        plafond: configuration.plafondCompte,
      },
      {
        nombreEnvoye: Number(clientLigne[0]?.nombre_envoye ?? 0),
        plafond: configuration.plafondClient,
      },
    );

    if (!decision.autorise) {
      return decision;
    }

    await tx.execute(sql`
      UPDATE brevo_usage_compte SET nombre_envoye = nombre_envoye + 1
      WHERE compte_brevo_id = ${configuration.compteBrevoId} AND jour = ${jour}
    `);
    await tx.execute(sql`
      UPDATE brevo_usage_client SET nombre_envoye = nombre_envoye + 1
      WHERE client_id = ${clientId} AND jour = ${jour}
    `);

    return decision;
  });
}
