// Recherche d'entreprises/associations françaises par nom, SIREN ou SIRET,
// via l'API publique du gouvernement (aucune clé requise). Utilisée par
// l'onglet Structure & Identité de l'écran Paramètres pour pré-remplir le
// profil (raison sociale, adresse, TVA, RNA) à partir d'une recherche.
// Documentation : https://recherche-entreprises.api.gouv.fr/docs/
const BASE_URL = "https://recherche-entreprises.api.gouv.fr/search";

export type ResultatRechercheEntreprise = {
  siren: string;
  siret: string | null;
  nomComplet: string;
  adresse: string | null;
  tva: string | null;
  rna: string | null;
  estAssociation: boolean;
  estEntrepreneurIndividuel: boolean;
};

type ReponseApi = {
  results?: Array<{
    siren: string;
    nom_complet?: string;
    nom_raison_sociale?: string;
    siege?: { siret?: string; adresse?: string };
    tva?: string[];
    complements?: {
      identifiant_association?: string | null;
      est_association?: boolean;
      est_entrepreneur_individuel?: boolean;
    };
  }>;
};

export async function rechercherEntreprises(
  requete: string,
): Promise<ResultatRechercheEntreprise[]> {
  const terme = requete.trim();
  if (!terme) return [];

  const url = `${BASE_URL}?q=${encodeURIComponent(terme)}&page=1&per_page=10`;
  const reponse = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!reponse.ok) {
    throw new Error(`Recherche-entreprises a répondu ${reponse.status}`);
  }

  const corps = (await reponse.json()) as ReponseApi;
  return (corps.results ?? []).map((resultat) => ({
    siren: resultat.siren,
    siret: resultat.siege?.siret ?? null,
    nomComplet: resultat.nom_complet ?? resultat.nom_raison_sociale ?? "",
    adresse: resultat.siege?.adresse ?? null,
    tva: resultat.tva?.[0] ?? null,
    rna: resultat.complements?.identifiant_association ?? null,
    estAssociation: resultat.complements?.est_association ?? false,
    estEntrepreneurIndividuel:
      resultat.complements?.est_entrepreneur_individuel ?? false,
  }));
}
