export type DecisionAdherents =
  | { autorise: true }
  | { autorise: false; raison: "plafond_atteint"; message: string };

// Plafond d'adhérents du palier du client, injecté à l'installation du
// conteneur (voir scripts/provisionner-client.sh), même principe que
// PLAFOND_CONTACTS_EMAIL (src/app/api/contacts/route.ts). Absent = Pro/
// Custom, pas de limite.
export function plafondAdherents(): number | null {
  const valeur = process.env.PLAFOND_ADHERENTS;
  return valeur ? Number(valeur) : null;
}

// Pur, testable : décide si un nouvel adhérent peut être ajouté, au vu du
// plafond du palier (null = pas de limite) et du nombre d'adhérents déjà
// présents.
export function evaluerPlafondAdherents(
  plafond: number | null,
  nombreActuel: number,
): DecisionAdherents {
  if (plafond === null) {
    return { autorise: true };
  }
  if (nombreActuel >= plafond) {
    return {
      autorise: false,
      raison: "plafond_atteint",
      message: `Votre offre est limitée à ${plafond} adhérent(s). Passez à l'offre supérieure pour en ajouter davantage.`,
    };
  }
  return { autorise: true };
}
