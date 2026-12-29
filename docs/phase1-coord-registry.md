# Registre coordinateurs enfants (DHCP-like)

Registre file-based. Source de vérité des IDs/slots attribués. Un enfant s'enregistre ici au bootstrap (voir `docs/phase1-coord-bootstrap.md`).

| ID | Statut | Début (ISO) | Dernière vue (ISO) | Mission | Rapport | Lock |
|---|---|---|---|---|---|---|
| coord-01 | actif/manuel | 2026-12-29T06:30:00+01:00 | 2026-12-29T06:30:00+01:00 | Audits lecture seule P1 auth/sécurité non lockée | docs/phase1-coord-01-report.md | - |
| coord-02 | attribué/manuel | 2026-12-29T06:35:00+01:00 | 2026-12-29T06:35:00+01:00 | Audits lecture seule P1 non locké (template fourni) | docs/phase1-coord-02-report.md | - |
| coord-20261229-055056-k4m2 | actif | 2026-12-29T05:50:56Z | 2026-12-29T06:50:00+01:00 | Prendre 1ère tâche A_FAIRE non lockée (bootstrap) + audits P1 | docs/phase1-coord-20261229-055056-k4m2-report.md | - |

Notes:
- Les IDs `coord-01/02` sont historiques/manuels; les nouveaux doivent utiliser `coord-<YYYYMMDD-HHMMSS>-<rand4>`.
- Statuts: actif, en_cours, termine, stale, abandonne.
- Un ID = une session/slot. Pas d'identité humaine figée.
