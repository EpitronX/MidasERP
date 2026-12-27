// Client pour l'API publique et gratuite recherche-entreprises.api.gouv.fr
// (aucune clé requise), utilisée pour pré-remplir le SIRET, l'adresse et la
// TVA intracommunautaire d'un tiers (contact) à partir de sa raison sociale.
// Pas de lazy config ici (contrairement à stripe.ts/universign.ts) : rien à
// configurer, le service est public.
//
// Vérifié le 27/12/2026 contre l'API réelle : le champ "tva" du résultat
// contient déjà le numéro de TVA intracommunautaire calculé par le service
// (ex. "FR90493608970"), jamais à recalculer soi-même depuis le SIREN.

const BASE_URL = "https://recherche-entreprises.api.gouv.fr/search";

export interface CandidatEntreprise {
  siren: string;
  nom: string;
  siret: string | null;
  adresse: string | null;
  tvaIntracommunautaire: string | null;
}

interface ResultatApiGouv {
  siren: string;
  nom_complet: string;
  siege?: { siret?: string | null; adresse?: string | null } | null;
  tva?: string[] | null;
}

interface ReponseApiGouv {
  results: ResultatApiGouv[];
}

// Le service limite le débit sans clé (quelques requêtes/s) : cette
// recherche est déclenchée par un clic explicite ("Rechercher"), jamais à
// chaque frappe clavier.
export async function rechercherEntreprises(
  nom: string,
  limite = 5,
): Promise<CandidatEntreprise[]> {
  const requete = nom.trim();
  if (!requete) return [];

  const url = `${BASE_URL}?q=${encodeURIComponent(requete)}&page=1&per_page=${limite}`;
  const reponse = await fetch(url);

  if (!reponse.ok) {
    throw new Error(
      `recherche-entreprises.api.gouv.fr a répondu ${reponse.status}`,
    );
  }

  const corps = (await reponse.json()) as ReponseApiGouv;

  return (corps.results ?? []).map((resultat) => ({
    siren: resultat.siren,
    nom: resultat.nom_complet,
    siret: resultat.siege?.siret ?? null,
    adresse: resultat.siege?.adresse ?? null,
    tvaIntracommunautaire: resultat.tva?.[0] ?? null,
  }));
}
