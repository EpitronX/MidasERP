export const NOM_CONTACT_ANONYMISE = "Contact anonymisé";

export type ChampsAnonymises = {
  nom: string;
  email: null;
  telephone: null;
  accepteEmails: false;
};

// Pure, testable : anonymise plutôt que supprime physiquement (cohérent
// avec le principe de traçabilité déjà retenu ailleurs dans le projet),
// l'id et les liens vers adhérents/billets/paiements restent intacts.
export function anonymiserContact(): ChampsAnonymises {
  return {
    nom: NOM_CONTACT_ANONYMISE,
    email: null,
    telephone: null,
    accepteEmails: false,
  };
}
