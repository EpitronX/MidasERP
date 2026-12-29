# Log connexions coordinateurs (COORD1)

Journal append-only. Le child enregistre sa connexion; COORD1 confirme la prise en compte.

## Format
- `CONNECT | <ISO> | <id> | <rapport> | <mission/tâche> | <statut>`
- `ACK COORD1 | <ISO> | <id> | vu | tâche confirmée: <id tâche ou -> | note>`

## Entrées

| Horodatage | Type | ID coord | Rapport | Tâche | Message |
| 2026-12-29T12:08:00+01:00 | CONNECT | coord-20261229-120800-abcd | docs/phase1-coord-coord-20261229-120800-abcd-report.md | T-008 | Enregistré par COORD1 (heartbeat créé, registre mis à jour, lock posé) |
|---|---|---|---|---|---|
| 2026-12-29T06:30:00+01:00 | CONNECT | coord-01 | docs/phase1-coord-01-report.md | Audits lecture seule P1 auth/sécurité non lockée | Enregistré manuellement (historique) |
| 2026-12-29T06:30:10+01:00 | ACK COORD1 | coord-01 | docs/phase1-coord-01-report.md | T-001/T-002/T-007/T-008 | Connexion vue par COORD1. Mission confirmée. |
| 2026-12-29T06:35:00+01:00 | CONNECT | coord-02 | docs/phase1-coord-02-report.md | Audits lecture seule P1 non locké | Enregistré manuellement (historique) |
| 2026-12-29T06:35:10+01:00 | ACK COORD1 | coord-02 | docs/phase1-coord-02-report.md | A_FAIRE depuis docs/phase1-coord-tasks.md | Connexion vue par COORD1. Mission confirmée. |
| 2026-12-29T05:50:56Z | CONNECT | coord-20261229-055056-k4m2 | docs/phase1-coord-20261229-055056-k4m2-report.md | en attente (prise première tâche A_FAIRE non lockée) | Connexion détectée par COORD1 (heartbeat/rapport/registre présents). |
| 2026-12-29T06:50:00+01:00 | ACK COORD1 | coord-20261229-055056-k4m2 | docs/phase1-coord-20261229-055056-k4m2-report.md | T-003/T-007/T-008 (première A_FAIRE non lockée selon bootstrap) | Connexion vue par COORD1. Mission confirmée: appliquer bootstrap, prendre 1ère tâche A_FAIRE non lockée dans docs/phase1-coord-tasks.md, auditer 1 fichier/module à la fois, reporter preuves. |
| 2026-12-29T06:05:00Z | CONNECT | coord-20261229-060500-a1b2 | docs/phase1-coord-20261229-060500-a1b2-report.md | T-006 (première A_FAIRE non lockée: consolidation constats auth/jeton) | Connexion child auto-bootstrap; RAM OK (6018716). |
| 2026-12-29T06:07:30Z | ACK COORD1 | coord-20261229-060500-a1b2 | docs/phase1-coord-20261229-060500-a1b2-report.md | T-006 | COORD1 confirme clôture: lock libéré, heartbeat/registre mis à jour, consolidation docs seule. Aucune code métier sans GO. |
| 2026-12-29T06:09:30Z | ACK COORD1 | coord-20261229-060500-a1b2 | docs/phase1-coord-20261229-060500-a1b2-report.md | T-007 | COORD1 confirme clôture: lock libéré, heartbeat/registre mis à jour, consolidation auth.ts lecture seule. Aucune code métier sans GO. |
| 2026-12-29T06:11:30Z | ACK COORD1 | coord-20261229-060500-a1b2 | docs/phase1-coord-20261229-060500-a1b2-report.md | T-008 | COORD1 confirme clôture: lock libéré, heartbeat/registre mis à jour, consolidation login route lecture seule. Aucune code métier sans GO. |
| 2026-12-29T05:02:40Z | CONNECT | coord-20261229-060227-d43b | docs/phase1-coord-20261229-060227-d43b-report.md | en attente (prise première tâche A_FAIRE non lockée) | |
| 2026-12-29T12:08:00Z | CONNECT | coord-20261229-120800-b4e1 | docs/phase1-coord-20261229-120800-b4e1-report.md | T-006 | |
| 2026-12-29 06:41:53 | CONNECT | coord-20261229-064153-0Uw3 | docs/phase1-coord-coord-20261229-064153-0Uw3-report.md | en attente | |
| 2026-12-29 06:41:53 | ACK COORD1 | coord-20261229-064153-0Uw3 | docs/phase1-coord-coord-20261229-064153-0Uw3-report.md | tâche confirmée: - | bootstrap COORD1 enregistré; sélection de tâche à suivre |
| 2026-12-29T07:52:22.9326777+01:00 | CONNECT | coord-20261229-153000-q7z2 | docs/phase1-coord-20261229-153000-q7z2-report.md | audit lecture seule P1 src/lib/autorisation.ts (aucune A_FAIRE non lockée) | Auto-bootstrap DHCP-like; RAM 9530320 KB; ACK COORD1 attendu |
ACK COORD1 | 2026-12-29T15:25:00+01:00 | coord-20261229-143000-xyz1 | vu | tâche confirmée: audit P1 lecture seule store/panier/commander | Connexion validée, mission confirmée.
ACK COORD1 | 2026-12-29T15:25:00+01:00 | coord-20261229-120800-abcd | clôture T-008 validée | GO fix auth/login (1 fichier, QA avant commit) | GO émis.
REJET | 2026-12-29T15:25:00+01:00 | coord-2026-12-29-060-22-2371 | ID non conforme + fichiers racine hors docs/ | jamais committer | Fichiers bruit à ignorer.