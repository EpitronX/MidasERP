# Lock — fix audit 2026-031 : `src/app/api/webhooks/abonnements/[id]/route.ts`

- id : lock-fix-webhooks-abonnements-id
- owner : COORD1-vague7
- statut : libéré
- libéré : 2026-12-31T03:30:00Z — QA complet vert (lint, 736 tests, typecheck, build) puis commit fix `29d215f`
- horodatage (ISO) : 2026-12-31T00:00:00Z
- périmètre : `src/app/api/webhooks/abonnements/[id]/route.ts` (édition) + `src/app/api/webhooks/abonnements/[id]/route.test.ts` (création)
- contexte lecture seule : `src/lib/validation.ts`, `src/lib/ecriture-auditee.ts`, `src/lib/api.ts`, `src/lib/autorisation.ts`, `src/db/schema-metier.ts`, routes voisines
- exclus : aucune écriture hors périmètre ; aucun `src/lib` verrouillé modifié ; aucune migration ; route parente ; `src/lib/webhooks.ts`
- contrôle préalable (Étape 0) : locks `lock-audit-hdz4-webhooks-abonnements-id` et `lock-audit-hdz4-ecriture-auditee` = `libéré` ; `git status --porcelain` sur la cible = vide
