# Statut coordination — 2026-12-31T05:43:20.059Z

| Métrique              | Valeur                   |
| --------------------- | ------------------------ |
| RAM libre             | 5704 MB                  |
| Slots cible (RAM)     | 10                       |
| Slots actifs          | 0 / 10                   |
| Locks actifs          | 48                       |
| Locks orphelins       | 123                      |
| Tâches A_FAIRE libres | 20                       |
| ACK manquants         | 12                       |
| QA en cours           | NON                      |
| Dernière MAJ          | 2026-12-31T05:43:20.059Z |

> Généré automatiquement par `scripts/coord-status.ts`

<!-- polling:debut -->

## Dérives détectées (polling)

| Type               | Cible                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Détail                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `heartbeats-stale` | coord-20261229-192825-3f21, coord-20261229-194423-K7mQ, coord-20261229-233800-h5v2, coord-20261230-001134-q4t9, coord-20261230-013042-0zyw, coord-20261230-153132-hdz4, coord-20261230-160415-eaa3, coord-20261230-161304-23VR, coord-20261230-201521-4950, coord-vague1-cloture, phase1-heartbeat-20261230-140512-a1b2, coord-20261230-002801-v8pj, coord-20261230-003650-6135, coord-20261230-004111-3ouu, coord-20261230-004816-k7f2, coord-20261230-004853-y9ra, coord-20261230-005219-77u4, coord-20261230-010210-cvc4, coord-20261230-010218-f7e6, coord-20261230-010236-bng9, coord-20261230-011719-310d, coord-20261230-012939-z4a4, coord-20261230-013042-0zyw, coord-20261230-013608-gqef, coord-20261230-013902-nluo, coord-20261230-013937-LxHq, coord-20261230-014315-Wdr6, coord-20261230-014651-r3x9, coord-20261230-014840-s52k, coord-20261230-014900-w4n7, coord-20261230-014917-e9ad, coord-20261230-014927-l79q, coord-20261230-014953-22s8, coord-20261230-014953-g2xx, coord-20261230-015111-2qh2, coord-20261230-015200-h4d9, coord-20261230-015321-2983, coord-20261230-015455-v0hf, coord-20261230-015524-dkfe, coord-20261230-020354-r9en, coord-20261230-024925-m3r9, coord-20261230-025006-m3d7, coord-20261230-025258-k9t4, coord-20261230-125747-k3m9, coord-20261230-130003-4035, coord-20261230-133014-az2a, coord-20261230-135708-9swh, coord-20261230-140008-m7wq, coord-20261230-144137-efje | 49/49 heartbeat(s) sans MAJ depuis 120 s |
| `encodage`         | phase1-coord-registry.md                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | caractère U+FFFD (substitution) présent  |

<!-- polling:fin -->

## RSI - VÉRIFICATION FINALE AVANT PUSH (2026-12-30T20:52:00Z, UTC strict)

> Miroir RSI exigé par coord-protocol.md §7 / §9.6. Section régénérée après écrasement par scripts/coord-status.ts (incident consigné ; préservation codée dans le script - cf. preserverSections()).

### 1. MESURER - 10 points de contrôle

| #   | Contrôle                             | Résultat | Preuve                                                                                                                   |
| --- | ------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | docs/coord-tasks.md propre           | VERT     | 0 NUL byte (998 → 0), 0 marqueur de conflit, doublons T-051/052/053 fusionnés, statuts T-049/T-050/T-051 réalignés FAIT  |
| 2   | docs/phase1-coord-log.md propre      | VERT     | 0 NUL byte (916 → 0), 0 marqueur de conflit                                                                              |
| 3   | docs/phase1-coord-registry.md propre | VERT     | 0 NUL byte, 0 marqueur de conflit                                                                                        |
| 4   | docs/coord-status.md                 | VERT     | métriques régénérées + section RSI rétablie et désormais préservée                                                       |
| 5   | docs/conflits.md propre              | VERT     | 0 NUL byte, 0 marqueur de conflit                                                                                        |
| 6   | Locks r3x9 / e9ad / m3d7 / r9en      | VERT     | tous libéré (finalisé) ; lock-layout-conflit-r3x9.md libéré (21:05 locale)                                               |
| 7   | Lock T-045                           | VERT     | libéré (T-045 commit 0237878 validé)                                                                                     |
| 8   | Lock T-046b (r3x9)                   | VERT     | libéré (finalisé) ; délai 2h NON dépassé (posé 20:25Z → livré 20:39Z = 14 min), tâche FAIT commit 4f7eb8c                |
| 9   | git status                           | AMBER    | ~198 entrées (157 docs, 20 src, 12 scripts, 3 drizzle) - WIP multiprocessus                                              |
| 10  | QA globale 4/4                       | VERT     | `npm run qa` : lint 0 / tsc 0 / test 0 (78 fichiers, 625 tests) / build 0 = 4/4 (1 avertissement non bloquant check:env) |

### 2. ANALYSE - Irritants résiduels

| #   | Irritant                                                                                | Gravité           | Décision                                                                                                   |
| --- | --------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | drizzle/0032_*.sql untracked + "0033" supprimé + _journal.json modifié                  | **BLOQUANT push** | doit partir dans le même commit sinon `npm run check:migrations` échoue sur HEAD                           |
| 2   | T-048d BLOQUE : paiement/route.ts:64 bascule encore à payee sans preuve Stripe (P1-C01) | P1 ouvert         | hors périmètre du push, escalade parent                                                                    |
| 3   | T-048b A_FAIRE (secret Brevo), T-048g A_FAIRE (openreplay), T-052/053/054 A_FAIRE       | P1/P2 ouverts     | suite de vague, suivis dans coord-tasks.md                                                                 |
| 4   | 8+ commits locaux non poussés + WIP src/ non committé (734 insertions)                  | Moyen             | push atomique à pathspec explicite (docs, drizzle, `0`, package.json, scripts) - règle anti course d'index |
| 5   | Doublons annotés T-035/T-036/T-037                                                      | Faible            | conservés (note de réalignement RSI vague 3 présente)                                                      |
| 6   | 57 heartbeats stale, 12 locks orphelins restants                                        | Faible            | clean-locks + polling en continu                                                                           |

### 3. PROCHAINES ACTIONS

1. Commit atomique git commit -- docs drizzle 0 package.json scripts puis git push.
2. Escalade T-048d (P1 fail-open payee) au parent.
3. Surveiller la préservation des sections RSI lors des régénérations.

### 4. VALIDATION

**QA 4/4 VERT, bus documents propre, locks résolus = LIVRABLE pour push.**
