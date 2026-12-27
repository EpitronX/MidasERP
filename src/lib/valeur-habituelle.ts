"use client";

// Mémorise la dernière valeur saisie pour un champ de formulaire de
// création (ex. poste/compte habituel d'un mouvement, source habituelle
// d'un billet), pour pré-remplir le prochain formulaire et éviter une
// ressaisie. Volontairement léger (localStorage, pas de table en base) :
// une préférence de saisie par poste de travail, pas une donnée métier.
const PREFIXE = "midas-valeur-habituelle:";

export function lireValeurHabituelle(cle: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(PREFIXE + cle) ?? "";
  } catch {
    return "";
  }
}

export function memoriserValeurHabituelle(cle: string, valeur: string) {
  if (typeof window === "undefined") return;
  try {
    if (valeur) {
      window.localStorage.setItem(PREFIXE + cle, valeur);
    }
  } catch {
    // Stockage indisponible (navigation privée, quota) : sans conséquence,
    // c'est un confort de saisie, pas une donnée requise.
  }
}
