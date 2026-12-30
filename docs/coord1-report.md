# Rapport COORD1

Consolidation de fin de vague (git séquentiel : aucun commit par les sous-agents, éditions docs uniquement).

## Vague 1 — 2026-12-30

- **Horodatage ISO** : 2026-12-30T16:17:36+01:00
- **Branche** : `phase-2-conception-design`

### Gates

- RAM libre au lancement : 4 634 144 KB → 5 slots sous-agents (max 10, respecté).
- Modèle : `opencode-go/mimo-v2.6-flash` (obligatoire ; fallback Ollama non requis).

### Livraisons — tâches

| Tâche | Statut | Owner | Preuve |
|---|---|---|---|
| T-023 | FAIT | coord-t023-agent5 | 12 tests jeton-api-publique verts, commit `5c5e90d` |
| T-025 | EN_COURS (BLOQUÉ) | coord-t025-agent7 | doublon renommé 0022→0033, 0 régression check-migrations ; en attente GO : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite` |
| T-026 | FAIT | coord-t026-agent8 | `scripts/clean-locks.ts`, QA verte, dry-run exit 0, commit `5c5e90d` |
| T-027 | FAIT | coord-t027-agent9 | registry UTF-8 validé, `.utf16.bak` intact, commit `533e473` |
| T-030 | FAIT | coord-t030-agent1 | 16 tests registre-cache, commit `5c5e90d` |
| T-033 | FAIT | coord-t033-agent4 | 17 tests erreurs, suite 403→417 verts, commit `5c5e90d` |

### Livraisons — audits (lecture seule, fichiers `docs/coord-audit-*.md`)

| Périmètre | P1 / P2 / P3 / INFO |
|---|---|
| universign | 1 / 2 / 4 / 3 |
| support | 0 / 2 / 10 / 9 |
| prospection | 0 / 4 / 13 / 7 |
| vitrine | 0 / 2 / 2 / 6 |
| recherche (recherche-entreprises) | 0 / 1 / 4 / 8 |

### QA globale

- lint : 0 erreur
- tests : 417 verts
- tsc : 0 erreur
- build : 115 pages

### Arbitrages locks

- T-031 / T-032 → `hdz4`
- T-024 → `k3m9`
- audit webhooks/abonnements → `hdz4` : jamais de révocation, 0 écriture concurrente.

### Questions pour COORD1

1. **T-023** : route de révocation jetons + store partagé multi-instances — GO demandé.
2. **T-023** : rattachement clé→jti (quelle clé de stockage/recherche ?).
3. **T-023** : jetons sans jti (compatibilité rétroactive / migration).
4. **registre-cache** : `http://localhost` accepté en dev sur `registre-cache` ? (garde-fou prod)
5. **universign (P1)** : fix rate-limit + texte borné + timeout JWKS — GO.
6. **support** : fixs clientId non encodé + mapping 403→503 — GO.
7. **RBAC** : `PREFIXES_RBAC` manquant pour prospection et recherche-entreprises — ajout ?
8. **T-025** : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite` — GO.
9. **clean-locks** : garde-fous mtime < 5 min + exécution `--appliquer` reportée + script npm — GO.
10. **registry** : 4 ids en double — arbitrage de déduplication.
11. **build** : warnings Edge Runtime — à trancher (attendu ou à corriger).
12. **artefact** : fichier `0` anormal constaté — à investiguer.
13. **vitrine** : fixs `validation.ts` (`.max`) + upsert atomique — GO.

## Vague 1 bis — ré-qualification T-023 — 2026-12-30T17:29:06+01:00

**Constat croisé — 2 audits indépendants, même conclusion (révocation inopérante en conditions réelles)** :

- `docs/coord-audit-api-publique-20261230.md` — **constat T2 (P1)** : la vérification des `jti` révoqués est câblée (`src/lib/jeton-api-publique.ts:164-167`) mais **rien ne l'alimente** — `revoquerJetonApiPublique` (`jeton-api-publique.ts:72`) = **0 appelant hors tests** (grep : définition + `jeton-api-publique.test.ts` uniquement) ; aucun `jti` persisté (grep `\bjti\b` dans `src/` → uniquement `jeton-api-publique.ts` + son test) ; payload signé **sans `cleId`** (`jeton-api-publique.ts:112-117` : `jti`, `clientId`, `scopes`, `expiresAt` seulement) ; store de révocation = `Map` **mémoire par process** (`jeton-api-publique.ts:41-51`) donc **non partagé** registre central (qui révoque) ↔ conteneurs clients (qui vérifient).
- `docs/coord-audit-cles-api-20261230.md` — **constat T3 « Interaction T-023 » (confirmation indépendante à date)** : `PATCH /api/cles-api/[id]:42-51` ne fait que `UPDATE cles_api SET revoqueeLe` et **n'appelle jamais** `revoquerJetonApiPublique` ; **aucune colonne** `jti`/`cle_id` sur `cles_api` (`src/db/schema.ts:233-244`) ; le `jti` est bien émis (`jeton-api-publique.ts:113`) mais **jamais persisté** ; même débloqué, le PATCH ne ciblerait que `revoqueeLe` → fenêtre de 1 h sur les jetons en circulation.

**Preuves** : `docs/coord-audit-api-publique-20261230.md` (constat **T2**, synthèse « T2 — révocation T-023 inopérante ») ; `docs/coord-audit-cles-api-20261230.md` (constat **T3** « Interaction T-023 vérifiée » + synthèse interactions, qui signale explicitement `coord-tasks.md` lignes 37 et 89 à ré-qualifier).

**Impact** :

- Un jeton volé **survit jusqu'à 1 h à la révocation de sa clé** (fenêtre documentée `schema.ts:230-232`) — exactement la menace que T-023 devait neutraliser.
- Une clé compromise est **non révocable en réel** : le `PATCH` de révocation est lui-même bloqué par la chaîne à double verrou contradictoire (**401 → 503** côté client, constat **T1** de l'audit cles-api) → `revoqueeLe` reste `NULL`, la clé continue d'émettre des jetons pendant tout le délai d'intervention.

**Recommandation COORD1** : ne **PAS** marquer T-023 `FAIT` (ré-qualifiée `EN_COURS` dans `docs/coord-tasks.md:37`, owner `coord-t023-agent5` conservé) ; **ouvrir une tâche corrective dédiée — en attente GO**, design à trancher :

1. persister une **colonne `jti` révoquée** (+ `cle_id`) à l'émission **OU** mettre en place un **webhook de révocation** ;
2. store de révocation **partagé Postgres** (au-delà de T-024) ;
3. `cleId` ajouté au payload signé ;
4. **rattachement clé→jti** (permettre la révocation « toutes les clés d'un client »).

Aucune tâche ajoutée au tableau `docs/coord-tasks.md` (création réservée à COORD1). Note de consolidation `coord-tasks.md:89` (`T-023 → FAIT`) laissée telle quelle — décision de ré-qualification de cette note historique réservée à COORD1.
