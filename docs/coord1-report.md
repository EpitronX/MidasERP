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
