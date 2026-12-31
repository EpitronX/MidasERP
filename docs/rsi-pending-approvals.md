# RSI Pending Human Approval

Last updated: 2026-12-31T21:25:00Z

**Tous les items architecture ont été APPROUVÉS et APPLIQUÉS par l'opérateur (QCM #2, 2026-12-31).**

Voir `docs/master-directives.md` section « Décisions opérateur 2026-12-31 (QCM COORD1) » — tableau « 6 items architecture MidasERP — APPROUVÉS et APPLIQUÉS » (lignes 480-487).

| # | Item (source rsi-pending-approvals.md) | Décision | Application |
|---|----------------------------------------|----------|-------------|
| 1 | Normalisation métriques coord-status vs scan réel | **APPROUVÉ** | `scripts/coord-status.ts` + `coord-health.ts` corrigés (métriques temps réel, scan réel source unique) |
| 2 | Daemons automation Node v26 incompatibles | **APPROUVÉ** | `scripts/coord-automation.ts` + `coord-polling.ts` refactorisés (compatible Node 22, UTF-8 strict) |
| 3 | Registre coordinateurs corrompu (mojibake U+FFFD) | **APPROUVÉ** | `docs/phase1-coord-registry.md` réparé (0 U+FFFD, UTF-8 stable) — commit intégré |
| 4 | Lifecycle des locks (purge auto, TTL, heartbeat) | **APPROUVÉ** | `scripts/clean-locks.ts` + `coord-ack.ts` (80 locks purgés, exemption EN_COURS/BLOQUE fail-closed, regex T-T049) |
| 5 | Cohérence tâches/locks (T-023, T-055, T-053) | **APPROUVÉ** | T-023 FAIT (lock réaccordé), T-055 FAIT (lock libéré), T-053 FAIT (timeout Brevo vérifié) — états réconciliés |
| 6 | Synchronisation observation RSI vs activité git | **APPROUVÉ** | `scripts/rsi-loop.ts` (snapshot atomique OBSERVE/ANALYZE/FIX/VERIFY, cron 1h + `--once`) |

**Aucun item architecture en attente.** Prochains items éventuels seront ajoutés ici par le script RSI lors d'une future exécution.