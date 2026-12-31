# Lock audit — src/app/api/materiel/route.ts

- owner : coord-20261230-004111-3ouu (sous-agent repli bootstrap)
- tache/slug : repli bootstrap — audit P1 lecture seule (cible 1 de la liste)
- fichier cible : `src/app/api/materiel/route.ts` (périmètre fichier seul ; contexte lecture seule)
- statut : libéré — 2026-12-30T19:00:00+01:00 — audit P1 livré (**0 P1 / 2 P2 / 5 P3**, section « Audit 29 » du rapport `docs/coord-20261230-004111-3ouu-report.md`, ligne `AUDIT` ajoutée dans `docs/coord-log.md`) ; aucune modification de code
  - _note_ : ce fichier avait été créé `locké` avant l'audit puis a disparu du disque pendant la phase de libération (purge concurrente constatée à la relecture, comme pour `lock-audit-3ouu-adherents-route.md`) ; il est recréé ici avec `statut : libéré` pour conserver la trace.

## Choix de cible (re-scan `docs/lock-*.md` statut ≠ libéré)

- Re-scan `docs/lock-*.md` (glob + grep `statut`) effectué avant création (13 fichiers présents), **re-vérifié juste avant l'écriture du rapport** (19 fichiers).
- Locks ≠ libéré repérés : `lock-audit-c411-{seed-demo,schema-webhooks,barre-navigation}`,
  `lock-t048b-brevo-secret` (brevo/reserver-envoi), `lock-t048c-panier-commander-r3x9`
  (store/panier/commander), `lock-t048f-*` (webhooks/universign ×2),
  `lock-t048g-m3d7-openreplay` (`src/lib/openreplay.ts`), `lock-audit-hdz4-dons`
  (`src/app/api/dons/route.ts`), `lock-t007-correction-auth`, `lock-t042-diffusion`,
  `lock-t047-compose-413`, `lock-audit-23vr-init-diffusion` ; `lock-t048e-api-publique-ratelimit`
  = `annulé` (ignoré). Les locks `3ouu-*` (questionnaires, parametres-financiers, cotisations,
  adherents) sont **libérés** (mes audits 26-28).
- Grep `materiel|mouvements|budget|financements` dans `docs/lock-*.md` → 0 périmètre actif sur
  les 4 cibles de la liste → **cible 1, `src/app/api/materiel/route.ts`, retenue** (fichier existe,
  non locké, hors zones interdites contacts/**, documents/[id]/**, prospection/, support/,
  vitrine-informations/).

## Règles

- Lecture seule : oui — aucune modification du fichier cible, aucun git, aucun npm ;
  écriture uniquement dans `docs/` (lock, rapport coord, coord-log).
- Aucune question utilisateur.
