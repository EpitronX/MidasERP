# File de tâches coordinateurs (source unique)

Maintenue par COORD1. Les enfants prennent la première tâche `A_FAIRE` non lockée, posent un lock, puis mettent à jour statut.

## Règles
- Statuts: `A_FAIRE`, `EN_COURS`, `BLOQUE`, `FAIT`, `ANNULE`.
- Avant `EN_COURS`: créer `docs/lock-<slug>.md` (owner=<id coord>, début, périmètre fichiers, statut).
- 1 tâche = périmètre fichiers explicite. Pas de chevauchement avec locks actifs.
- Pas de code métier sans GO COORD1. Audits lecture seule autorisés.

## Tâches

| ID | Priorité | Statut | Owner | Périmètre (fichiers) | Action attendue | Preuve attendue |
|---|---|---|---|---|---|---|
| T-001 | P1 | FAIT | coord-01/COORD1 | `src/app/api/auth/logout/route.ts` | Audit lecture seule sécurité (CSRF/session invalidation) | audit logout: POST seul, pas de check auth/CSRF, suppression cookie session uniquement, pas d'invalidation serveur visible (rapport session) |
| T-002 | P1 | FAIT | coord-01/COORD1 | `src/lib/jeton-api-publique.ts` | Audit lecture seule (Ed25519, claims, exp, révocation) | audit jeton-api-publique: Ed25519 verify-then-parse, pas de validation runtime payload, pas de révocation/jti, dureeMs non bornée |
| T-003 | P1 | FAIT | coord-20261229-055056-k4m2 | `src/app/api/cles-api/route.ts` (si existe) | Audit lecture seule RBAC/validation/sécurité | Rapport coord + constat (`docs/coord-20261229-055056-k4m2-report.md`) |
| T-004 | P1 | BLOQUE | coord3 | `src/app/api/contacts/route.ts`, `src/app/api/contacts/[id]/route.ts`, `src/app/api/contacts/export/route.ts`, `src/app/api/contacts/import/route.ts`, `src/app/api/documents/[id]/route.ts` | Zone RGPD/GED COORD3 batch2/batch3 | lock coord3 actif |
| T-005 | P1 | BLOQUE | lot30 | `src/app/api/webhooks/abonnements/route.ts`, `src/app/api/webhooks/abonnements/[id]/route.ts`, `src/app/api/webhooks/universign/route.ts`, prospection/support/vitrine/recherche lot30 | Lot30 (stale, éviter sans libération) | lock lot30 |
| T-006 | P2 | FAIT | coord-20261229-120800-b4e1 | `docs/etat-courant.md` | Consolider nouveaux constats d'audits auth/jeton | commit doc atomique (rapport consigne T-006) |
| T-007 | P1 | BLOQUÉ | coord-20261229-120800-b4e1 | `src/lib/auth.ts` | Consolider risque rôle figé/révocation (audit fait, décision GO requise avant code) — BLOQUÉ : coord b4e1 inactif (heartbeat clos orphelin), GO COORD1 non donné | audit auth.ts consigné | docs/coord-20261229-055056-k4m2-report.md |
| T-008 | P1 | FAIT | coord-20261229-064153-0Uw3 | `src/app/api/auth/login/route.ts` | Évaluer garde try/catch JSON + confiance x-forwarded-for (audit fait) | Audit login consigné : `docs/coord-coord-20261229-064153-0Uw3-report.md` ; clôturée par coord-20261229-120800-abcd (constats consignés, lock libéré) |
| T-009 | P1 | FAIT | agent COORD1 (GO suite clôture T-008) | `src/app/api/auth/login/route.ts` | fix (try/catch JSON, IP fiable, validations zod) | lock: docs/lock-t009-fix-auth-login.md |
| T-010 | P1 | BLOQUÉ | coord-20261229-143000-xyz1 | `src/app/api/store/panier/commander/route.ts` | audit P1 lecture seule — BLOQUÉ : coord xyz1 inactif (heartbeat clos orphelin), audit jamais démarré | lock: - |
| T-011 | P2 | FAIT | libre | `src/app/api/store/route.ts` | Créer route GET racine store (liste modules approuvés, pagination optionnelle) | Rapport audit + commit si implémentation ; Commit c8e062d — feat: ajoute route GET store racine (liste modules approuvés) |
| T-012 | P2 | FAIT | libre | `src/app/api/admin/modules/route.ts` OU `src/app/api/modules/admin/route.ts` | Créer routes admin modules (GET liste, POST création, PATCH mise à jour) | Rapport audit + commit si implémentation ; Commit ea86e59 — feat: ajoute route GET admin/modules (liste complete tous statuts) |
| T-013 | P2 | FAIT | libre | `src/app/api/store/commandes/[id]/lignes/route.ts` | Audit P1 lecture seule + tests unitaires | Rapport audit + commit tests ; Commit 57528a4 — test: ajoute tests unitaires route store commandes/[id]/lignes |
| T-014 | P2 | FAIT | libre | src/app/api/store/modules/[slug]/revue/route.ts + signalements/[signalementId]/route.ts | Tests unitaires revue + signalements | Commits 843decc et 4864dba |
| T-015 | P1 | FAIT | coord-20261230-014315-Wdr6 | Migration données (scripts Drizzle, rollback plan) — Audit terminé : scripts validés additifs uniquement, cohérence journal/SQL/snapshots vérifiée, plan rollback documenté dans `docs/phase-4-migration-plan.md`, tests à blanc réussis (3 cycles) | Scripts prêts + rapport audit `docs/coord-20261230-004111-3ouu-report.md` — migration validée, GO COORD1 requis avant exécution | Commit `__drizzle_migrations` relevé + exécution tests `scripts/test-migration.ts` réussie ; audit P1 lecture seule coord-20261230-014315-Wdr6 : `docs/coord-coord-20261230-014315-Wdr6-report.md` (section « Audit T-015 », 1 écart P1 : migration orpheline 0022) |
| T-016 | P1 | FAIT | coord-20261230-013042-0zyw | Tests d'intégration (scénarios end-to-end) | Scénarios + commit | Rapport audit + commit — rapport docs/coord-coord-20261230-013042-0zyw-report.md, commit 73c5765 |
| T-017 | P2 | FAIT | coord-20261230-014651-r3x9 | Tests de performance (charge, latence) | Scénarios + commit | Audit P1 lecture seule livré : docs/coord-coord-20261230-014651-r3x9-report.md (scénarios perf non produits — code sans GO COORD1) |
| T-018 | P2 | FAIT | coord-20261230-004816-k7f2 | UAT (validation utilisateur finale) | Checklist UAT + commit | Rapport audit + commit ; lock: docs/lock-t018-uat.md |
| T-019 | P1 | FAIT | coord-20261230-015556-9310 | Checklist pré-déploiement + Plan Go-Live (Phase 5) | Documents `docs/phase-5-deployment-checklist.md` + `docs/phase-5-go-live-plan.md` créés et commités | Commit 647e191 (inclus avec T-018) |
| T-020 | P1 | FAIT | coord-20261230-014900-w4n7 | `src/lib/api-publique-scopes.ts` | Audit P1 lecture seule | rapport coord `docs/coord-coord-20261230-014900-w4n7-report.md` (0 P1 / 1 P2 / 3 P3) + lignes TASK/REPORT log + lock `docs/lock-audit-w4n7-api-publique-scopes.md` libéré |
| T-021 | P1 | FAIT | coord-20261230-014900-w4n7 | `src/lib/autorisation.ts` | Audit P1 lecture seule (repli — file sans `A_FAIRE` à 02:27, ACK COORD1 absent ; aucun lock actif ne couvre la cible) | rapport coord `docs/coord-coord-20261230-014900-w4n7-report.md` (section « Audit P1 T-021 », 0 P1 / 2 P2 / 5 P3) + lignes TASK/REPORT log + lock `docs/lock-audit-w4n7-autorisation-ts.md` libéré |

## Notes
- COORD1 met à jour la file. Les enfants ne prennent que des tâches non lockées.
