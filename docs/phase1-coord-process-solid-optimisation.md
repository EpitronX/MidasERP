# Process coordination Phase 1 — Principes SOLID & Optimisation

> Restauré le 2026-12-29 après compactage. Source de vérité COORD1. S'applique à tous les coordinateurs enfants.

## 1. SOLID appliqué à la gestion des coordinateurs

| Principe | Application opérationnelle |
|---|---|
| S — Responsabilité unique | 1 agent = 1 fichier/module cible par appel. 1 rôle par agent (architect : planification ; db-api : schémas/migrations/routes ; ui-next : pages/composants ; biz-logic : calculs métier ; qa-tests : validation ; devops-sec : infra/sécurité ; explore : reconnaissance lecture seule ; general : écritures génériques). |
| O — Ouvert/Fermé | Extension par ajout de fichiers déclaratifs (docs/phase1-lock-*.md, lignes de log), jamais par modification des règles centrales (matrice RBAC deny-by-default, bootstrap). |
| L — Substitution | Coordinateurs interchangeables : tout enfant conforme au bootstrap (ID coord-<YYYYMMDD-HHMMSS>-<rand4>) remplace un autre sans casser le système. ID non conforme = rejet immédiat. |
| I — Ségrégation d'interfaces | L'enfant ne reçoit que l'interface minimale : prompt générique + file de tâches. Pas de canal utilisateur, pas de canal inter-session direct. |
| D — Inversion de dépendances | COORD1 dépend de l'abstraction « état repo » (commits, log, registry, tasks), jamais des sessions enfants concrètes. Les enfants dépendent de la file de tâches, jamais de consignes verbales. |

## 2. Optimisation des vagues

1. Gate RAM avant chaque vague : wmic OS get FreePhysicalMemory /Value
   - > 2 500 000 KB → jusqu'à 15 agents en parallèle (stagger anti-429)
   - 1 300 000 – 2 500 000 KB → 8 agents
   - < 1 300 000 KB → 1 seul agent + ollama stop qwen2.5-coder:14b-instruct-q3_K_M + ligne ALERTE
2. Plafond dur : 2 sous-agents simultanés par agent parent (règle AGENTS.md), sauf vagues de reconnaissance explore.
3. Micro-sonde de canal avant chaque vague : 1 tâche minuscule pour valider le canal d'exécution. Bascule : OpenRouter gratuit → payant → Ollama local → agent sans modèle forcé. 3 échecs d'un canal = suspension.
4. Anti-gaspillage : pas de polling/busy-wait, pas de noop, pas de retry aveugle, pas d'agent lancé sans action concrète + fichier cible + résultat attendu.
5. Parallélisation sûre : jamais 2 agents sur le même fichier ; read-only (explore) peut chevaucher les écritures d'autres agents sur des fichiers distincts.

## 3. Qualité vs vitesse

- La QA séquentielle (lint → test → tsc → build) est la porte de tout commit code : aucun contournement.
- Commits atomiques : 1 fichier (ou groupe volontaire) par commit, message préfixé (fix:/docs:/feat:), jamais main, jamais force push.
- Bruit jamais commité : FIX_REPORT.md, next-env.d.ts, fichiers racine hors docs/, IDs non conformes, stderr/stdout/tsbuildinfo.
