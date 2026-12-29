# Constats sécurité routes (lot 21) — 2026-12-28

## Conformes
- `api/billets` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit + notif + webhook.
- `api/billets/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit, DELETE via supprimerParId.
- `api/documents/[id]` GET/PATCH: verifierDroit lecture/ecriture + gate `gedActive()` + 404 si retiré.

## À valider
- `api/documents/[id]` DELETE: verifierDroit suppression + retrait logique tracé session, mais **pas de gate `gedActive()`** (incohérent avec GET/PATCH).

## Inexistants
- `api/dons/[id]/route.ts`

Rien d'autre.