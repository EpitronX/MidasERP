export type DecisionPagesPubliques =
  | { autorise: true }
  | { autorise: false; raison: "plafond_atteint"; message: string };

// Pur, testable : nombre de pages publiques déjà créées au regard du
// plafond du palier (null = pas de limite, Pro/Custom).
export function evaluerPlafondPages(
  plafond: number | null,
  nombreActuel: number,
): DecisionPagesPubliques {
  if (plafond === null) {
    return { autorise: true };
  }
  if (nombreActuel >= plafond) {
    return {
      autorise: false,
      raison: "plafond_atteint",
      message: `Votre offre est limitée à ${plafond} page(s) publique(s). Passez à l'offre supérieure pour en créer davantage.`,
    };
  }
  return { autorise: true };
}

// Nombre de photos sur une même page : 1 incluse même au palier gratuit,
// au-delà c'est l'option payante (palier supérieur).
export function evaluerPlafondPhotos(
  maxPhotos: number,
  nombreDemande: number,
): DecisionPagesPubliques {
  if (nombreDemande <= maxPhotos) {
    return { autorise: true };
  }
  return {
    autorise: false,
    raison: "plafond_atteint",
    message: `Votre offre autorise ${maxPhotos} photo(s) par page. Passez à l'offre supérieure pour en ajouter davantage.`,
  };
}
