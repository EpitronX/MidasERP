// Liste fermée et prédéfinie des capacités qu'un module WASM du store
// peut demander (D3). Un auteur ne peut choisir que dans cette liste,
// jamais en déclarer une nouvelle ; chaque capacité correspond à une
// fonction hôte précise, en lecture seule, jamais un accès direct à la
// base de données, au système de fichiers ou au réseau. Toute capacité
// ajoutée ici doit rester dans cet esprit (une donnée précise exposée via
// une fonction dédiée, jamais un accès large).
export const CAPACITES_DISPONIBLES = [
  // Nom et sous-domaine du client courant uniquement (déjà visibles
  // publiquement sur <sous-domaine>.midaserp.com) : utile pour qu'un
  // module personnalise son affichage sans rien lire d'autre.
  "lire_identite_client",
] as const;

export type CapaciteModule = (typeof CAPACITES_DISPONIBLES)[number];

export function capaciteValide(valeur: string): valeur is CapaciteModule {
  return (CAPACITES_DISPONIBLES as readonly string[]).includes(valeur);
}
