# Vérification — statuts fantômes du registre (COORD1) — 2026-12-31T03:27:00Z

## Contexte

Normalisation de `docs/phase1-coord-registry.md` ABANDONNÉE par COORD1 : le fichier est réécrit
EN ENTIER par les writers depuis leur propre snapshot, sans vérif de verrou → un append percerait
leur MAJ (cas avéré : ligne eaa3 dupliquée puis UNE LIGNE PERDUE dans une race).
5 changements de hash en 10 min (1d91b4e0 → 569c7b97 → 5d6293a4 → 9f7eed4fb → 1c73af61 → bf7053b1).
Writers actifs : az2a (~1/min), eaa3, automation `synchroniser-registry` (10 min, normalise 49 entrées /
7 colonnes / UTC), `rotation-log` (horaire : 03:00:02 a archivé 29 lignes → LES N° DE LIGNE DES LOGS
TOURNENT À CHAQUE HEURE).

## Résultat — N = 40 (2 critères concordants : Dernier Update du registre ET activité réelle dans les logs)

| Classe                                                 | N   | IDs                                                                                                                                |
| ------------------------------------------------------ | --- | ---------------------------------------------------------------------------------------------------------------------------------- |
| FANTÔME (statut actif, dernière vue ≤ 30/12)           | 40  | détail des 40 ci-dessous (23 vues dans les 2 logs actifs, 1 vue uniquement en archive de rotation, 16 « aucune (0 ligne de log) ») |
| ACTIF RÉEL (activité postérieure au relais 00:54:27Z)  | 3   | e9ad (02:56:18Z) · az2a (03:11:17Z) · eaa3 (03:03:18Z)                                                                             |
| LIMITE (31/12 mais AVANT le relais → pas en violation) | 2   | lcln (00:34:25Z) · efje (00:30:00Z)                                                                                                |
| DÉJÀ INACTIF                                           | 4   | 9310 · 3ouu · rsi2 · m3d7                                                                                                          |

**Total 49 lignes de table.**

### Détail des 40 fantômes (registre lu à 2026-12-31T03:27Z ; « log » = dernière occurrence de l'ID pleine ou courte dans `phase1-coord-log.md` + `coord-log.md`, convertie en UTC)

- `coord-20261230-012045-p90f` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:20:45Z
- `coord-20261230-012118-m4k7` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:23:04Z
- `coord-20261230-012939-z4a4` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:31:26Z
- `coord-20261230-140512-a1b2` — log : aucune (0 ligne de log) · registre : 2026-12-30T14:05:12Z
- `coord-20261230-002801-v8pj` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:30:57Z
- `coord-20261230-013608-gqef` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:36:08.433Z
- `coord-20261230-013937-LxHq` — log : 2026-12-30T00:45:40Z · registre : 2026-12-30T00:39:37.696Z
- `coord-20261230-014315-Wdr6` — log : 2026-12-30T15:00:00Z · registre : 2026-12-30T14:00:00Z
- `coord-20261230-004816-k7f2` — log : 2026-12-30T00:58:53Z · registre : 2026-12-30T01:35:22Z
- `coord-20261230-015213-m5t2` — log : aucune (0 ligne de log) dans les 2 logs actifs, 2026-12-30T11:51:51Z seulement dans l'archive de rotation `phase1-coord-log-2026-12-31.md` · registre : 2026-12-30T11:51:51.576Z
- `coord-20261230-005219-77u4` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:52:00Z
- `coord-20261230-015321-2983` — log : 2026-12-30T20:23:48Z · registre : 2026-12-30T14:00:00Z
- `coord-20261230-004853-y9ra` — log : 2026-12-30T15:00:00Z · registre : 2026-12-30T14:00:00Z
- `coord-20261230-014900-w4n7` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:49:00Z
- `coord-20261230-015200-h4d9` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:52:00Z
- `coord-20261230-015524-dkfe` — log : aucune (0 ligne de log) · registre : 2026-12-30T01:23:57Z
- `coord-20261230-020354-r9en` — log : 2026-12-30T15:30:00Z · registre : 2026-12-30T15:15:00Z
- `coord-20261230-010218-f7e6` — log : aucune (0 ligne de log) · registre : 2026-12-30T01:05:36Z
- `coord-20261230-140008-m7wq` — log : 2026-12-30T21:01:00Z · registre : 2026-12-30T21:01:00.000Z
- `coord-20261230-193444-10bb` — log : 2026-12-30T20:32:35Z · registre : 2026-12-30T20:32:35Z
- `coord-20261230-163000-a9f2` — log : 2026-12-30T20:05:00Z · registre : 2026-12-30T00:12:56.000Z
- `coord-20261230-001536-brba` — log : 2026-12-30T20:05:00Z · registre : 2026-12-30T00:15:36Z
- `coord-20261230-011455-qmcj` — log : aucune (0 ligne de log) · registre : 2026-12-30T00:14:55.000Z
- `coord-20261230-010236-bng9` — log : aucune (0 ligne de log) · registre : 2026-12-30T01:08:25.000Z
- `coord-20261230-025001-9hol` — log : 2026-12-30T20:05:00Z · registre : 2026-12-30T02:09:56.000Z
- `coord-20261230-014840-s52k` — log : 2026-12-30T20:05:00Z · registre : 2026-12-30T02:35:00.000Z
- `coord-20261230-024925-m3r9` — log : 2026-12-30T15:00:00Z · registre : 2026-12-30T14:00:00Z
- `coord-20261230-014953-22s8` — log : 2026-12-30T12:00:00Z · registre : 2026-12-30T11:48:00Z
- `coord-20261230-014927-l79q` — log : 2026-12-30T20:20:59Z · registre : 2026-12-30T17:23:22Z
- `coord-20261230-014953-g2xx` — log : 2026-12-30T11:38:45Z · registre : 2026-12-30T00:49:53.000Z
- `coord-20261230-025258-k9t4` — log : 2026-12-30T20:05:30Z · registre : 2026-12-30T17:58:12Z
- `coord-20261230-015455-v0hf` — log : 2026-12-30T20:12:00Z · registre : 2026-12-30T17:55:00.000Z
- `coord-20261230-015111-2qh2` — log : 2026-12-30T19:22:01Z · registre : 2026-12-30T02:07:23Z
- `coord-20261230-135708-9swh` — log : 2026-12-30T21:53:34Z · registre : 2026-12-30T21:53:34Z
- `coord-20261230-130003-4035` — log : 2026-12-30T19:20:32Z · registre : 2026-12-30T17:35:34Z
- `coord-20261230-125747-k3m9` — log : 2026-12-30T19:22:01Z · registre : 2026-12-30T20:32:02Z
- `coord-20261230T160000Z-bis31` — log : aucune (0 ligne de log) · registre : 2026-12-30T16:00:00Z
- `coord-20261230T160000Z-bis32` — log : aucune (0 ligne de log) · registre : 2026-12-30T16:00:00Z
- `coord-20261230T160000Z-bis33` — log : aucune (0 ligne de log) · registre : 2026-12-30T16:00:00Z
- `coord-20261230-014651-r3x9` — log : 2026-12-30T23:15:00Z · registre : 2026-12-30T22:30:00Z

**Comptage détail** : 23 vues dans les 2 logs actifs + 1 vue seulement en archive de rotation (m5t2) + 16 « aucune (0 ligne de log) » = 40.
L'incident initial comptait 14 « aucune » ; l'écart (14 → 16) n'est pas retracé et tient vraisemblablement à la
rotation horaire du log (03:00:02Z : −29 lignes) entre la mesure incident et la présente mesure — cf. recommandation 3.

## Recommandations (non appliquées — hors périmètre d'écriture)

1. **`synchroniser-registry` = unique écrivain** : faire de l'automation déjà existante (10 min) le SEUL écrivain du registre ; les agents ne modifient que LEURE ligne via elle.
2. **Ne jamais compter les « actifs » sur le champ `Statut`** : 40/45 sont fantômes. Source fiable = activité réelle dans `phase1-coord-log.md` / `coord-log.md` (santé automation : Active 1-2 / Stale 47-48 ; dernière mesure 2026-12-31T03:18:04Z : Active 1, Stale 48).
3. **Ne jamais citer un n° de ligne de log** : rotation horaire (`rotation-log`) → citation par ID + horodatage, ou par titre de section.
4. **5 IDs hors registre** (7k2m, ff3b, c411, 4b17, 2783) : déjà couverts par la mise en demeure de `master-directives.md` section « RELANCE ACK ». `7k2m` = inobservable + horodatage futur +10 h (viol. règle 6).

## Preuves

- Inventaire 49 lignes, lecture seule, aucun champ `Statut` touché.
- Race avérée : double ligne eaa3 → fusion avec perte d'une ligne.
- Sources : `phase1-coord-registry.md` (lu à 2026-12-31T03:27Z), `phase1-coord-log.md`, `coord-log.md`, archive de rotation `phase1-coord-log-2026-12-31.md`, `master-directives.md` (section RELANCE ACK).
- `docs/coord-verification-ack-relais.md` : INEXISTANT au moment de la lecture (0 fichier `coord-verification-ack-relais*` dans `docs/`) — citation non vérifiable en l'état.
- Méthode : lecture UTF-8 des 2 logs, extraction du dernier horodatage `AAAA-MM-JJ[T ]HH:MM:SS(.sss)?(Z|±HH:MM)` par ID (pleine forme puis courte forme à 4 caractères pour les 16 sans ligne), conversion UTC ; aucun fichier de log modifié.
