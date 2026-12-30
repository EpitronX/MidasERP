export type DecisionAnnuaire =
  | { autorise: true }
  | { autorise: false; raison: "plafond_atteint"; message: string }
  | { autorise: false; raison: "quota_invalide"; message: string };

// Pure, testable : décide si un nouveau contact email peut être ajouté,
// au vu du plafond du palier (null = Pro/Custom, pas de limite) et du
// nombre de contacts email déjà présents.
// Fail-closed : un plafond ou un compte non fini (NaN, ±Infinity, valeur
// non numérique) refuse l'ajout plutôt que de laisser passer au-delà du
// quota, car la comparaison `>=` sur une valeur non finie est toujours
// fausse.
export function evaluerPlafondAnnuaire(
  plafond: number | null,
  nombreActuel: number,
): DecisionAnnuaire {
  if (plafond === null) {
    return { autorise: true };
  }
  if (!Number.isFinite(plafond)) {
    return {
      autorise: false,
      raison: "quota_invalide",
      message:
        "Le plafond de contacts de votre offre est invalide : nous ne pouvons pas vérifier la limite, l'ajout est donc bloqué. Contactez le support.",
    };
  }
  if (!Number.isFinite(nombreActuel)) {
    return {
      autorise: false,
      raison: "quota_invalide",
      message:
        "Impossible de vérifier le nombre de contacts déjà enregistrés : l'ajout est temporairement bloqué. Réessayez plus tard.",
    };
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
