# Lock audit — echanges/[id] route

- **ID** : `coord-20261230-014917-e9ad`
- **Cible** : `src/app/api/echanges/[id]/route.ts`
- **Statut** : libéré
- statut: libéré
- **Ouvert (ISO)** : 2026-12-30T14:51:41Z
- **Fermé (ISO)** : 2026-12-30T14:57:20Z
- **Livrable** : `docs/coord-20261230-014917-e9ad-audit-echanges-id.md`
- **Périmètre** : audit P1 en lecture seule sur la route `GET/PATCH/DELETE /api/echanges/[id]` et son contexte (`src/app/api/echanges/route.ts`, `src/lib/validation.ts`, `src/lib/autorisation.ts`, `src/lib/ecriture-auditee.ts`, `src/lib/rls.ts`, `src/lib/rbac-middleware.ts`, `src/db/schema.ts`).
- **Mode** : lecture seule — aucune modification de code, écriture limitée à `docs/`.
