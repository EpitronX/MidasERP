import { NextRequest, NextResponse } from "next/server";
import { gte, lte, and } from "drizzle-orm";
import { db } from "@/db";
import { mouvements, billets, echeances } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

// Arrondi à l'euro : pas de calcul au centime dans l'application.
function arrondirEuros(valeur: number) {
  return Math.round(valeur);
}

function versNombre(valeur: string | number | null): number {
  if (valeur === null) return 0;
  return typeof valeur === "number" ? valeur : Number(valeur) || 0;
}

function dansNJours(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

// Résumé parlé du matin (trésorerie disponible, réservations du jour,
// échéances imminentes), consommé par le bouton "Briefing audio" du
// tableau de bord via la synthèse vocale du navigateur (voir
// src/app/pilotage/briefing-audio.tsx). Même source de données que
// /pilotage, pour rester cohérent avec le reste du tableau de bord.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "tableauBord", "lecture");
  if (refus) return refus;

  const aujourdhui = new Date().toISOString().slice(0, 10);
  const dansUneSemaine = dansNJours(7);

  const [listeMouvements, billetsDuJour, echeancesImminentes] = await Promise.all([
    db
      .select({ sens: mouvements.sens, montant: mouvements.montant })
      .from(mouvements),
    db
      .select({ id: billets.id, dateAchat: billets.dateAchat })
      .from(billets),
    db
      .select({
        libelle: echeances.libelle,
        montant: echeances.montant,
        dateEcheance: echeances.dateEcheance,
      })
      .from(echeances)
      .where(
        and(
          gte(echeances.dateEcheance, aujourdhui),
          lte(echeances.dateEcheance, dansUneSemaine),
        ),
      ),
  ]);

  const soldeGlobal = listeMouvements.reduce((acc, m) => {
    const montant = versNombre(m.montant);
    return acc + (m.sens === "entree" ? montant : -montant);
  }, 0);

  const reservationsAujourdhui = billetsDuJour.filter(
    (b) => b.dateAchat.toISOString().slice(0, 10) === aujourdhui,
  ).length;

  const montantEcheances = echeancesImminentes.reduce(
    (acc, e) => acc + versNombre(e.montant),
    0,
  );

  const phrases: string[] = [];
  phrases.push(
    `Trésorerie disponible : ${arrondirEuros(soldeGlobal).toLocaleString("fr-FR")} euros.`,
  );
  phrases.push(
    reservationsAujourdhui > 0
      ? `${reservationsAujourdhui} réservation${reservationsAujourdhui > 1 ? "s" : ""} enregistrée${reservationsAujourdhui > 1 ? "s" : ""} aujourd'hui.`
      : "Aucune réservation enregistrée aujourd'hui pour l'instant.",
  );
  if (echeancesImminentes.length > 0) {
    phrases.push(
      `${echeancesImminentes.length} échéance${echeancesImminentes.length > 1 ? "s" : ""} dans les sept prochains jours, pour ${arrondirEuros(montantEcheances).toLocaleString("fr-FR")} euros.`,
    );
  } else {
    phrases.push("Aucune échéance dans les sept prochains jours.");
  }

  return NextResponse.json({
    texte: phrases.join(" "),
    soldeGlobal: arrondirEuros(soldeGlobal),
    reservationsAujourdhui,
    echeancesImminentes: echeancesImminentes.length,
    montantEcheancesImminentes: arrondirEuros(montantEcheances),
  });
}
