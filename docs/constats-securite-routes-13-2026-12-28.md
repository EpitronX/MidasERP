# Constats sécurité routes (lot 13) — 2026-12-28

## Conformes / notes
- `api/documents` GET/POST: verifierDroit lecture/ecriture, gate `gedActive()` 403 si module inactif, GET filtres query (type cast TS sans validation runtime), POST multipart: MIME whitelist, taille max, Zod meta, quota palier (409), nom disque UUID, insert DB.

## Inexistants
- `api/journal-audit/route.ts`

Rien d'autre.