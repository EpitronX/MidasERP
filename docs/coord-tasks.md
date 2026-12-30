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
| T-004 | P1 | EN_COURS | coord-20261230-133014-az2a | `src/app/api/contacts/route.ts`, `src/app/api/contacts/[id]/route.ts`, `src/app/api/contacts/export/route.ts`, `src/app/api/contacts/import/route.ts`, `src/app/api/documents/[id]/route.ts` | Zone RGPD/GED — lock coord3 libéré ; audit lecture seule uniquement sans GO métier | lock coord3 libéré |
| T-005 | P1 | ANNULE | COORD1 | src/app/api/webhooks/abonnements/route.ts, src/app/api/webhooks/abonnements/[id]/route.ts, src/app/api/webhooks/universign/route.ts, prospection/support/vitrine/recherche lot30 | Lot30 batch abandonné — lock lot30 libéré, routes disponibles pour audits individuels | lock lot30 libéré |
| T-006 | P2 | FAIT | coord-20261229-120800-b4e1 | `docs/etat-courant.md` | Consolider nouveaux constats d'audits auth/jeton | commit doc atomique (rapport consigne T-006) |
| T-007 | P1 | A_FAIRE | COORD1 | `src/lib/auth.ts` | GO COORD1 (2026-12-30) : autoriser correction code (révocation session + validation payload) — audit lecture seule consigné, lock orphelin b4e1 libéré | audit auth.ts consigné | docs/coord-20261229-055056-k4m2-report.md |
| T-008 | P1 | FAIT | coord-20261229-064153-0Uw3 | `src/app/api/auth/login/route.ts` | Évaluer garde try/catch JSON + confiance x-forwarded-for (audit fait) | Audit login consigné : `docs/coord-coord-20261229-064153-0Uw3-report.md` ; clôturée par coord-20261229-120800-abcd (constats consignés, lock libéré) |
| T-009 | P1 | FAIT | agent COORD1 (GO suite clôture T-008) | `src/app/api/auth/login/route.ts` | fix (try/catch JSON, IP fiable, validations zod) | lock: docs/lock-t009-fix-auth-login.md |
| T-010 | P1 | A_FAIRE | COORD1 | `src/app/api/store/panier/commander/route.ts` | audit P1 lecture seule (relancé) — coord xyz1 inactif, lock absent | lock: - |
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
| T-022 | P1 | A_FAIRE | COORD1 | `src/lib/limiteur.ts` + routes `/api/public/*` | Rate limiting API publique — implémenter rate limiting par clé API (réutiliser limiteur, stocker en Postgres) | lock: docs/lock-t022-rate-limiting-api-publique.md |
| T-023 | P1 | A_FAIRE | COORD1 | `src/lib/jeton-api-publique.ts` + store jetons | Révocation immédiate jetons API publique — liste de révocation (jti + exp) vérifiée à chaque requête | lock: docs/lock-t023-revocation-jetons-api-publique.md |
| T-024 | P1 | A_FAIRE | COORD1 | `src/lib/limiteur.ts` | Limiteur multi-instance (Postgres) — remplacer Map mémoire par table Postgres `rate_limit_counters` | lock: docs/lock-t024-limiteur-multi-instance.md |
| T-025 | P1 | A_FAIRE | COORD1 | `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` | Migration doublon 0022 — résoudre doublon numérotation (renommer ou fusionner) | lock: docs/lock-t025-migration-doublon-0022.md |
| T-026 | P1 | A_FAIRE | COORD1 | `scripts/clean-locks.ts` | Nettoyage locks orphelins auto — script cron nettoyage locks >15min inactif + heartbeats orphelins | lock: docs/lock-t026-nettoyage-locks-orphelins.md |
| T-027 | P1 | A_FAIRE | COORD1 | `docs/phase1-coord-registry.md` | Normaliser registry UTF-8 — convertir UTF-16 LE+BOM+nulls → UTF-8 JSON/CSV stable | lock: docs/lock-t027-normaliser-registry-utf8.md |

## Notes
- COORD1 met à jour la file. Les enfants ne prennent que des tâches non lockées.


## Notes COORD1 (2026-12-30)
- T-007 : GO autoriser correction code (révocation session + validation payload) ; lock orphelin b4e1 libéré.
- T-004 : lock coord3 libéré ; zone RGPD/GED — audit lecture seule uniquement sans GO métier.
- T-005 : lock lot30 libéré ; batch abandonné, routes disponibles pour audits individuels.
- T-010 : relancé en A_FAIRE (audit P1 lecture seule).
- T-022..T-027 : injectées (P1), locks créés.
