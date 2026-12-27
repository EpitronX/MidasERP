// Nom de la tâche pg-boss partagée pour l'export global (voir
// src/lib/file-attente.ts et src/workers/index.ts). Séparé de
// src/lib/export-global.ts (qui importe archiver/pdfkit, utiles
// uniquement au worker) pour que la route POST /api/export-global, elle,
// n'embarque pas ces dépendances dans le bundle de l'application web.
export const NOM_TACHE_EXPORT_GLOBAL = "metier.export_global";
