# Protocole de coordination canonique v1

## Fichiers bus (10, immuables)
1. coord-tasks.md
2. phase1-coord-log.md
3. phase1-coord-registry.md
4. master-directives.md
5. handoff-coordinateurs.md
6. coord-prompts-sous-agents.md
7. coord-bootstrap.md
8. coord-protocol.md (ce fichier)
9. coord-status.md
10. lock-<slug>.md

## Schémas obligatoires
- Log : | Type | ISO8601 UTC | ID | Mission | Statut |
- Registre : ID | Horodatage | Statut | Mission | Rapport | Lock | Dernier Update
- Lock : owner | début | périmètre[] | statut
- ACK : | ACK COORD1 | ISO UTC | ID | Note |

## Règles
- Claim atomique : fs.openSync(path, "wx") (O_EXCL)
- Verrou écriture unique : docs/.coord-lock (TTL 10s)
- Timestamps ISO8601 UTC strict
- Append-only sur log/registry
