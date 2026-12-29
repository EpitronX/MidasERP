# Registre coordinateurs enfants (DHCP-like)

Registre file-based. Source de vérité des IDs/slots attribués. Un enfant s'enregistre ici au bootstrap (voir `docs/phase1-coord-bootstrap.md`).

| ID | Statut | Début (ISO) | Dernière vue (ISO) | Mission | Rapport | Lock |
|---|---|---|---|---|---|---|
| coord-20261229-120800-abcd | terminé | 2026-12-29T12:08:00+01:00 | 2026-12-29T12:08:00+01:00 | T-008 | docs/phase1-coord-coord-20261229-120800-abcd-report.md | - |
| coord-20261229-143000-xyz1 | actif | 2026-12-29T14:30:00+01:00 | 2026-12-29T14:30:00+01:00 | en attente | docs/phase1-coord-20261229-143000-xyz1-report.md | - |
| coord-01 | actif/manuel | 2026-12-29T06:30:00+01:00 | 2026-12-29T06:30:00+01:00 | Audits lecture seule P1 auth/sécurité non lockée | docs/phase1-coord-01-report.md | - |
| coord-02 | attribué/manuel | 2026-12-29T06:35:00+01:00 | 2026-12-29T06:35:00+01:00 | Audits lecture seule P1 non locké (template fourni) | docs/phase1-coord-02-report.md | - |
| coord-20261229-055056-k4m2 | terminé | 2026-12-29T05:50:56Z | 2026-12-29T06:30:00Z | T-003 audit cles-api/route.ts (FAIT), T-006 audit etat-courant.md (FAIT), T-007 audit auth.ts (FAIT) | docs/phase1-coord-20261229-055056-k4m2-report.md | - |
| coord-20261229-060500-a1b2 | libre | 2026-12-29T06:05:00Z | 2026-12-29T06:11:30Z | T-008 clos (evaluation login route) | docs/phase1-coord-20261229-060500-a1b2-report.md | - |
| coord-20261229-060227-d43b | stale | 2026-12-29T05:02:40Z | 2026-12-29T05:02:40Z | en attente (bootstrap) | docs/phase1-coord-20261229-060227-d43b-report.md | - |
| coord-20261229-064153-0Uw3 | termine | 2026-12-29 06:41:53 | 2026-12-29 06:44:48 | T-008 audit login consigné | docs/phase1-coord-coord-20261229-064153-0Uw3-report.md | - |
| coord-20261229-074130-k3m9 | libre | 2026-12-29T07:41:30+01:00 | 2026-12-29T09:40:05.8717659+01:00 | audit P1 activer terminé (P1 confirmé, GO fix requis COORD1) | docs/phase1-coord-20261229-074130-k3m9-report.md | - |
| coord-20261229-153000-q7z2 | actif | 2026-12-29T07:52:22.9326777+01:00 | 2026-12-29T13:09:17.1812816+01:00 | 2 audits lecture seule P1 FAIT (autorisation.ts, SAV/proxy) — P1 SAV à arbitrer | docs/phase1-coord-20261229-153000-q7z2-report.md | libéré |
| coord-20261229-081920-k7q2 | libre | 2026-12-29T08:21:52+01:00 | 2026-12-29T12:24:56+01:00 | slot clos — 4 audits P1 lecture seule consignés (2 risques infirmés, 2 P1 store) | docs/phase1-coord-coord-20261229-081920-k7q2-report.md | - |

Notes:
- Les IDs `coord-01/02` sont historiques/manuels; les nouveaux doivent utiliser `coord-<YYYYMMDD-HHMMSS>-<rand4>`.
- Statuts: actif, en_cours, termine, stale, abandonne.
- Un ID = une session/slot. Pas d'identité humaine figée.
