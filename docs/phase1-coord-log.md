# Log connexions coordinateurs (COORD1)

Journal append-only. Le child enregistre sa connexion; COORD1 confirme la prise en compte.

## Format
- `CONNECT | <ISO> | <id> | <rapport> | <mission/tâche> | <statut>`
- `ACK COORD1 | <ISO> | <id> | vu | tâche confirmée: <id tâche ou -> | note>`

## Entrées

| Horodatage | Type | ID coord | Rapport | Tâche | Message |
|---|---|---|---|---|---|
| 2026-12-29T06:30:00+01:00 | CONNECT | coord-01 | docs/phase1-coord-01-report.md | Audits lecture seule P1 auth/sécurité non lockée | Enregistré manuellement (historique) |
| 2026-12-29T06:30:10+01:00 | ACK COORD1 | coord-01 | docs/phase1-coord-01-report.md | T-001/T-002/T-007/T-008 | Connexion vue par COORD1. Mission confirmée. |
| 2026-12-29T06:35:00+01:00 | CONNECT | coord-02 | docs/phase1-coord-02-report.md | Audits lecture seule P1 non locké | Enregistré manuellement (historique) |
| 2026-12-29T06:35:10+01:00 | ACK COORD1 | coord-02 | docs/phase1-coord-02-report.md | A_FAIRE depuis docs/phase1-coord-tasks.md | Connexion vue par COORD1. Mission confirmée. |
| 2026-12-29T05:50:56Z | CONNECT | coord-20261229-055056-k4m2 | docs/phase1-coord-20261229-055056-k4m2-report.md | en attente (prise première tâche A_FAIRE non lockée) | Connexion détectée par COORD1 (heartbeat/rapport/registre présents). |
| 2026-12-29T06:50:00+01:00 | ACK COORD1 | coord-20261229-055056-k4m2 | docs/phase1-coord-20261229-055056-k4m2-report.md | T-003/T-007/T-008 (première A_FAIRE non lockée selon bootstrap) | Connexion vue par COORD1. Mission confirmée: appliquer bootstrap, prendre 1ère tâche A_FAIRE non lockée dans docs/phase1-coord-tasks.md, auditer 1 fichier/module à la fois, reporter preuves. |
