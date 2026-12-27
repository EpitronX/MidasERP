import path from "path";

// Export global : stockage hors de public/, jamais servi statiquement
// (même principe que src/lib/documents-stockage.ts). Volume Docker dédié
// (exports_data), partagé entre "app" (sert le téléchargement) et
// "worker" (produit l'archive).
export const DOSSIER_EXPORTS = path.join(process.cwd(), "stockage", "exports");

// Durée de validité du lien de téléchargement après génération de
// l'archive (D : réversibilité complète, lien "temporaire").
export const DUREE_VALIDITE_LIEN_JOURS = 7;
