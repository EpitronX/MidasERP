// Liste fermée des scopes qu'une clé API publique peut demander (D2/D3 de
// la demande de mise à jour API). Un scope est "table:droit", droit étant
// un des droits de la matrice d'autorisation (src/lib/autorisation.ts).
// Restreinte au périmètre v1 : seules les tables ci-dessous sont exposées
// à l'extérieur, les autres (Utilisateurs, Paiements, Mouvements...)
// restent internes tant qu'elles ne sont pas explicitement ajoutées ici.
export const SCOPES_API_PUBLIQUE_DISPONIBLES = [
  "evenements:lecture",
  "evenements:ecriture",
  "lieux:lecture",
  "billets:lecture",
  "billets:ecriture",
  "contacts:lecture",
] as const;

export type ScopeApiPublique = (typeof SCOPES_API_PUBLIQUE_DISPONIBLES)[number];

export function scopeValide(valeur: string): valeur is ScopeApiPublique {
  return (SCOPES_API_PUBLIQUE_DISPONIBLES as readonly string[]).includes(valeur);
}
