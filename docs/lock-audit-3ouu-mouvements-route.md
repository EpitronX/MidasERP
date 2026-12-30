# Lock — audit P1 `src/app/api/mouvements/route.ts`

- id : 3ouu
- owner : coord-20261230-004111-3ouu (sous-agent audit)
- créé : 2026-12-30T19:30:00+01:00
- périmètre : **fichier seul** `src/app/api/mouvements/route.ts` (lecture seule, aucune modification de code)
- statut : libéré — 2026-12-30T19:15:25+01:00 — audit P1 livré (**0 P1 / 3 P2 / 5 P3**, section « Audit 30 » du rapport `docs/coord-20261230-004111-3ouu-report.md`, ligne `AUDIT` ajoutée dans `docs/coord-log.md`) ; aucune modification de code
  - _note_ : le rapport a été réécrit concurremment à 19:07:58 (audits 9-29 de ma série absents de la version courante) — signalé dans la section Audit 30, aucune restauration effectuée (hors périmètre)

## Choix de cible (re-scan `docs/lock-*.md` statut ≠ libéré)

- Re-scan `docs/lock-*.md` (glob + grep `statut`) effectué avant création (16 fichiers présents).
- Locks ≠ libéré repérés : `lock-audit-hdz4-dons`, `lock-t047-compose-413`, `lock-t026-clean-locks-exemption`,
  `lock-t042-diffusion`, `lock-t048f-universign-webhook`, `lock-t048c-panier-commander-r3x9`,
  `lock-t048f-webhooks-universign-route` — aucun ne couvre les cibles de la liste.
- Grep `mouvements|budget|financements|export-fec` dans `docs/lock-*.md` → 0 périmètre actif sur ces fichiers.
- **Cible 1, `src/app/api/mouvements/route.ts`, retenue** (non lockée).
