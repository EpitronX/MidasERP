export const NOM_CONTACT_ANONYMISE = "Contact anonymisé";

export type ChampsAnonymises = {
  nom: string;
  email: null;
  telephone: null;
  adresse: null;
  accepteEmails: false;
};

// Pure, testable : anonymise plutôt que supprime physiquement (cohérent
// avec le principe de traçabilité déjà retenu ailleurs dans le projet),
// l'id et les liens vers adhérents/billets/paiements restent intacts, ce
// qui préserve l'intégrité des écritures comptables liées (conservation
// légale de 10 ans) : ces tables ne stockent déjà aucune donnée
// personnelle du contact, seulement sa clé.
export function anonymiserContact(): ChampsAnonymises {
  return {
    nom: NOM_CONTACT_ANONYMISE,
    email: null,
    telephone: null,
    adresse: null,
    accepteEmails: false,
  };
}
