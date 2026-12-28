# Constats sécurité routes (lot 19) — 2026-12-28

## Conformes
- `api/pages-publiques` GET/POST: verifierDroit lecture/ecriture, POST Zod + validation URL photos + quotas pages/photos + expiration calculée, insert whitelist.
- `api/pages-publiques/[id]` PATCH/DELETE: PATCH verifierDroit ecriture + Zod + validation URL photos + quota photos + update whitelist; DELETE via supprimerParId.
- `api/pages-publiques/upload` POST: verifierDroit ecriture, validation MIME/taille, nom UUID serveur, stockage local `public/uploads` (voir lot précédent).

## Inexistants
- `api/vitrine/upload/route.ts`

Rien d'autre.
