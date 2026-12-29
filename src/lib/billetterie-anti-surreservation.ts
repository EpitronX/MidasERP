import { and, asc, eq, sql, type InferSelectModel } from "drizzle-orm";
import { db } from "@/db";
import { billets, evenements } from "@/db/schema-metier";
import { notifier } from "@/lib/push";

type Billet = InferSelectModel<typeof billets>;

// Seuil de remplissage (optimisation billetterie, demande utilisateur du
// 27/12/2026) déclenchant l'alerte d'opportunité ("proposer une nouvelle
// date"). Codé en dur plutôt qu'en paramètre configurable : pas de demande
// explicite pour le rendre réglable, et une constante nommée reste facile
// à faire évoluer si besoin.
export const SEUIL_ALERTE_REMPLISSAGE = 0.85;

/**
 * Logique pure, sans accès base : détermine si un nouveau billet doit être
 * confirmé ou mis en liste d'attente. capacite=null signifie "aucune jauge
 * configurée pour cet événement" : comportement actuel inchangé, toujours
 * confirmé.
 */
export function determinerStatutReservation(
  capacite: number | null,
  nombreConfirmesAvant: number,
): "confirme" | "liste_attente" {
  if (capacite === null) return "confirme";
  return nombreConfirmesAvant >= capacite ? "liste_attente" : "confirme";
}

/**
 * Logique pure : l'alerte d'opportunité se déclenche une seule fois par
 * franchissement du seuil (pas à chaque billet vendu une fois le seuil
 * dépassé), ou dès la toute première mise en liste d'attente de
 * l'événement (signal de demande encore plus net que le seuil de 85 %).
 */
export function doitAlerterRemplissage(params: {
  capacite: number | null;
  nombreConfirmesAvant: number;
  nombreConfirmesApres: number;
  misEnListeAttente: boolean;
  rangListeAttente: number | null;
}): boolean {
  const { capacite, nombreConfirmesAvant, nombreConfirmesApres, misEnListeAttente, rangListeAttente } = params;
  if (misEnListeAttente) {
    return rangListeAttente === 1;
  }
  if (capacite === null || capacite <= 0) return false;

  const tauxAvant = nombreConfirmesAvant / capacite;
  const tauxApres = nombreConfirmesApres / capacite;
  return tauxAvant < SEUIL_ALERTE_REMPLISSAGE && tauxApres >= SEUIL_ALERTE_REMPLISSAGE;
}

export type DonneesReservationBillet = {
  evenementId: string;
  contactId: string | null;
  prix: number;
  source: string | null;
};

export type ResultatReservation = {
  billet: Billet;
  misEnListeAttente: boolean;
  alerteRemplissage: boolean;
};

/**
 * Réserve un billet en tenant compte de la jauge de l'événement, de façon
 * atomique : un verrou de ligne (SELECT ... FOR UPDATE, même principe que
 * reserverEnvoiBrevo dans src/lib/brevo-quota.ts) sur l'événement sérialise
 * les réservations concurrentes, pour qu'une affluence simultanée ne
 * dépasse jamais la capacité saisie. Utilisée par les deux points d'entrée
 * de création de billet (vente interne et billetterie publique).
 */
export async function reserverBilletAvecGestionCapacite(
  donnees: DonneesReservationBillet,
): Promise<ResultatReservation | null> {
  const resultat = await db.transaction(async (tx) => {
    const lignesEvenement = await tx.execute<{ capacite: number | null }>(sql`
      SELECT capacite FROM evenements WHERE id = ${donnees.evenementId} FOR UPDATE
    `);
    const evenement = lignesEvenement[0];
    if (!evenement) return null;

    const capacite = evenement.capacite;

    const [{ valeur: nombreConfirmesAvant }] = await tx
      .select({ valeur: sql<number>`count(*)::int` })
      .from(billets)
      .where(and(eq(billets.evenementId, donnees.evenementId), eq(billets.statut, "confirme")));

    const statut = determinerStatutReservation(capacite, nombreConfirmesAvant);

    let rangListeAttente: number | null = null;
    if (statut === "liste_attente") {
      const [{ valeur: nombreEnAttente }] = await tx
        .select({ valeur: sql<number>`count(*)::int` })
        .from(billets)
        .where(and(eq(billets.evenementId, donnees.evenementId), eq(billets.statut, "liste_attente")));
      rangListeAttente = nombreEnAttente + 1;
    }

    const [billet] = await tx
      .insert(billets)
      .values({
        evenementId: donnees.evenementId,
        contactId: donnees.contactId,
        prix: donnees.prix.toString(),
        source: donnees.source,
        statut,
        rangListeAttente,
      })
      .returning();

    const alerteRemplissage = doitAlerterRemplissage({
      capacite,
      nombreConfirmesAvant,
      nombreConfirmesApres: statut === "confirme" ? nombreConfirmesAvant + 1 : nombreConfirmesAvant,
      misEnListeAttente: statut === "liste_attente",
      rangListeAttente,
    });

    return { billet, misEnListeAttente: statut === "liste_attente", alerteRemplissage };
  });

  if (!resultat) return null;

  if (resultat.alerteRemplissage) {
    const [evenement] = await db
      .select({ nom: evenements.nom })
      .from(evenements)
      .where(eq(evenements.id, donnees.evenementId))
      .limit(1);
    await notifier("billetterie", resultat.misEnListeAttente
      ? {
          titre: "Liste d'attente ouverte",
          corps: `« ${evenement?.nom ?? "Événement"} » est complet : les prochains billets sont mis en liste d'attente. Envisagez une nouvelle date ?`,
          url: `/evenements/${donnees.evenementId}`,
        }
      : {
          titre: "Événement bientôt complet",
          corps: `« ${evenement?.nom ?? "Événement"} » dépasse ${Math.round(SEUIL_ALERTE_REMPLISSAGE * 100)} % de remplissage. Envisagez une nouvelle date ?`,
          url: `/evenements/${donnees.evenementId}`,
        });
  }

  return resultat;
}

export type ResultatAnnulation = {
  billetAnnule: Billet;
  billetPromu: Billet | null;
};

/**
 * Annule un billet (statut "annule", jamais de suppression : voir
 * statutBilletEnum dans src/db/schema-metier.ts) et, s'il libère une place
 * confirmée, promeut atomiquement le premier billet en liste d'attente de
 * l'événement (plus petit rangListeAttente). Idempotent : annuler un
 * billet déjà annulé ne fait rien de plus.
 */
export async function annulerBilletEtPromouvoir(
  billetId: string,
): Promise<ResultatAnnulation | null> {
  const resultat = await db.transaction(async (tx) => {
    const [billet] = await tx.select().from(billets).where(eq(billets.id, billetId)).limit(1);
    if (!billet) return null;
    if (billet.statut === "annule") {
      return { billetAnnule: billet, billetPromu: null };
    }

    // Verrou sur l'événement : même principe que la réservation, pour
    // qu'une annulation et une nouvelle réservation concurrentes sur le
    // même événement ne se chevauchent jamais.
    await tx.execute(sql`SELECT id FROM evenements WHERE id = ${billet.evenementId} FOR UPDATE`);

    const libereUnePlace = billet.statut === "confirme";

    const [billetAnnule] = await tx
      .update(billets)
      .set({ statut: "annule", rangListeAttente: null })
      .where(eq(billets.id, billetId))
      .returning();

    let billetPromu: Billet | null = null;
    if (libereUnePlace) {
      const [prochain] = await tx
        .select()
        .from(billets)
        .where(and(eq(billets.evenementId, billet.evenementId), eq(billets.statut, "liste_attente")))
        .orderBy(asc(billets.rangListeAttente))
        .limit(1);

      if (prochain) {
        const [miseAJour] = await tx
          .update(billets)
          .set({ statut: "confirme", rangListeAttente: null })
          .where(eq(billets.id, prochain.id))
          .returning();
        billetPromu = miseAJour;
      }
    }

    return { billetAnnule, billetPromu };
  });

  if (resultat?.billetPromu) {
    const billetPromu = resultat.billetPromu;
    await notifier("billetterie", {
      titre: "Place libérée : billet promu",
      corps: "Un billet en liste d'attente vient d'être confirmé suite à une annulation. Pensez à prévenir le contact.",
      url: `/billets/${billetPromu.id}`,
    });
  }

  return resultat;
}
