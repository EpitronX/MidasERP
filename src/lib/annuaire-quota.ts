export type DecisionAnnuaire =
  | { autorise: true }
  | { autorise: false; raison: "plafond_atteint"; message: string };

// Pure, testable : décide si un nouveau contact email peut être ajouté,
// au vu du plafond du palier (null = Pro/Custom, pas de limite) et du
// nombre de contacts email déjà présents.
export function evaluerPlafondAnnuaire(
  plafond: number | null,
  nombreActuel: number,
): DecisionAnnuaire {
  if (plafond === null) {
    return { autorise: true };
  }
  if (nombreActuel >= plafond) {
    return {
      autorise: false,
      raison: "plafond_atteint",
      message: `Votre offre est limitée à ${plafond} contacts avec e-mail. Passez à l'offre supérieure pour en ajouter davantage.`,
    };
  }
  return { autorise: true };
}
