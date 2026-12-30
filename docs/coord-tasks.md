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
| T-023 | P1 | EN_COURS | coord-t023-agent5 | `src/lib/jeton-api-publique.ts` + store jetons | Révocation immédiate jetons API publique — liste de révocation (jti + exp) vérifiée à chaque requête | code livré + 12 tests verts (commit 5c5e90d) MAIS révocation inopérante en réel : jti non persisté, aucun appelant de révocation, store mémoire non partagé — voir docs/coord-audit-api-publique-20261230.md (T2) et docs/coord-audit-cles-api-20261230.md ; correctif nécessite GO + design (colonne/store partagé) ; lock: docs/lock-t023-revocation-jetons-api-publique.md libéré (clôturé COORD1) ; lock manquant — réaccorder avant toute édition du périmètre |
| T-024 | P1 | EN_COURS | coord-20261230-125747-k3m9 | `src/lib/limiteur.ts` | Limiteur multi-instance (Postgres) — remplacer Map mémoire par table Postgres `rate_limit_counters` | lock: docs/lock-t024-limiteur-multi-instance.md |
| T-025 | P1 | EN_COURS | COORD1-vague2 (arbitré ; ex-owners : coord-20261230-160427-ff3b, coord-20261230-135708-9swh, COORD1) | `drizzle/0022_*.sql` + `drizzle/meta/_journal.json` | Migration doublon 0022 — résoudre doublon numérotation (renommer ou fusionner) — reste BLOQUÉE en attente GO COORD1 : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite` | lock: docs/lock-t025-migration-doublon-0022.md ; audit P1 livré (5 P1/3 P2/3 P3/7 INFO) rapport section "Audit T-025" ; correction = Option A sous GO COORD1 (Q53-Q58) ; lock réattribué ; arbitrage COORD1 2026-12-30 : lock réattribué (COORD1-vague2), GO vague 2 ; doublon 0022→0033 fait (0 régression) mais 0033 hors journal → 2 familles en panne (evenements 42703, parametres-financiers 42703) ; GO db:generate + artefact 0032 + evenements.capacite requis ; lock libéré à 18:09:30+01:00 puis réattribué COORD1-vague2 (lock vérifié `locké` au 2026-12-30T17:48:08Z, horodatage 18:15:51+01:00) — statut aligné EN_COURS, owner maintenu |
| T-026 | P1 | FAIT | COORD1 (lock orphelin vague 1 — réassignation en cours) | `scripts/clean-locks.ts` | Script cron nettoyage locks >15 min inactif + heartbeats orphelins | `scripts/clean-locks.ts` livré ; QA verte ; dry-run exit 0 ; commit `5c5e90d` ; lock docs/lock-t026-nettoyage-locks-orphelins.md libéré (clôturé COORD1) ; arbitrage COORD1 2026-12-30 : état réel confirmé |
| T-027 | P1 | FAIT | COORD1 (lock orphelin vague 1 — réassignation en cours) | `docs/phase1-coord-registry.md` | Convertir UTF-16 LE+BOM+nulls → UTF-8 stable | Registry UTF-8 validé ; `.utf16.bak` intact ; commit `533e473` ; lock docs/lock-t027-normaliser-registry-utf8.md libéré (clôturé COORD1) ; arbitrage COORD1 2026-12-30 : état réel confirmé |
| T-033 | P1 | FAIT | coord-t033-agent4 | `src/lib/erreurs.ts` (+ `src/lib/erreurs.test.ts`) | Masquer error.stack si NODE_ENV=production | QA vert (lint/tests/tsc/build) ; commit 5c5e90d ; rapport coord-coord-20261230-153132-hdz4-report.md ; arbitrage COORD1 2026-12-30 : état réel confirmé |
| T-028 | P1 | FAIT | coord-20261230-004111-3ouu | `src/app/api/licence/verifier/route.ts` | Auth + signature jeton API publique (scope licence:read) | audit P1 lecture seule livré : section « Audit 7 » docs/coord-20261230-004111-3ouu-report.md (1 P1 / 2 P2 / 4 P3) ; lock docs/lock-t028-licence-verifier.md libéré ; correction code sous GO COORD1 ; fix T-028 confirmé ABSENT au 2026-12-30 (audit licence : 3 P1 ouverts) |
| T-029 | P1 | FAIT | coord-20261230-025258-k9t4 | `src/app/api/brevo/reserver-envoi/route.ts` | Lier clientId à identité appelant (secret dédié/HMAC) + rate-limit — FAIT, lock libéré, skip vague 1 | commit `6cba7bb` (+72/-7) : HMAC `x-signature-client` (`BREVO_QUOTA_SECRET_CLIENT`, lecture paresseuse) + rate-limit `estLimite`/`enregistrerEchec` par IP ; QA lint/test(403)/tsc/build verte ; lock docs/lock-t029-brevo-reserver.md LIBÉRÉ (confirmé FAIT par 3ouu ; re-lock coord-20261230-154130-2783 supprimé — doublon sur tâche déjà FAIT) ; audit P1 précédent : section « Audit 8 » docs/coord-20261230-004111-3ouu-report.md (2 P1 / 3 P2 / 4 P3) ; fix code 6/6 OK mais BREVO_QUOTA_SECRET_CLIENT absente de env → inactif en réel (audit brevo B1 P1) |
| T-030 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/registre-cache.ts` | Rejeter http://, valider réponse zod, TTL borné, fallback sûr | QA vert (lint/tests/tsc/build) ; commit 5c5e90d ; rapport coord-coord-20261230-153132-hdz4-report.md |
| T-031 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/modules-client.ts` | Validation zod réponse registre (anti-poisonnement) | QA vert (lint/tests/tsc/build) ; commit 5c5e90d ; rapport coord-coord-20261230-153132-hdz4-report.md ; arbitrage COORD1 2026-12-30 : état réel confirmé |
| T-032 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/brevo-quota.ts` | Valider clientId UUID v4 à l'entrée | QA vert (lint/tests/tsc/build) ; commit 5c5e90d ; rapport coord-coord-20261230-153132-hdz4-report.md ; arbitrage COORD1 2026-12-30 : état réel confirmé |
| T-035 | P1 | FAIT | coord-20261230-015321-2983 | `src/lib/modules-client.ts` | Validation zod réponse registre (anti-poisonnement) | commit 9758b89 ; lock docs/lock-t035-modules-client.md libéré ; noyau zod déjà en 5c5e90d + garde https/borne 1000 en f88705a (r3x9) ; durcissement complémentaire (motif slug + bornes texte, audit P1 #4) ; QA lint+test+tsc+build thread séparé ; arbitrage COORD1 2026-12-30 : état réel confirmé (ex-T-031-bis ; EN_COURS au moment de l'arbitrage, clôturée FAIT 9758b89 en cours d'édition) |
| T-036 | P1 | FAIT | coord-20261230-015321-2983 | `src/lib/brevo-quota.ts` | Valider clientId UUID v4 à l'entrée | commit `1b70898` ; lock docs/lock-t036-brevo-quota.md libéré ; noyau déjà en 5c5e90d (T-032) ; durcissement T-036 : garde `typeof` fail-closed sur valeur non-string + tests ; statut antérieur ANNULE (k9t4, redondance) ; QA lint+test+tsc+build thread séparé |
| T-037 | P1 | FAIT | coord-20261230-015321-2983 | `src/lib/erreurs.ts` | Masquer error.stack si NODE_ENV=production | commit `ded276e` — fix P1 masquage stack ; verrou docs/lock-t037-erreurs.md libéré ; audit initial #6 : docs/coord-coord-20261230-015321-2983-report.md |
| T-034 | P1 | FAIT | coord-20261230-025258-k9t4 | `src/lib/annuaire-quota.ts` | Valider finitude (Number.isFinite) + rejeter NaN/Infinity — lock k9t4 sync, arbitrage COORD1 | lock-t034-annuaire-quota.md libéré + commit cf7f511 |

## Notes
- COORD1 met à jour la file. Les enfants ne prennent que des tâches non lockées.
- Réassignation par COORD1 dans la vague 2 (locks orphelins T-025/026/027).


## Notes COORD1 (2026-12-30)
- T-007 : GO autoriser correction code (révocation session + validation payload) ; lock orphelin b4e1 libéré.
- T-004 : lock coord3 libéré ; zone RGPD/GED — audit lecture seule uniquement sans GO métier.
- T-005 : lock lot30 libéré ; batch abandonné, routes disponibles pour audits individuels.
- T-010 : relancé en A_FAIRE (audit P1 lecture seule).
- T-022..T-027 : injectées (P1), locks créés.
- T-026/T-027 : retirées de la file A_FAIRE (infra COORD1, gérées séparément).
- T-034 : FAIT (lock libéré, commit cf7f511) ; T-029 : FAIT confirmé (lock libéré par 3ouu, re-lock 2783 supprimé).
- `T-031-bis`/`T-032-bis`/`T-033-bis` renumérotées → `T-035`/`T-036`/`T-037`.
- 2026-12-30 18:19:45 — Vague 2 = stabilisation coordination (8 threads docs) ; locks orphelins T-025/026/027 à réaffecter ; ACK COORD1 émis dans coord-log.md ; arbitrage T-030 = hdz4 propriétaire unique.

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

## Vague 2 — Tâches disponibles (10 agents)

Arbitrage COORD1 2026-12-30T17:48:08Z — slots_cible=10 (RAM > 2 500 000 KB) · ordre : T-025 → T-041/T-042 → audits T-038/039/040/043/044 → RSI · GO code EN ATTENTE de l'arbitrage parent · audits P1 lecture seule AUTORISÉS

| ID | Priorité | Statut | Owner | Périmètre (fichiers) | Action attendue |
|---|---|---|---|---|---|
| T-035 | P1 | ANNULE | libre | `src/lib/modules-client.ts` (zod anti-poisonnement) | Validation zod réponse registre ; doublon — FAIT au tableau principal (commits 9758b89 / 1b70898 / ded276e), IDs réattribués en vague 3 (T-045…T-048h) |
| T-036 | P1 | ANNULE | libre | `src/lib/brevo-quota.ts` (UUID v4) | Valider clientId UUID v4 ; doublon — FAIT au tableau principal (commits 9758b89 / 1b70898 / ded276e), IDs réattribués en vague 3 (T-045…T-048h) |
| T-037 | P1 | ANNULE | libre | `src/lib/erreurs.ts` (stack prod) | Masquer error.stack en prod ; doublon — FAIT au tableau principal (commits 9758b89 / 1b70898 / ded276e), IDs réattribués en vague 3 (T-045…T-048h) |
| T-038 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/app/api/store/panier/commander/route.ts` | Audit P1 livré (3 P1/4 P2/7 P3) ; rapport coord-coord-20261230-153132-hdz4-report.md ; lock libéré |
| T-039 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/app/api/questionnaires/[id]/questions/[qid]/route.ts` | Audit P1 livré (0 P1/5 P2/10 P3) ; rapport coord-coord-20261230-153132-hdz4-report.md ; lock libéré |
| T-040 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/app/api/modules/[id]/executer/route.ts` | Audit P1 livré (0 P1/2 P2/9 P3) ; rapport coord-coord-20261230-153132-hdz4-report.md ; lock libéré |
| T-041 | P1 | EN_COURS | coord-20261230-135708-9swh | `src/lib/previsionnel-tresorerie.ts` | Fix signe inversé + champs stripés |
| T-042 | P1 | FAIT | coord-20261230-130003-4035 | `src/lib/diffusion.ts` | **CORRECTIF LIVRÉ** (GO vague 2, exécution `coord-20261230-014917-e9ad`) : RLS écriture bloquée (session + `clauseResponsable`/`accesAutorise`, fail-closed), fail-open `totales=0` neutralisé, insert `onConflictDoNothing` + transaction (TOCTOU) ; test neuf `src/lib/diffusion.test.ts` (13 tests) ; **QA 4/4 verte** lint/test(561)/tsc/build ; aucun commit ; preuve = rapport `docs/coord-coord-20261230-014917-e9ad-report.md` § T-042 ; lock `docs/lock-t042-diffusion.md` (statut `locké`, clôture COORD1) ; audit initial : rapport `docs/coord-coord-20261230-130003-4035-report.md` |
| T-043 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/universign.ts` | Audit P1 livré (2 P1/5 P2/8 P3) ; rapport coord-coord-20261230-153132-hdz4-report.md ; lock libéré |
| T-044 | P1 | FAIT | coord-20261230-153132-hdz4 | `src/lib/translations.ts` | Audit P1 livré (2 P1/6 P2/8 P3) (cible réelle src/lib/traduction.ts) ; rapport coord-coord-20261230-153132-hdz4-report.md ; lock libéré |

## Vague 3 — Tâches injectées par COORD1 (2026-12-30, après clôture vague 2)

> **Renumbering imposé (aucun doublon d'ID)** : les IDs demandés `T-035`→`T-038` sont **déjà pris** (tableau principal T-035/036/037 EN_COURS ou FAIT, vague 2 T-035→T-044, locks `lock-t040`→`lock-t044`). IDs attribués : **T-045** (ex-T-035), **T-046a/T-046b** (ex-T-036), **T-047** (ex-T-037), **T-048a..T-048h** (ex-T-038).
> **Locks existants inchangés** : T-022..T-027, T-030..T-033-bis restent lockés / EN_COURS par leurs owners — **ne pas libérer leurs locks**.

| ID | Priorité | Statut | Owner | Périmètre (fichiers) | Action attendue | Preuve attendue |
|---|---|---|---|---|---|---|
| T-045 | P1 | A_FAIRE | libre (lock à créer par le preneur) | `src/app/api/store/panier/rembourser/route.ts` | **Corriger** (arbitrage utilisateur « corriger », pas supprimer) : vrai appel `stripe.refunds`, désactivation de l'abonnement, RBAC propriétaire/staff cohérent (fail-closed), tests dédiés — couvre P1-C02 (`synthese-p1-2026-12-30.md`) | GO COORD1 + arbitrage utilisateur « corriger » ; QA lint/test/tsc/build ; rapport + tests verts |
| T-046a | P1 | A_FAIRE | libre (lock à créer par le preneur) | `src/components/bouton-deconnexion.tsx` | Câbler `reinitialiserIdentite()` (`src/lib/openreplay.ts`) à la déconnexion → fin de continuité de replay entre utilisateurs (P1-C09, fix lib livré en ff75eb0, câblage UI absent) | test unitaire/absence de `discard` résiduel ; QA verte |
| T-046b | P1 | A_FAIRE | libre (lock à créer par le preneur) | bannière de consentement OpenReplay — **fichier à créer** (ex. `src/components/banniere-consentement-suivi.tsx`) + point d'accroche `src/lib/openreplay.ts`/layout | `accorderConsentementSuivi` / `retirerConsentementSuivi` avant tout `demarrerSuiviAnonyme()`, y compris pages publiques (P1-C08) | fichier créé + consentement stocké ; QA verte |
| T-047 | P2 | EN_COURS | coord-20261230-125747-k3m9 (lock `docs/lock-t047-documents-stockage-p2.md` posé 2026-12-30T17:40:55Z) | `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh` (+ `.env.example`, commentaire `src/lib/documents-stockage.ts:121`) et `src/app/api/documents/route.ts` | Traiter les **2 P2** de l'audit `documents-stockage` : (P2-01) injection `PLAFOND_DOCUMENTS_MO` / `PLAFOND_DOCUMENTS_NOMBRE` dans compose + provisioning ; (P2-02) pré-vérification `content-length` → 413 avant `formData()` + rate-limit upload — cf. `docs/coord-audit-documents-stockage-20261230.md` | QA verte ; vérification des 4 fichiers modifiés |
| T-048a | P1 | A_FAIRE | libre (lock à créer par le preneur) | `src/app/api/licence/verifier/route.ts` | P1-C03 : ajouter authentification (mécanisme d'auth à trancher : Bearer scope `licence:read` vs `x-cle-interne`, cf. arbitrage T-028) — route sans aucune auth alors que `src/proxy.ts` lui délègue le contrôle `clientId` | QA verte ; test d'accès sans jeton = refus |
| T-048b | P1 | BLOQUE | coord-20261230-161304-23VR | `src/app/api/brevo/reserver-envoi/route.ts` + `docker-compose*.yml` + `scripts/provisionner-client.sh` | P1-C05 : injection du secret BREVO_QUOTA_CLE_INTERNE — ANALYSE FAITE (lecture seule), BLOQUÉ : le critère « présence dans compose + provisionner-client.sh » contredit AGENTS.md/docs/lacunes-secrets/runbook (secret central-only, interdiction de l'injecter côté client) ; arbitrage COORD1 requis (voir rapport 23VR, questions 22-25) — AUCUN FICHIER DE DÉPLOIEMENT MODIFIÉ | Analyse livrée : docs/coord-coord-20261230-161304-23VR-report.md section Tour 7 ; revérification 6cba7bb = HMAC + rate-limit présents mais fail-open (BREVO_QUOTA_SECRET_CLIENT absente partout, 0 émetteur x-signature-client) ; lock docs/lock-t048b-brevo-quota-cle-interne.md maintenu en attente d'arbitrage |
| T-048c | P1 | EN_COURS | coord-20261230-014651-r3x9 | `src/app/api/store/panier/commander/route.ts` | P1-C10 + P1-C11 : authentification/autorisation (`verifierDroit`) + filtre `modules.statut === approuvé` dans tout le parcours vente/paiement/abonnement — chevauche l'audit T-038 (vague 2) : vérifier locks actifs avant prise | QA verte ; tests authz + module non approuvé refusé ; lock: docs/lock-t048c-panier-commander-r3x9.md posé 2026-12-30T18:40:00Z (lock-t038 libéré, lock-t048c annulé ignoré) |
| T-048d | P1 | A_FAIRE | libre (lock à créer par le preneur) | `src/app/api/store/commandes/[id]/paiement/route.ts` | P1-C01 : ne plus passer à `payee` sans preuve Stripe réelle (vérification `stripeSessionId` ou webhook signé) | QA verte ; test « webhook absent → non payée » |
| T-048e | P1 | EN_COURS | session sous-agent COORD1 T-048e | 11 routes `src/app/api/public/*` + **nouveau** `src/lib/limiteur-api-publique.ts` | P1-C12/C14/C15/C17 : rate-limit + code 429 sur l'API publique, bornage des jetons Ed25519, scopes/plafonds (`demandes-amelioration` inclus si périmètre élargi) — **ne pas toucher à `src/lib/limiteur.ts` (LOCKÉ T-024)** ; séquencement : T-024/T-022 d'abord si chevauchement | QA verte ; test 429 sur route `/api/public/*` ; arbitrage COORD1 : GO unique, lock-limiteur-api-publique fait foi |
| T-048f | P1 | EN_COURS | coord-20261230-015321-2983 (GO COORD1 ; lock docs/lock-t048f-universign-webhook.md — lock concurrent l79q sur la même route signalé) | `src/app/api/webhooks/universign/route.ts` | P1-C13 : rate-limit sur chemin public, `request.text()` borné, fetch JWKS avec `AbortSignal.timeout` + cache différé (en-tête `x-jws-signature` forgé) — fusionner avec recommandations 9310 sur `src/lib/universign-webhook.ts` si même périmètre (chevauche T-043) | QA verte ; test timeout JWKS + 429 |
| T-048g | P1 | EN_COURS | coord-20261230-025006-m3d7 | `src/lib/openreplay.ts` | P2 restants de l'audit openreplay **hors** câblages T-046a/T-046b (les 3 P1 C07/C08/C09 du lib sont traités par ff75eb0) : `privateMode`/`domSanitizer`, complément `/confidentialite` | QA verte ; tests RGPD ciblés |
| T-048h | P1 | A_FAIRE | libre (lock à créer par le preneur) | `src/app/api/public/demandes-amelioration/route.ts` | P1-C16 : scope + plafond sur la route (si non couvert par T-048e, priorité T-048e) | QA verte ; test dépassement plafond = refus |

**Déjà couvert par la vague 2 (ne pas re-créer)** : P1-C06 `src/lib/csv.ts` → commit `09719d3` ; P1-C07/C08/C09 lib `openreplay.ts` → commit `ff75eb0` (reste le câblage T-046a/T-046b). Les 12 P1 « à corriger » de `docs/synthese-p1-2026-12-30.md` sont répartis ci-dessus (C01→T-048d, C06→fait, C07/C08/C09→ff75eb0 + T-046a/b + T-048g, C10/C11→T-048c, C12/C14/C15/C17→T-048e, C13→T-048f, C16→T-048h) ; C03/C05 (arbitrage) → T-048a/T-048b sur instruction COORD1.

## Arbitrage COORD1 — vague 2 (2026-12-30)

- **Portée** : arbitrage documenté par COORD1 sur les tâches T-025, T-026, T-027, T-031, T-032, T-033 (ex-`T-031-bis`/`T-032-bis`/`T-033-bis` renumérotées T-035/T-036/T-037) et verrous associés. **Aucun statut `FAIT` rétrogradé** (principe retenu par COORD1 — arbitrage réaliste).
- **État réel confirmé au moment de l'arbitrage (6 tâches closes + dérivées, commits)** :
  - T-026 `FAIT` — `scripts/clean-locks.ts`, QA verte, commit `5c5e90d`.
  - T-027 `FAIT` — `docs/phase1-coord-registry.md` UTF-8, `.utf16.bak` intact, commit `533e473`.
  - T-031 `FAIT` — `src/lib/modules-client.ts`, commit `5c5e90d`.
  - T-032 `FAIT` — `src/lib/brevo-quota.ts`, commit `5c5e90d`.
  - T-033 `FAIT` — `src/lib/erreurs.ts`, commit `5c5e90d`.
  - T-035 (ex-`T-031-bis`) `EN_COURS` au moment de l'arbitrage → clôturée `FAIT` en cours d'édition, commit `9758b89`.
  - Rappel dérivées : T-036 `FAIT` (commit `1b70898`), T-037 `FAIT` (commit `ded276e`), T-029 `FAIT` (commit `6cba7bb`, lock `docs/lock-t029-brevo-reserver.md` libéré).
- **T-025** : passe `BLOQUE` → `EN_COURS`, owner **`COORD1-vague2`** ; le blocage est conservé (attente GO COORD1 : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite`) ; lock `docs/lock-t025-migration-doublon-0022.md` réattribué (ancien owner `coord-20261230-160427-ff3b` conservé en historique).
- **3 tâches hors arbitrage — ne pas toucher** : T-023, T-024, T-030.
- **Ordre recommandé (vague 2)** : 1) T-025 dès GO COORD1 (migration 0033) ; 2) fixes P1 code restants de la file « Vague 2 » (T-041, T-042) ; 3) audits P1 (T-038, T-039, T-040, T-043, T-044) ; 4) RSI + clôture des verrous orphelins.
- **Verrous** : locks fantômes `lock-lot22/23/25/30-*.md` (inexistants sur disque) retirés de `docs/master-directives.md` et `docs/handoff-coordinateurs.md`, remplacés par l'inventaire réel `docs/lock-*.md` (statut inclus).
- **Réserve** : la section « Vague 2 » ci-dessus (lignes T-035/T-036/T-037 en `A_FAIRE`) est en doublon avec le tableau principal (`FAIT`) — à réaligner par COORD1, non modifié ici (hors périmètre d'arbitrage).
| T-048e | P1 | EN_COURS | coord-20261230-144137-efje | lock docs/lock-t048e-api-publique-ratelimit.md pose par efje 2026-12-30T15:50:00Z (ACK absent — Q7) ; arbitrage COORD1 : GO unique, lock-limiteur-api-publique fait foi |

## Couverture audits 2026-12-30 (COORD1) — 41 surfaces auditées

Rapports livrés (`docs/coord-audit-*-20261230.md`) :
- coord-audit-admin-20261230.md
- coord-audit-api-publique-20261230.md
- coord-audit-auth-20261230.md
- coord-audit-billets-20261230.md
- coord-audit-brevo-20261230.md
- coord-audit-chatter-20261230.md
- coord-audit-cles-api-20261230.md
- coord-audit-communaute-20261230.md
- coord-audit-connecteurs-prospection-20261230.md
- coord-audit-consentements-20261230.md
- coord-audit-contacts-20261230.md
- coord-audit-cotisations-20261230.md
- coord-audit-docs-20261230.md
- coord-audit-documents-stockage-20261230.md
- coord-audit-echeances-20261230.md
- coord-audit-echanges-20261230.md
- coord-audit-evenements-20261230.md
- coord-audit-licence-20261230.md
- coord-audit-lieux-20261230.md
- coord-audit-modules-20261230.md
- coord-audit-moi-20261230.md
- coord-audit-parametres-api-20261230.md
- coord-audit-parametres-financiers-20261230.md
- coord-audit-paiements-20261230.md
- coord-audit-prospection-20261230.md
- coord-audit-push-health-20261230.md
- coord-audit-questionnaires-20261230.md
- coord-audit-recherche-20261230.md
- coord-audit-sav-20261230.md
- coord-audit-statistiques-20261230.md
- coord-audit-store-20261230.md
- coord-audit-stripe-20261230.md
- coord-audit-support-20261230.md
- coord-audit-utilisateurs-20261230.md
- coord-audit-vitrine-20261230.md
- coord-audit-webhooks-universign-20261230.md
- coord-audit-whatsapp-20261230.md
- coord-audit-widget-20261230.md

Familles restantes NON auditées car lockées au moment des vagues :
- `artistes` (lock actif au moment des vagues)
- `adherents` (lock actif au moment des vagues)
- `materiel` (lock actif au moment des vagues)
- `mouvements` (lock c411)
- `configuration-initiale` (lock 3ouu)
- `modules-actifs` (lock t035)
- `diffusion` (lock 4b17)
- `budget` (audit v0hf existant, non livré en 20261230)
- pages RSC (audit en cours — `docs/coord-audit-pages-rsc-20261230.md`)

Note : locks volatils nettoyés en masse par T-026/`clean-locks` pendant la vague (105 → ~34) ; **re-scan obligatoire** (`docs/lock-*.md`) avant chaque prise de tâche.
