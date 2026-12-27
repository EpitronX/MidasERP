import { sql } from "drizzle-orm";
import { db } from "@/db";
import { facturesCompteurs } from "@/db/schema-metier";

export type LigneFacture = {
  libelle: string;
  quantite: number;
  prixUnitaireHt: number;
};

export type MontantsFacture = {
  montantHt: string;
  montantTva: string;
  montantTtc: string;
};

// Arrondi au centime, exigé par Factur-X (les montants légaux d'une
// facture ne suivent pas la règle "pas de calcul au centime" du reste de
// l'application, qui ne vise que les tableaux de bord internes — voir
// note dans src/app/factures/page.tsx).
function arrondiCentimes(valeur: number): number {
  return Math.round(valeur * 100) / 100;
}

export function calculerMontantsFacture(
  lignes: LigneFacture[],
  tauxTva: number,
): MontantsFacture {
  const montantHt = arrondiCentimes(
    lignes.reduce(
      (total, ligne) => total + ligne.quantite * ligne.prixUnitaireHt,
      0,
    ),
  );
  const montantTva = arrondiCentimes(montantHt * (tauxTva / 100));
  const montantTtc = arrondiCentimes(montantHt + montantTva);
  return {
    montantHt: montantHt.toFixed(2),
    montantTva: montantTva.toFixed(2),
    montantTtc: montantTtc.toFixed(2),
  };
}

const PREFIXES_SERIE: Record<"facture" | "avoir", string> = {
  facture: "FA",
  avoir: "AV",
};

export function formaterNumeroFacture(
  serie: "facture" | "avoir",
  annee: number,
  numero: number,
): string {
  return `${PREFIXES_SERIE[serie]}-${annee}-${String(numero).padStart(4, "0")}`;
}

// Affecte le prochain numéro de la série/année, de façon atomique : un seul
// INSERT ... ON CONFLICT DO UPDATE incrémente le compteur et renvoie la
// nouvelle valeur en une étape, pour que deux validations concurrentes
// n'obtiennent jamais le même numéro (pas de lecture puis écriture
// séparées). Appelé uniquement au moment de verrouiller une facture ou
// d'émettre un avoir (jamais à la création d'un brouillon) : supprimer un
// brouillon ne laisse donc jamais de trou dans la séquence.
export async function prochainNumeroFacture(
  serie: "facture" | "avoir",
  annee: number,
): Promise<string> {
  const [compteur] = await db
    .insert(facturesCompteurs)
    .values({ serie, annee, dernierNumero: 1 })
    .onConflictDoUpdate({
      target: [facturesCompteurs.serie, facturesCompteurs.annee],
      set: {
        dernierNumero: sql`${facturesCompteurs.dernierNumero} + 1`,
      },
    })
    .returning({ dernierNumero: facturesCompteurs.dernierNumero });

  return formaterNumeroFacture(serie, annee, compteur.dernierNumero);
}
