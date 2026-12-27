export type DecisionFactures =
  | { autorise: true }
  | { autorise: false; raison: "plafond_atteint"; message: string };

// Plafond de factures émises par mois du palier du client, même principe
// que PLAFOND_CONTACTS_EMAIL (src/app/api/contacts/route.ts). Absent =
// Pro/Custom, pas de limite.
//
// Prêt à être branché sur la table `factures` (schéma confirmé sur le fil
// "Ajouter les briques métiers avancées de l'ERP", PR #22, pas encore
// fusionnée) dans la route POST /api/factures : compter les factures du
// mois courant pour le client et appeler evaluerPlafondFactures avant
// insertion, même schéma que evaluerPlafondAdherents /
// evaluerPlafondUtilisateurs.
export function plafondFacturesParMois(): number | null {
  const valeur = process.env.PLAFOND_FACTURES_PAR_MOIS;
  return valeur ? Number(valeur) : null;
}

// Pur, testable : décide si une nouvelle facture peut être émise ce
// mois-ci, au vu du plafond du palier (null = pas de limite) et du nombre
// de factures déjà émises ce mois.
export function evaluerPlafondFactures(
  plafond: number | null,
  facturesCeMois: number,
): DecisionFactures {
  if (plafond === null) {
    return { autorise: true };
  }
  if (facturesCeMois >= plafond) {
    return {
      autorise: false,
      raison: "plafond_atteint",
      message: `Votre offre est limitée à ${plafond} facture(s) par mois. Passez à l'offre supérieure pour en émettre davantage.`,
    };
  }
  return { autorise: true };
}
