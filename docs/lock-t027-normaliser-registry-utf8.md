# Lock — T-027 (Normaliser registry UTF-8)

- Owner: coord-t027-agent9
- Statut: libéré (nettoyé automatiquement, lock orphelin — owner coord-t027-agent9 sans heartbeat actif < 15 min — 2026-12-30T15:06:42.388Z)
- Date: 2026-12-30T15:54:42+01:00 (ISO, horodatage de réclamation du lock)
- Périmètre: `docs/phase1-coord-registry.md` (+ `docs/phase1-coord-registry.md.utf16.bak` de secours, déjà staged — ne pas supprimer)
- Action: Convertir UTF-16 LE+BOM+nulls → UTF-8 stable, sans BOM, en préservant 100 % du contenu lisible
- Assignation: COORD1 (locké) → assigné à coord-t027-agent9 ; garde-fous : aucun push main, aucun force push, aucune suppression de données (conversion/additif uniquement), QA avant commit, commentaires en français, aucun commit (COORD1 commit)
- Statut: libéré (clôturé par COORD1 — 2026-12-30T16:17:36+01:00)
