// Priorité des champs lors d'une fusion non destructive : une saisie
// humaine l'emporte toujours, puis l'API de billetterie, puis l'ICS, puis
// la collecte de pages. Aucune fusion ne supprime une source : elle
// choisit seulement quelle valeur afficher sur l'événement canonique.

export const PRIORITE_CONNECTEURS = [
  "manuel",
  "helloasso",
  "billetweb",
  "openagenda",
  "ics",
  "json_ld",
  "page_generique",
] as const;

export type Connecteur = (typeof PRIORITE_CONNECTEURS)[number];

export function rangConnecteur(connecteur: string): number {
  const rang = PRIORITE_CONNECTEURS.indexOf(connecteur as Connecteur);
  return rang === -1 ? PRIORITE_CONNECTEURS.length : rang;
}

// Choisit, parmi deux sources candidates pour un même champ, celle qui
// doit l'emporter. Une valeur saisie manuellement l'emporte toujours,
// quelle que soit l'ancienneté des autres sources.
export function meilleureSource<T extends { connecteur: string }>(
  sources: T[],
): T | null {
  if (sources.length === 0) return null;
  return [...sources].sort((a, b) => rangConnecteur(a.connecteur) - rangConnecteur(b.connecteur))[0];
}
