// Propositions de rapprochement bancaire : à chaque ligne de relevé
// importée (montant positif = encaissement), on propose des candidats
// plausibles, mais rien n'est jamais appliqué automatiquement (voir
// PATCH /api/releves-bancaires/lignes/[id] : seule une confirmation
// explicite de l'utilisateur change le statut en "rapproche"). Une ligne
// sans correspondance reste "a_rapprocher" indéfiniment, ou peut être
// classée "ignoree" (virement interne, etc.).

const EPSILON_MONTANT = 0.005;

function montantsEgaux(a: number, b: number): boolean {
  return Math.abs(a - b) < EPSILON_MONTANT;
}

function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export interface CotisationCandidate {
  id: string;
  adherentNom: string;
  annee: number;
  montant: string;
}

// Ne propose que des cotisations non encore marquées payées : une
// cotisation déjà réglée (datePaiement renseignée) n'a pas à être filtrée
// ici, appeler avec la liste déjà restreinte aux impayées.
export function proposerCotisations(
  montantLigne: number,
  cotisationsNonPayees: CotisationCandidate[],
): CotisationCandidate[] {
  if (montantLigne <= 0) return [];
  return cotisationsNonPayees.filter((cotisation) =>
    montantsEgaux(montantLigne, Number(cotisation.montant)),
  );
}

export interface ContactCandidate {
  id: string;
  nom: string;
}

// Heuristique simple pour préremplir le donateur d'un nouveau don : le nom
// du contact apparaît tel quel (accents/casse ignorés) dans le libellé de
// l'opération bancaire. Purement indicatif, l'utilisateur choisit ou
// change le donateur avant d'enregistrer.
export function suggererDonateurs(
  libelle: string,
  contacts: ContactCandidate[],
): ContactCandidate[] {
  const libelleNormalise = normaliser(libelle);
  if (!libelleNormalise) return [];
  return contacts.filter((contact) =>
    libelleNormalise.includes(normaliser(contact.nom)),
  );
}
