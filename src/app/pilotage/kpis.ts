import "server-only";
import { eq, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import {
  adherents,
  budget,
  cotisations,
  echeances,
  evenements,
  mouvements,
  paiements,
} from "@/db/schema-metier";
import { TAG_KPIS_PILOTAGE } from "@/lib/cache-tags";

// Les KPI du tableau de bord étaient calculés en rapatriant chaque table
// entière puis en réduisant en JavaScript : correct avec quelques dizaines
// de lignes, mais un plein scan réseau + mémoire qui grossit linéairement
// avec le volume (règle du chantier : support de milliers d'enregistrements).
// Ici, chaque indicateur est un COUNT/SUM/GROUP BY exécuté par Postgres, qui
// s'appuie sur les index ajoutés (evenements_archive_date_idx,
// mouvements_date_idx, paiements_date_versement_idx...). Le résultat est en
// plus mis en cache 30 s (pas de Redis : un seul conteneur par client, un
// cache en mémoire du processus suffit, voir décision du 27/12/2026) et
// invalidé immédiatement à chaque écriture pertinente via revalidateTag.
export interface KpisPilotage {
  evenementsTotal: number;
  evenementsAVenir: number;
  evenementsCetteAnnee: number;
  repartitionStatuts: Record<string, number>;
  soldeGlobal: number;
  resultatAnnee: number;
  soldePrevisionnel: number;
  paiementsEnAttenteNombre: number;
  montantPaiementsEnAttente: number;
  echeancesEnAlerte: number;
  tendanceTresorerieParMois: Record<string, number>;
  adherentsTotal: number;
  adherentsCetteAnnee: number;
  cotisationsEnAttente: number;
  montantCotisationsEncaissees: number;
}

function versNombre(valeur: string | number | null | undefined): number {
  if (valeur === null || valeur === undefined) return 0;
  return typeof valeur === "number" ? valeur : Number(valeur) || 0;
}

async function calculerKpisPilotage(
  anneeCourante: number,
  aujourdhui: string,
): Promise<KpisPilotage> {
  const [
    [agEvenements],
    repartitionBrute,
    [agMouvements],
    [agMouvementsAnnee],
    tendanceBrute,
    [agPaiements],
    [agEcheances],
    [agBudgetAnnee],
    [agAdherents],
    [agCotisationsAnnee],
  ] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        aVenir: sql<number>`count(*) filter (where not ${evenements.archive} and ${evenements.date} >= ${aujourdhui})::int`,
        cetteAnnee: sql<number>`count(*) filter (where extract(year from ${evenements.date}) = ${anneeCourante})::int`,
      })
      .from(evenements),
    db
      .select({ statut: evenements.statut, total: sql<number>`count(*)::int` })
      .from(evenements)
      .groupBy(evenements.statut),
    db
      .select({
        solde: sql<string>`coalesce(sum(case when ${mouvements.sens} = 'entree' then ${mouvements.montant} else -${mouvements.montant} end), 0)`,
      })
      .from(mouvements),
    db
      .select({
        resultat: sql<string>`coalesce(sum(case when ${mouvements.sens} = 'entree' then ${mouvements.montant} else -${mouvements.montant} end), 0)`,
      })
      .from(mouvements)
      .where(sql`extract(year from ${mouvements.date}) = ${anneeCourante}`),
    db
      .select({
        mois: sql<string>`to_char(${mouvements.date}, 'YYYY-MM')`,
        montant: sql<string>`coalesce(sum(case when ${mouvements.sens} = 'entree' then ${mouvements.montant} else -${mouvements.montant} end), 0)`,
      })
      .from(mouvements)
      .where(sql`${mouvements.date} >= (current_date - interval '6 months')`)
      .groupBy(sql`to_char(${mouvements.date}, 'YYYY-MM')`),
    db
      .select({
        enAttenteNombre: sql<number>`count(*) filter (where ${paiements.dateVersement} is null)::int`,
        enAttenteMontant: sql<string>`coalesce(sum(coalesce(${paiements.montantCalcule}, ${paiements.montantSaisi})) filter (where ${paiements.dateVersement} is null), 0)`,
      })
      .from(paiements),
    db
      .select({ enAlerte: sql<number>`count(*) filter (where ${echeances.alerte})::int` })
      .from(echeances),
    db
      .select({
        solde: sql<string>`coalesce(sum(case when ${budget.sens} = 'entree' then ${budget.montantPrevu} else -${budget.montantPrevu} end), 0)`,
      })
      .from(budget)
      .where(eq(budget.annee, anneeCourante)),
    db
      .select({
        total: sql<number>`count(*)::int`,
        cetteAnnee: sql<number>`count(*) filter (where extract(year from ${adherents.dateAdhesion}) = ${anneeCourante})::int`,
      })
      .from(adherents),
    db
      .select({
        total: sql<number>`count(*)::int`,
        encaissees: sql<number>`count(*) filter (where ${cotisations.datePaiement} is not null)::int`,
        montantEncaisse: sql<string>`coalesce(sum(${cotisations.montant}) filter (where ${cotisations.datePaiement} is not null), 0)`,
      })
      .from(cotisations)
      .where(eq(cotisations.annee, anneeCourante)),
  ]);

  const repartitionStatuts = Object.fromEntries(
    repartitionBrute.map((ligne) => [ligne.statut, ligne.total]),
  );
  const tendanceTresorerieParMois = Object.fromEntries(
    tendanceBrute.map((ligne) => [ligne.mois, versNombre(ligne.montant)]),
  );

  return {
    evenementsTotal: agEvenements.total,
    evenementsAVenir: agEvenements.aVenir,
    evenementsCetteAnnee: agEvenements.cetteAnnee,
    repartitionStatuts,
    soldeGlobal: versNombre(agMouvements.solde),
    resultatAnnee: versNombre(agMouvementsAnnee.resultat),
    soldePrevisionnel: versNombre(agBudgetAnnee?.solde ?? 0),
    paiementsEnAttenteNombre: agPaiements.enAttenteNombre,
    montantPaiementsEnAttente: versNombre(agPaiements.enAttenteMontant),
    echeancesEnAlerte: agEcheances.enAlerte,
    tendanceTresorerieParMois,
    adherentsTotal: agAdherents.total,
    adherentsCetteAnnee: agAdherents.cetteAnnee,
    cotisationsEnAttente: agCotisationsAnnee.total - agCotisationsAnnee.encaissees,
    montantCotisationsEncaissees: versNombre(agCotisationsAnnee.montantEncaisse),
  };
}

// Clé de cache incluant année/jour : le résultat ne peut pas être réutilisé
// d'un jour sur l'autre (évenements à venir, année courante). revalidate: 30
// borne la fraîcheur entre deux écritures qui n'auraient pas pensé à
// invalider le tag (défense en profondeur).
export const obtenirKpisPilotage = unstable_cache(
  calculerKpisPilotage,
  ["kpis-pilotage"],
  { revalidate: 30, tags: [TAG_KPIS_PILOTAGE] },
);
