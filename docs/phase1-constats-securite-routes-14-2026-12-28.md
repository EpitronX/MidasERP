# Constats sécurité routes (lot 14) — 2026-12-28

## Conformes
- `api/budget` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit.

## Inexistants
- `api/parametres/route.ts` (dossier proche: `api/parametres-api`)

## Outillage (à confirmer)
- `package.json` ne contient que `check:env`, `check:migrations`, `check:api` (pas `check:adr-index/check:api-protection/check:routes-zod/check:migrations-journal/check:docker-env/check:env-alignment`). Écart de nommage à corriger si scripts ajoutés précédemment attendus.