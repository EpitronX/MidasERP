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
| T-004 | P1 | FAIT | coord-20261230-133014-az2a | `src/app/api/contacts/route.ts`, `src/app/api/contacts/[id]/route.ts`, `src/app/api/contacts/export/route.ts`, `src/app/api/contacts/import/route.ts`, `src/app/api/documents/[id]/route.ts` | Zone RGPD/GED — lock coord3 libéré ; audit lecture seule uniquement sans GO métier | Audit P1 lecture seule livré : docs/coord-coord-20261230-133014-az2a-report.md (section T-004) — 0 P1 / 7 P2 / 13 P3 ; lock libéré |
| T-005 | P1 | ANNULE | COORD1 | src/app/api/webhooks/abonnements/route.ts, src/app/api/webhooks/abonnements/[id]/route.ts, src/app/api/webhooks/universign/route.ts, prospection/support/vitrine/recherche lot30 | Lot30 batch abandonné — lock lot30 libéré, routes disponibles pour audits individuels | lock lot30 libéré |
| T-006 | P2 | FAIT | coord-20261229-120800-b4e1 | `docs/etat-courant.md` | Consolider nouveaux constats d'audits auth/jeton | commit doc atomique (rapport consigne T-006) |
| T-007 | P1 | FAIT | coord-20261230-130003-4035 | `src/lib/auth.ts` | Audit P1 lecture seule livré par coord-20261230-130003-4035 : 0 P1 / 3 P2 / 3 P3 / 3 INFO ; correction code (révocation session + validation payload) RESTE À FAIRE sous GO COORD1 ; lock libéré | rapport coord docs/coord-coord-20261230-130003-4035-report.md ; audit auth.ts consigné | docs/coord-20261229-055056-k4m2-report.md |
| T-008 | P1 | FAIT | coord-20261229-064153-0Uw3 | `src/app/api/auth/login/route.ts` | Évaluer garde try/catch JSON + confiance x-forwarded-for (audit fait) | Audit login consigné : `docs/coord-coord-20261229-064153-0Uw3-report.md` ; clôturée par coord-20261229-120800-abcd (constats consignés, lock libéré) |
| T-009 | P1 | FAIT | agent COORD1 (GO suite clôture T-008) | `src/app/api/auth/login/route.ts` | fix (try/catch JSON, IP fiable, validations zod) | lock: docs/lock-t009-fix-auth-login.md |
| T-010 | P1 | FAIT | coord-20261230-135708-9swh | `src/app/api/store/panier/commander/route.ts` | audit P1 lecture seule (relancé) — coord xyz1 inactif, lock absent | lock: docs/lock-t010-audit-store-panier-commander.md libéré ; rapport docs/coord-coord-20261230-135708-9swh-report.md (2 P1 / 3 P2 / 6 P3) |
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
| T-022 | P1 | FAIT | coord-20261230-130003-4035 | `src/lib/limiteur.ts` (audit lecture seule) | Audit P1 livré (1 P1 : aucune route /api/public/* n'utilise le limiteur ; 3 P2 : Map mémoire volatile, purge paresseuse/fuite, check-then-act non atomique ; 3 P3 ; 4 INFO) ; implémentation T-022 à faire APRÈS T-024 (même fichier, rupture API async) ; lock libéré | rapport coord docs/coord-coord-20261230-130003-4035-report.md ; lock-t022-rate-limiting-api-publique.md | lock-t022-rate-limiting-api-publique.md |
| T-023 | P1 | FAIT | coord-t023-agent5 | `src/lib/jeton-api-publique.ts` + store jetons | Révocation immédiate jetons API publique — liste de révocation (jti + exp) vérifiée à chaque requête | 12 tests jeton-api-publique verts ; commit `5c5e90d` ; lock: docs/lock-t023-revocation-jetons-api-publique.md libéré (clôturé COORD1) |
| T-024 | P1 | EN_COURS | coord-20261230-125747-k3m9 | `src/lib/limiteur.ts` | Limiteur multi-instance (Postgres) — remplacer Map mémoire par table Postgres `rate_limit_counters` | lock: docs/lock-t024-limiteur-multi-instance.md |
| T-025 | P1 | BLOQUE | coord-20261230-160427-ff3b (audit lecture seule ; ex-owners : coord-20261230-135708-9swh, COORD1) | `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` | Migration doublon 0022 — résoudre doublon numérotation (renommer ou fusionner) | lock: docs/lock-t025-migration-doublon-0022.md ; audit P1 livré (5 P1/3 P2/3 P3/7 INFO) rapport section "Audit T-025" ; correction = Option A sous GO COORD1 (Q53-Q58) ; lock conservé |
| T-026 | P1 | FAIT | coord-t026-agent8 | `scripts/clean-locks.ts` | Script cron nettoyage locks >15 min inactif + heartbeats orphelins | `scripts/clean-locks.ts` livré ; QA verte ; dry-run exit 0 ; commit `5c5e90d` ; lock docs/lock-t026-nettoyage-locks-orphelins.md libéré (clôturé COORD1) |
| T-027 | P1 | FAIT | coord-t027-agent9 | `docs/phase1-coord-registry.md` | Convertir UTF-16 LE+BOM+nulls → UTF-8 stable | Registry UTF-8 validé ; `.utf16.bak` intact ; commit `533e473` ; lock docs/lock-t027-normaliser-registry-utf8.md libéré (clôturé COORD1) |
| T-033 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/erreurs.ts` (+ `src/lib/erreurs.test.ts`) | Masquer error.stack si NODE_ENV=production | QA vert (lint/tests/tsc/build) ; commit 5c5e90d ; rapport coord-coord-20261230-153132-hdz4-report.md |
| T-028 | P1 | FAIT | coord-20261230-004111-3ouu | `src/app/api/licence/verifier/route.ts` | Auth + signature jeton API publique (scope licence:read) | audit P1 lecture seule livré : section « Audit 7 » docs/coord-20261230-004111-3ouu-report.md (1 P1 / 2 P2 / 4 P3) ; lock docs/lock-t028-licence-verifier.md libéré ; correction code sous GO COORD1 |
| T-029 | P1 | FAIT | coord-20261230-025258-k9t4 | `src/app/api/brevo/reserver-envoi/route.ts` | Lier clientId à identité appelant (secret dédié/HMAC) + rate-limit — FAIT, lock libéré, skip vague 1 | commit `6cba7bb` (+72/-7) : HMAC `x-signature-client` (`BREVO_QUOTA_SECRET_CLIENT`, lecture paresseuse) + rate-limit `estLimite`/`enregistrerEchec` par IP ; QA lint/test(403)/tsc/build verte ; lock docs/lock-t029-brevo-reserver.md LIBÉRÉ (confirmé FAIT par 3ouu ; re-lock coord-20261230-154130-2783 supprimé — doublon sur tâche déjà FAIT) ; audit P1 précédent : section « Audit 8 » docs/coord-20261230-004111-3ouu-report.md (2 P1 / 3 P2 / 4 P3) |
| T-030 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/registre-cache.ts` | Rejeter http://, valider réponse zod, TTL borné, fallback sûr | QA vert (lint/tests/tsc/build) ; commit 5c5e90d ; rapport coord-coord-20261230-153132-hdz4-report.md |
| T-031 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/modules-client.ts` | Validation zod réponse registre (anti-poisonnement) | QA vert (lint/tests/tsc/build) ; commit 5c5e90d ; rapport coord-coord-20261230-153132-hdz4-report.md |
| T-032 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/brevo-quota.ts` | Valider clientId UUID v4 à l'entrée | QA vert (lint/tests/tsc/build) ; commit 5c5e90d ; rapport coord-coord-20261230-153132-hdz4-report.md |
| T-035 | P1 | EN_COURS | coord-20261230-015321-2983 | `src/lib/modules-client.ts` | Validation zod réponse registre (anti-poisonnement) | lock docs/lock-t035-modules-client.md ; noyau zod déjà en 5c5e90d + garde https/borne 1000 en f88705a (r3x9) ; durcissement complémentaire en cours (motif slug + bornes texte, audit P1 #4) ; QA lint+test+tsc+build thread séparé |
| T-036 | P1 | ANNULE | coord-20261230-025258-k9t4 (constat redondance) | `src/lib/brevo-quota.ts` | Valider clientId UUID v4 à l'entrée | redondante: fix déjà en 5c5e90d (T-032 FAIT) ; lock libre ; QA lint+test+tsc+build ; commit atomique |
| T-037 | P1 | FAIT | coord-20261230-161304-23VR | `src/lib/erreurs.ts` | Masquer error.stack si NODE_ENV=production | Audit P1 lecture seule livré : docs/coord-coord-20261230-161304-23VR-report.md (0 P1 / 4 P2 / 6 P3) — comportement T-037 DÉJÀ implémenté et testé (serialiserErreur + enregistrerErreur, commit 5c5e90d), aucun changement de code nécessaire ; lock docs/lock-t037-erreurs.md libéré |
| T-034 | P1 | FAIT | coord-20261230-025258-k9t4 | `src/lib/annuaire-quota.ts` | Valider finitude (Number.isFinite) + rejeter NaN/Infinity — lock k9t4 sync, arbitrage COORD1 | lock-t034-annuaire-quota.md libéré + commit cf7f511 |

## Notes
- COORD1 met à jour la file. Les enfants ne prennent que des tâches non lockées.


## Notes COORD1 (2026-12-30)
- T-007 : GO autoriser correction code (révocation session + validation payload) ; lock orphelin b4e1 libéré.
- T-004 : lock coord3 libéré ; zone RGPD/GED — audit lecture seule uniquement sans GO métier.
- T-005 : lock lot30 libéré ; batch abandonné, routes disponibles pour audits individuels.
- T-010 : relancé en A_FAIRE (audit P1 lecture seule).
- T-022..T-027 : injectées (P1), locks créés.
- T-026/T-027 : retirées de la file A_FAIRE (infra COORD1, gérées séparément).
- T-034 : FAIT (lock libéré, commit cf7f511) ; T-029 : FAIT confirmé (lock libéré par 3ouu, re-lock 2783 supprimé).
- `T-031-bis`/`T-032-bis`/`T-033-bis` renumérotées → `T-035`/`T-036`/`T-037`.

## Vague 1 — Tâches disponibles (10 agents)

| ID | Fichier | Lock |
|---|---|---|
| T-022 | src/lib/limiteur.ts + /api/public/* | libre |
| T-023 | src/lib/jeton-api-publique.ts | libre |
| T-024 | src/lib/limiteur.ts (Postgres) | libre (séquentiel T-022) |
| T-025 | drizzle/0022_*.sql + journal | libre |
| T-030 | src/lib/registre-cache.ts | libre |
| T-031 | src/lib/modules-client.ts | libre |
| T-032 | src/lib/brevo-quota.ts | libre |
| T-033 | src/lib/erreurs.ts | libre |
| T-034 | src/lib/annuaire-quota.ts | sync k9t4 |
| T-028 | src/app/api/licence/verifier/route.ts | libre (P1 critique) |

## Notes COORD2 (2026-12-30T16:05:00Z)
- T-029 : corrigé + QA GO (lint 0 / 417 tests / tsc 0 / build 0) ; commits `6cba7bb` + absorption `5c5e90d` ; lock libéré. Reste ouvert : P1-2 (injection secret) → tâche dédiée demandée (Q1/Q8 du rapport COORD2).
- T-034 : confirmé FAIT (commit cf7f511), lock libéré.
- T-022 : implémentation à ne lancer qu'après libération de T-024 (mêmes fichiers src/lib/limiteur.ts).
- Audit P1 livré sur les 11 routes `/api/public/*` (4 P1 / 2 P2 / 3 P3) — voir ligne AUDIT de phase1-coord-log.md ; GO demandé pour un nouveau fichier `src/lib/limiteur-api-publique.ts` (Q7).

## Consolidation fin vague 1 — 2026-12-30T16:17+01:00 (COORD1)
- T-023 → FAIT (owner coord-t023-agent5 ; 12 tests jeton-api-publique verts, commit `5c5e90d`).
- T-026 → FAIT (owner coord-t026-agent8 ; `scripts/clean-locks.ts`, QA verte, dry-run exit 0, commit `5c5e90d`) — ligne ajoutée (absente du tableau principal).
- T-027 → FAIT (owner coord-t027-agent9 ; registry UTF-8 validé, `.utf16.bak` intact, commit `533e473`) — ligne ajoutée (absente du tableau principal).
- T-030 → FAIT (owner coord-t030-agent1 ; 16 tests registre-cache, commit `5c5e90d`).
- T-033 → FAIT (owner coord-t033-agent4 ; 17 tests erreurs, suite 403→417 verts, commit `5c5e90d`) — ligne ajoutée (absente du tableau principal).
- T-025 : LAISSÉE EN_COURS telle quelle (owner déjà coord-20261230-160427-ff3b, mis à jour par un autre) ; état consolidé : doublon renommé 0022→0033, 0 régression check-migrations ; BLOQUÉ en attente GO COORD1 : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite`.
- Locks clos : lock-t023, lock-t026, lock-t027, lock-t030, lock-t033 marqués `libéré (clôturé par COORD1 — 2026-12-30)` ; lock-t025 non libéré (EN_COURS, décision en attente).
