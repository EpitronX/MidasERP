# Rapport de statut coordination — 2026-12-31T19:11:22Z

## Configuration
- Projet : MidasERP
- Modèle coordinateur : nvidia/nvidia/nemotron-3-ultra-550b-a55b
- Max agents parallèles : 10
- RSI activé : oui
- Circuit breaker : oui
- Saga : oui

## Métriques temps réel (scan disque)

### Locks
- Total : 0
- Actifs : 0
- Orphelins : 0
- Par statut : {
  "actif": 0,
  "termine": 0,
  "libere": 0,
  "orphelin": 0
}

### Tâches (coord-tasks.md)
- Total : 38
- A_FAIRE : 0
- EN_COURS : 2
- BLOQUE : 0
- FAIT : 34
- ANNULE : 1

### Heartbeats
- Total : 49
- Actifs : 45
- Libres : 4
- Terminés : 0
- Stale (>15min) : 12

<!-- polling:debut -->
## Dérives détectées (polling)

| Type | Cible | Détail |
|---|---|---|
| `heartbeats-stale` | coord-20261229-192825-3f21, coord-20261229-194423-K7mQ, coord-20261229-233800-h5v2, coord-20261230-001134-q4t9, coord-20261230-013042-0zyw, coord-20261230-153132-hdz4, coord-20261230-160415-eaa3, coord-20261230-161304-23VR, coord-20261230-201521-4950, coord-vague1-cloture, phase1-heartbeat-20261230-140512-a1b2, coord-20261230-002801-v8pj, coord-20261230-003650-6135, coord-20261230-004111-3ouu, coord-20261230-004816-k7f2, coord-20261230-004853-y9ra, coord-20261230-005219-77u4, coord-20261230-010210-cvc4, coord-20261230-010218-f7e6, coord-20261230-010236-bng9, coord-20261230-011719-310d, coord-20261230-012939-z4a4, coord-20261230-013042-0zyw, coord-20261230-013608-gqef, coord-20261230-013902-nluo, coord-20261230-013937-LxHq, coord-20261230-014315-Wdr6, coord-20261230-014651-r3x9, coord-20261230-014840-s52k, coord-20261230-014900-w4n7, coord-20261230-014917-e9ad, coord-20261230-014927-l79q, coord-20261230-014953-22s8, coord-20261230-014953-g2xx, coord-20261230-015111-2qh2, coord-20261230-015200-h4d9, coord-20261230-015321-2983, coord-20261230-015455-v0hf, coord-20261230-015524-dkfe, coord-20261230-020354-r9en, coord-20261230-024925-m3r9, coord-20261230-025006-m3d7, coord-20261230-025258-k9t4, coord-20261230-125747-k3m9, coord-20261230-130003-4035, coord-20261230-133014-az2a, coord-20261230-135708-9swh, coord-20261230-140008-m7wq, coord-20261230-144137-efje | 49/49 heartbeat(s) sans MAJ depuis 120 s |
| `encodage` | phase1-coord-registry.md | caractère U+FFFD (substitution) présent |

<!-- polling:fin -->
