# Constats sécurité routes (lot 34) — 2026-12-28

## Sensibles (modules WASM)
- `api/modules/[id]/executer` POST: verifierDroit `modules` lecture (commentaire mentionne admin, code = droit lecture), Zod (`fonctionExportee` 1..200, `entree` optionnelle), exécution limitée à la dernière version approuvée avec `wasmChemin`, sandbox `executerModule` avec capacités approuvées. Points: pas de try/catch, pas de limite taille corps visible, `id` non validé, écart commentaire/contrôle.
- `api/modules/[id]/wasm` POST: verifierDroit `modules` ecriture, précondition version approuvée, FormData fichier requis, taille max 10 Mo, contrôle magic bytes WASM (`\0asm`), stockage serveur `wasm-modules/` (nom UUID), hash SHA-256 persisté, MAJ version ciblée. Points: pas de try/catch, `id` non validé, validation manuelle (pas Zod).
