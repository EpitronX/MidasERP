// Calcul du Health Score, côté registre central uniquement (voir
// src/db/schema.ts, table activiteHebdomadaire).
//
// Formule volontairement simple : on compare l'activité de la semaine
// reçue à la moyenne des 4 semaines précédentes de CE client. Sans
// historique suffisant (moins de 2 semaines passées), impossible de
// détecter une baisse : on retourne 100 par défaut plutôt qu'un chiffre
// arbitraire qui laisserait croire à une vraie mesure.
export function calculerScoreSante(
  nbEnregistrementsCettesemaine: number,
  historiqueSemainesPrecedentes: number[],
): number {
  if (historiqueSemainesPrecedentes.length < 2) {
    return 100;
  }

  const moyenne =
    historiqueSemainesPrecedentes.reduce((somme, n) => somme + n, 0) /
    historiqueSemainesPrecedentes.length;

  if (moyenne <= 0) {
    // Client déjà inactif sur toute la période de référence : une reprise,
    // même modeste, ne doit pas être signalée comme une baisse.
    return nbEnregistrementsCettesemaine > 0 ? 100 : 0;
  }

  const ratio = nbEnregistrementsCettesemaine / moyenne;
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

// Seuil en-deçà duquel un score est présenté comme "en baisse" dans le
// tableau de bord du registre (voir /sante).
export const SEUIL_BAISSE_ADOPTION = 60;
