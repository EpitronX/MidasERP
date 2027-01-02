// Livre des recettes chronologique (auto-entrepreneur) : obligation légale
// (art. L123-28 du code de commerce et BOFiP BIC-DECLA-10-10) de tenir un
// registre chronologique des recettes encaissées, daté, avec le mode de
// règlement et la référence du justificatif. Référence vérifiée en ligne
// le 27/12/2026.
//
// Construit à partir des mouvements de trésorerie de type "entree" (même
// table que l'export FEC, voir src/lib/export-fec.ts) : une recette
// encaissée par un auto-entrepreneur est un mouvement d'entrée comme un
// autre, ce livre n'en est qu'une mise en forme chronologique et cumulée,
// pas une nouvelle source de données.

import { normaliserSens } from "@/lib/export-fec";

export type MouvementPourLivreRecettes = {
  id: string;
  date: string; // AAAA-MM-JJ
  poste: string;
  sens: string;
  montant: string;
  justificatif: string | null;
};

export type LigneLivreRecettes = {
  date: string;
  origine: string;
  montant: string;
  justificatif: string;
  cumulAnnuel: string;
};

export type ResultatLivreRecettes = {
  lignes: LigneLivreRecettes[];
  totalAnnuel: string;
};

function arrondiCentimes(valeur: number): number {
  return Math.round(valeur * 100) / 100;
}

export function genererLivreRecettes(
  mouvements: MouvementPourLivreRecettes[],
  annee: number,
): ResultatLivreRecettes {
  const recettes = mouvements
    .filter((m) => m.date.startsWith(`${annee}-`))
    .filter((m) => normaliserSens(m.sens) === "entree")
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));

  let cumul = 0;
  const lignes: LigneLivreRecettes[] = recettes.map((m) => {
    cumul = arrondiCentimes(cumul + Number(m.montant));
    return {
      date: m.date,
      origine: m.poste,
      montant: Number(m.montant).toFixed(2),
      justificatif: m.justificatif ?? "",
      cumulAnnuel: cumul.toFixed(2),
    };
  });

  return { lignes, totalAnnuel: cumul.toFixed(2) };
}

export function genererLivreRecettesCsv(
  resultat: ResultatLivreRecettes,
): string {
  const entetes = ["Date", "Origine", "Montant", "Justificatif", "Cumul annuel"];
  const lignes = resultat.lignes.map((l) =>
    [l.date, l.origine, l.montant, l.justificatif, l.cumulAnnuel]
      .map((v) => v.replace(/;/g, ","))
      .join(";"),
  );
  return [entetes.join(";"), ...lignes].join("\r\n") + "\r\n";
}
