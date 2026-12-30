# Lock — T-052 plafond d'écriture API publique

- id: coord-20261230-160431-c411
- owner: coord-20261230-160431-c411
- tâche: T-052 (P2, A_FAIRE → EN_COURS par la présente)
- fichier cible exact: `src/lib/limiteur-api-publique.ts`
- périmètre: seuil d'écriture `DEFAUT_ECRITURE` (30/min) sur les 3 POST `src/app/api/public/*` (billets, evenements, demandes-amelioration) + cumul quotas v0/v1 (`public:v1:*`) — conformément à la ligne de tâche T-052 de `docs/coord-tasks.md`
- horodatage: 2026-12-30T21:04:34Z
- statut : libéré — libéré le 2026-12-30T23:40:00+01:00 — T-052 FAIT (commit fae08ea) — voir rapport c411
- horodatage corrigé par COORD1 — 2026-12-30T23:05:00+01:00 → 2026-12-30T21:04:34Z (cause racine : heure locale suffixée Z) · renouvelé, tâche EN_COURS
- branche: phase-2-conception-design
- QA: lint + test + tsc + build avant commit
- mode: audit lecture seule d'abord (aucun code sans GO COORD1)
- contrôle préalable (2026-12-30T23:05:00+01:00): aucun lock actif ne couvre ce périmètre — `docs/lock-t048e-limiteur-api-publique.md` statut `libéré (nettoyage RSI vague 3)`, `docs/lock-t048e-api-publique-ratelimit.md` statut `libéré`, `docs/lock-t048e-p21-post-ecriture.md` statut `libéré (finalisé)` ; seuls locks `locké` au re-scan : lock-t048g-openreplay-r3x9 (openreplay.ts), lock-t024 (src/lib/limiteur.ts — hors périmètre), lock-t025 (drizzle), lock-audit-4b17-page-materiel-id, lock-audit-4035-stripe-lib, lock-audit-hdz4-push
