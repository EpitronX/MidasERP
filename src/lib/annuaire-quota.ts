export type DecisionAnnuaire =
  | { autorise: true }
  | { autorise: false; raison: "plafond_atteint"; message: string }
  | { autorise: false; raison: "quota_depasse"; message: string }
  | { autorise: false; raison: "quota_invalide"; message: string };

// Pure, testable : décide si un nouveau contact email peut être ajouté,
// au vu du plafond du palier (null = Pro/Custom, pas de limite) et du
// nombre de contacts email déjà présents.
//
// Contrat (T-034, audit fail-open) :
// - Fail-closed sur état inconnu : tout plafond ou comptage non fini,
//   non entier ou négatif (config mal formée, lecture corrompue) refuse
//   l'ajout via `quota_invalide` plutôt que de laisser passer au-delà du
//   quota — la comparaison `>=` sur une valeur non finie est toujours
//   fausse, et un comptage négatif passerait sous le plafond.
// - Plafond strictement appliqué : `nombreActuel >= plafond` (aucun
//   off-by-one) ; un comptage déjà au-delà du forfait (import ayant
//   contourné le contrôle, plafond rétrogradé) est signalé activement
//   par `quota_depasse`, distinct de `plafond_atteint` atteint pour la
//   première fois — le refus 409 de la route EST le signal, jamais inerté.
// - Variable d'env absente (`null`) : défaut sûr documenté (README :
//   `PLAFOND_CONTACTS_EMAIL` absent du conteneur = pas de limite,
//   palier Pro/Custom) — dégradation propre exigée par AGENTS.md,
//   jamais d'erreur bloquante inutile. Le comptage n'est pas même
//   consulté dans ce cas : sans plafond, aucune décision ne s'y fonde.
// - Limites connues : le contrôle lecture-comptage puis insertion de la
//   route appelante n'est pas atomique (TOCTOU) ; l'atomicité du quota
//   reste à la charge de l'appelant.
export function evaluerPlafondAnnuaire(
  plafond: number | null,
  nombreActuel: number,
): DecisionAnnuaire {
  if (plafond === null) {
    return { autorise: true };
  }
  if (
    typeof plafond !== "number" ||
    !Number.isFinite(plafond) ||
    !Number.isInteger(plafond) ||
    plafond < 0
  ) {
    return {
      autorise: false,
      raison: "quota_invalide",
      message:
        "Le plafond de contacts de votre offre est invalide : nous ne pouvons pas vérifier la limite, l'ajout est donc bloqué. Contactez le support.",
    };
  }
  if (
    typeof nombreActuel !== "number" ||
    !Number.isFinite(nombreActuel) ||
    !Number.isInteger(nombreActuel) ||
    nombreActuel < 0
  ) {
    return {
      autorise: false,
      raison: "quota_invalide",
      message:
        "Impossible de vérifier le nombre de contacts déjà enregistrés : l'ajout est temporairement bloqué. Réessayez plus tard.",
    };
  }
  if (nombreActuel > plafond) {
    // Hors forfait déjà constaté : signal actif, pas un simple dépassement
    // de juste-à-la-limite. Le message rappelle le forfait et les remèdes.
    return {
      autorise: false,
      raison: "quota_depasse",
      message: `Votre annuaire compte déjà ${nombreActuel} contacts avec e-mail, au-delà des ${plafond} inclus dans votre offre. Supprimez des contacts ou passez à l'offre supérieure pour en ajouter.`,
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
