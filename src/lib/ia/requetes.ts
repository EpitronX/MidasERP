// Récupération des données nécessaires aux 4 outils MCP (src/lib/ia/outils.ts)
// depuis la base réelle. Séparé des fonctions de calcul pour que celles-ci
// restent pures et testables sans base de données (même principe que
// src/lib/export-fec.ts).
// Imports relatifs (jamais l'alias "@/") : ce module est chargé par
// src/scripts/mcp-serveur-metier.ts via tsx en production (voir Dockerfile,
// service "app"), qui ne résout pas les alias TypeScript du bundler
// Next.js. Même convention que src/scripts/traduire-vitrine.ts.
import { and, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db } from "../../db";
import { evenements, billets, lieux, mouvements, echeances } from "../../db/schema-metier";
import type { EcheanceAVenir, EcheanceOuverte } from "./outils";

function versNombre(valeur: string | number | null): number {
  if (valeur === null) return 0;
  return typeof valeur === "number" ? valeur : Number(valeur) || 0;
}

// Moyenne mensuelle des sorties de trésorerie sur les N derniers mois
// (mouvements "sortie"), et solde actuel (somme de tous les mouvements).
export async function obtenirDonneesTresorerie(moisHistorique = 6) {
  const depuis = new Date();
  depuis.setMonth(depuis.getMonth() - moisHistorique);
  const depuisIso = depuis.toISOString().slice(0, 10);

  const tousLesMouvements = await db
    .select({ sens: mouvements.sens, montant: mouvements.montant })
    .from(mouvements);

  const soldeActuel = tousLesMouvements.reduce((total, m) => {
    const montant = versNombre(m.montant);
    return total + (m.sens === "entree" ? montant : -montant);
  }, 0);

  const sortiesRecentes = await db
    .select({ montant: mouvements.montant })
    .from(mouvements)
    .where(and(eq(mouvements.sens, "sortie"), gte(mouvements.date, depuisIso)));

  const totalSortiesRecentes = sortiesRecentes.reduce(
    (total, m) => total + versNombre(m.montant),
    0,
  );
  const sortiesMensuellesMoyennes = totalSortiesRecentes / moisHistorique;

  const echeancesAVenir: EcheanceAVenir[] = (
    await db
      .select({
        libelle: echeances.libelle,
        montant: echeances.montant,
        dateEcheance: echeances.dateEcheance,
      })
      .from(echeances)
      .where(gte(echeances.dateEcheance, new Date().toISOString().slice(0, 10)))
  ).map((e) => ({
    libelle: e.libelle,
    montant: versNombre(e.montant),
    dateEcheance: e.dateEcheance,
  }));

  return { soldeActuel, sortiesMensuellesMoyennes, echeancesAVenir };
}

// Échéances dépassées et toujours ouvertes (pas de notion de "réglé" dans
// le schéma actuel : une échéance honorée est retirée de la table par
// l'équipe ; cette requête reflète donc fidèlement les échéances encore
// présentes, voir doc v2 schéma 10).
export async function obtenirEcheancesOuvertes(): Promise<EcheanceOuverte[]> {
  const lignes = await db
    .select({
      id: echeances.id,
      libelle: echeances.libelle,
      montant: echeances.montant,
      dateEcheance: echeances.dateEcheance,
    })
    .from(echeances);

  return lignes.map((e) => ({
    id: e.id,
    libelle: e.libelle,
    montant: e.montant === null ? null : versNombre(e.montant),
    dateEcheance: e.dateEcheance,
  }));
}

// Événements à venir (non archivés) avec leur capacité de lieu et le
// nombre de billets vendus, pour analyzeEventFillRate.
export async function obtenirEvenementsAVenirAvecRemplissage() {
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const lignes = await db
    .select({
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      capaciteLieu: lieux.capacite,
      billetsVendus: sql<number>`count(${billets.id})`,
    })
    .from(evenements)
    .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
    .leftJoin(billets, eq(billets.evenementId, evenements.id))
    .where(and(eq(evenements.archive, false), gte(evenements.date, aujourdhui)))
    .groupBy(evenements.id, lieux.capacite);

  return lignes.map((e) => ({
    evenementId: e.id,
    nom: e.nom,
    dateEvenement: e.date,
    capaciteLieu: e.capaciteLieu,
    billetsVendus: Number(e.billetsVendus),
  }));
}

export async function obtenirEvenementAvecRemplissage(evenementId: string) {
  const [ligne] = await db
    .select({
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      capaciteLieu: lieux.capacite,
      billetsVendus: sql<number>`count(${billets.id})`,
    })
    .from(evenements)
    .leftJoin(lieux, eq(evenements.lieuId, lieux.id))
    .leftJoin(billets, eq(billets.evenementId, evenements.id))
    .where(eq(evenements.id, evenementId))
    .groupBy(evenements.id, lieux.capacite);

  if (!ligne) return null;
  return {
    evenementId: ligne.id,
    nom: ligne.nom,
    dateEvenement: ligne.date,
    capaciteLieu: ligne.capaciteLieu,
    billetsVendus: Number(ligne.billetsVendus),
  };
}

void isNull;
void lte;
