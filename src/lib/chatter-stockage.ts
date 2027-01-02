import path from "path";

// Pièces jointes du chatter : stockage hors de public/, jamais servi
// statiquement, distinct du volume de la GED (documents-stockage.ts). Pas
// de plafond par palier ici : contrairement à la GED (module payant), le
// chatter est une fonctionnalité de base de l'ERP.
export const DOSSIER_CHATTER = path.join(process.cwd(), "stockage", "chatter");

export const EXTENSIONS_PAR_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

export const TAILLE_MAX_OCTETS = 10 * 1024 * 1024;
