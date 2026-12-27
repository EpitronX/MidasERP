export type DecisionUtilisateurs =
  | { autorise: true }
  | { autorise: false; raison: "plafond_atteint"; message: string };

// Plafond de comptes utilisateurs internes du palier du client, injecté à
// l'installation du conteneur, même principe que PLAFOND_CONTACTS_EMAIL
// (src/app/api/contacts/route.ts). Absent = Pro/Custom, pas de limite. Les
// comptes "editeur" (équipe MIDAS) n'en font jamais partie, voir
// src/app/api/utilisateurs/route.ts.
export function plafondUtilisateurs(): number | null {
  const valeur = process.env.PLAFOND_UTILISATEURS;
  return valeur ? Number(valeur) : null;
}

// Pur, testable : décide si un nouveau compte utilisateur peut être créé,
// au vu du plafond du palier (null = pas de limite) et du nombre de
// comptes déjà présents.
export function evaluerPlafondUtilisateurs(
  plafond: number | null,
  nombreActuel: number,
): DecisionUtilisateurs {
  if (plafond === null) {
    return { autorise: true };
  }
  if (nombreActuel >= plafond) {
    return {
      autorise: false,
      raison: "plafond_atteint",
      message: `Votre offre est limitée à ${plafond} utilisateur(s). Passez à l'offre supérieure pour en ajouter davantage.`,
    };
  }
  return { autorise: true };
}
