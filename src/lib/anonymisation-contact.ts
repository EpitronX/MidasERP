export const NOM_CONTACT_ANONYMISE = "Contact anonymisé";

export type ChampsAnonymises = {
  nom: string;
  email: null;
  telephone: null;
  adresse: null;
  siret: null;
  tvaIntracommunautaire: null;
  accepteEmails: false;
};

/**
 * Champs à appliquer pour anonymiser un contact.
 * L'id et les références FK (adhérents, cotisations, dons, billets, échanges)
 * sont conservés pour la traçabilité comptable/RGPD.
 */
export function anonymiserContact(): ChampsAnonymises {
  return {
    nom: NOM_CONTACT_ANONYMISE,
    email: null,
    telephone: null,
    adresse: null,
    siret: null,
    tvaIntracommunautaire: null,
    accepteEmails: false,
  };
}
