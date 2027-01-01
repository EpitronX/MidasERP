# 06 — Estimation Projet

## 1. Sources

- Three-point PERT : (O + 4M + P)/6 — netcomlearning, webwork, atlassian, halo-lab
- Analogique : historique → « good estimation starts with good records ; every finished project becomes tomorrow's benchmark » (halo-lab)
- T-shirt sizing (S/M/L) pour travail faiblement défini ; story points pour backlog-ready
- Three-point pour ROLL-UP projet seulement — « three-point sur chaque tâche = effort sans précision » (keyholesoftware)
- Heures vs effort : découpler quand possible ; heures = unités stakables ; Fibonacci = précision dégrade avec taille (plane.so)
- Rétrospective : comparer prévu vs réel → données historiques (netcomlearning) — dimension temporelle R21

## 2. Findings clés

- **Three-point PERT** : (Optimistic + 4×Most Likely + Pessimistic) / 6. Pour tâches incertaines/à risque. Donne une estimation pondérée plus robuste qu'une estimation unique.
- **Estimation analogique** : basée sur l'historique réel. « Good estimation starts with good records ; every finished project becomes tomorrow's benchmark » (halo-lab). Nécessite une base de données de tâches terminées avec durées réelles.
- **T-shirt sizing (S/M/L)** : pour travail faiblement défini, early discovery. Grosses buckets, faible précision, communication rapide.
- **Story points** : pour backlog-ready (critères d'acceptation clairs). Fibonacci (1,2,3,5,8,13,21...) — vélocité d'équipe, pas heures.
- **Three-point sur roll-up projet SEULEMENT** : « three-point sur chaque tâche = effort sans précision » (keyholesoftware). Documenter la méthode utilisée par unité (tâche vs projet).
- **Heures vs effort** : découpler quand possible. Heures marchent pour unités stakables (ex. « 2h pour écrire ce test »). Fibonacci = la précision dégrade avec la taille (plane.so).
- **Rétrospective systématique** : comparer prévu vs réel après chaque livraison → enrichir la base historique. C'est exactement la « dimension temporelle » demandée par l'opérateur (R21 : S/M/L + heures prévues/réelles + ETA cumulées).

## 3. Application à MidasERP

### Contexte coordination COORD1 (AGENTS.md R21)
- **Règle R21 gravée** : « coord-tasks recevra S/M/L + heures prévues/réelles + ETA cumulées (règle gravée dans coord-protocol ; migration coord-tasks par vague dédiée ultérieure) »
- **Historique disponible** :
  - `docs/rsi-history.md` : 36 entrées RSI (2026-12-31 → 2027-01-01) avec timestamps, durées phases
  - `docs/phase1-coord-log*.md` : logs quotidiens coordination avec horodatages
  - `docs/phase1-coord-registry.md` : registre coordinateurs avec tâches/locks
  - `docs/rsi-coord1-20261230-1826.md` — rapport COORD1 avec durées mesurées par vagues/agents
  - `docs/synthese-p1-2026-12-30*.md` — synthèses audits avec métriques
  - `git log --oneline --since="2026-12-01"` — 17 commits poussés (b39ac7e..84a14f8), dates précises

### État actuel estimation
| Niveau | Méthode utilisée | Données disponibles |
|--------|------------------|---------------------|
| **Tâche individuelle** | Aucune formelle (durées mesurées a posteriori dans rapports agents) | `rsi-history.md` durations, rapports vagues |
| **Vague/Phase** | Rétro-estimation depuis git log + rapports | Commits datés, logs coordination |
| **Projet global** | Non formalisé | Historique partiel (déc 2026 → jan 2027) |

### Exemples rétro-estimation possibles
- **Vague A (P1 sécurité)** : commits `a4fc91e` (Stripe), `429fc76` (seed-demo), `84443ef` (migrations) — période ~2026-12-28 à 2026-12-31 → ~3 jours calendaires
- **Vague B (RSI moteur)** : `scripts/rsi-loop.ts` évolution (commits multiples) — période ~2026-12-30 à 2027-01-01 → ~2 jours
- **Vague C (Documentation/RSI researches)** : tâche actuelle — estimation S/M/L requise

### Gaps vs recherche
| Pratique recherche | État MidasERP | Gap |
|-------------------|---------------|-----|
| Base historique structurée | **Partielle** (logs, git, rapports non normalisés) | **MAJEUR** |
| Three-point PERT par tâche | **Absent** | **MAJEUR** |
| T-shirt sizing (S/M/L) | **Absent** (R21 le demande pour coord-tasks) | **MAJEUR** |
| Story points backlog-ready | **Absent** (pas de backlog sprint structuré) | **MINEUR** |
| Roll-up three-point projet | **Absent** | **MAJEUR** |
| Rétrospective prévu vs réel | **Partielle** (RSI history a timestamps mais pas estimation initiale) | **MAJEUR** |
| Heures vs effort découplé | **Non appliqué** | **MINEUR** |
| Dimension temporelle R21 | **Spécifiée, pas implémentée** | **BLOQUANT** |

### Preuves d'ancrage repo
- `AGENTS.md:R21` — dimension temporelle tâches (S/M/L + heures prévues/réelles + ETA cumulées)
- `docs/rsi-history.md:1-36` — 36 entrées JSONL avec `timestamp`, `duration_ms` (OBSERVE), `label`
- `docs/phase1-coord-log-2026-12-31.md` — logs horodatés coordination
- `docs/phase1-coord-registry.md` — tâches/locks avec statuts
- `docs/rsi-coord1-20261230-1826.md` — rapport COORD1 avec durées vagues
- `git log --oneline --since="2026-12-01"` — 17 commits avec dates/auteurs
- `scripts/rsi-loop.ts:272` — `duration_ms` mesuré phase OBSERVE
- `docs/master-directives.md` — section « Décisions COORD1 2026-12-31 » (backlog post-démo)

## 4. Critères/Actions recommandés pour les RSI futures

1. **Créer `docs/coord-tasks.md` structuré** (migration vague dédiée R21) :
   - Colonnes : `task_id`, `title`, `size` (S/M/L), `est_hours`, `actual_hours`, `eta_cumulative`, `status`, `wave`, `assignee`, `started_at`, `completed_at`
   - Une ligne par tâche atomique (1 fichier = 1 agent max, R4)
2. **Rétro-peupler depuis l'historique existant** :
   - Parser `git log` + `rsi-history.md` + rapports vagues → estimer `actual_hours` par tâche/vague
   - Ex. vague A = 3 jours × 2 agents × ~6h/j = ~36h actual
   - Documenter hypothèses dans `docs/estimation-assumptions.md`
3. **Implémenter Three-point PERT pour nouvelles tâches** :
   - Template : `O` (optimiste), `M` (réaliste), `P` (pessimiste) → `PERT = (O + 4M + P)/6`
   - Pour tâches « S » (≤4h) : estimation directe en heures ; « M » (4-16h) : PERT ; « L » (>16h) : décomposer en M/S
4. **ETA cumulées par vague** : somme `est_hours` tâches non terminées → ETA vague ; somme vagues → ETA projet
5. **Rétrospective obligatoire post-vague** : comparer `est_hours` vs `actual_hours` par tâche → calculer `variance = (actual - est) / est` → enrichir base calibration
6. **Calibration vélocité par agent/type** : tracker `actual_hours / est_hours` par agent (architect, db-api, ui-next, etc.) → coefficients correction futurs
7. **Intégrer dans `scripts/rsi-loop.ts`** : phase OBSERVE deep lit `docs/coord-tasks.md` → métriques estimation (variance moyenne, % tâches dans estimation, dérive ETA) → score `estimationAccuracy` dans `Scores`
8. **Outil `scripts/estimate-task.ts`** : CLI interactif pour nouvelle tâche → demande O/M/P + size → calcule PERT + ETA → écrit dans `coord-tasks.md`