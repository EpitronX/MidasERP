import path from "path";

// GED : stockage hors de public/, jamais servi statiquement. Seule la route
// GET /api/documents/[id]/fichier y accède, après vérification du rôle.
// Volume Docker dédié (documents_data), distinct de uploads_data (photos
// publiques des pages vitrine) qui lui reste public.
export const DOSSIER_DOCUMENTS = path.join(
  process.cwd(),
  "stockage",
  "documents",
);

// Cachet et signature de l'organisation (Stamp & Sign) : volume distinct de
// DOSSIER_DOCUMENTS, ce ne sont pas des pièces classées (factures,
// contrats...) mais des images réutilisées à chaque apposition en 1 clic.
export const DOSSIER_TAMPONS = path.join(
  process.cwd(),
  "stockage",
  "tampons",
);

export const EXTENSIONS_PAR_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

// Taille maximale par fichier (Mo), par palier : PLAFOND_DOCUMENTS_MO
// injecté au conteneur à l'installation (cf. scripts/provisionner-client.sh).
// Valeur par défaut conservatrice si absent (développement, ou palier non
// encore configuré).
export function tailleMaxOctets(): number {
  const valeur = process.env.PLAFOND_DOCUMENTS_MO;
  const mo = valeur ? Number(valeur) : 10;
  return mo * 1024 * 1024;
}

// Nombre maximal de documents actifs, par palier : PLAFOND_DOCUMENTS_NOMBRE,
// absent = illimité (Pro/Custom).
export function plafondNombreDocuments(): number | null {
  const valeur = process.env.PLAFOND_DOCUMENTS_NOMBRE;
  return valeur ? Number(valeur) : null;
}
