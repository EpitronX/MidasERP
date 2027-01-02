# Recherche R19 — RSI4 sous-parallélisme (ordonnancement multi-agents)

- **Date** : 2027-01-02
- **Sujet** : éviter le « sous-parallélisme par défaut » (sérialisation de tâches disjointes) en imposant un ordonnancement par graphe de dépendances.
- **Périmètre** : 3 axes (demande mission). Sources = URLs publiques consultées via web search (2026-2027).

## Axe 1 — Task dependency graph scheduling multi-agent

**Question** : comment décider quoi paralléliser vs sérialiser de façon sûre ?

**Synthèse** :
- Modéliser le travail comme un **DAG de tâches** (nœuds = tâches, arêtes = dépendances). Les tâches sans dépendance mutuelle (indépendantes / scopes disjoints) sont éligibles à l'exécution parallèle ; les arêtes imposent l'ordre. (DynTaskMAS / Graph-of-Agents / AdaptOrch).
- La vérification préalable des **scopes** (fichiers/ressources touchés) et le partitionnement en scopes **disjoints** avant lancement évitent les conflits ; les dépendances producteur→consommateur ordonnent les merges. (NP-Bench / scheduling planner).
- Un ordonnanceur « readiness-based » (task list partagée, état prêt/bloqué) maximise le débit en libérant les tâches dès que leurs dépendances sont satisfaites, plutôt qu'en sérialisant toute la vague.

**Implication MidasERP** : cartographier les scopes de FICHIERS avant attribution ; disjoint → parallèle obligatoire ; dépendance fichier/ordre → sérialiser avec justification tracée. C'est exactement le « partition by declared scope, order merges by producer→consumer dependency ».

**Sources (URLs)** :
1. https://arxiv.org/html/2604.11378v1?ref=explainx — *A Scheduler-Theoretic Framework for LLM Agent Execution* (2026) : cadre d'ordonnancement (DAG/ready tasks) pour agents LLM.
2. https://ojs.aaai.org/index.php/ICAPS/article/download/36130/38284/40203 — Yu et al., *DynTaskMAS* (ICAPS) : graphes de tâches dynamiques, exécution asynchrone/parallèle, réduction 21–33% du temps.
3. https://arxiv.org/html/2610.07261v1 — *Verifying Coordination in Parallel Coding Agents: NP-Bench and a Scheduling Planner* : partitionner par scopes déclarés disjoints, ordonner les merges sur dépendances producteur→consommateur.
4. https://arxiv.org/html/2610.07860 — *Learning Agent Collaboration Priors for Multi-Agent Workflow Orchestration* : décomposition en sous-tâches + DAG de dépendances `G_dep`.
5. https://caffeineoperator.online/blog/multi-agent-task-scheduling — *Multi-Agent Task Scheduling: Dependencies, Leases, and Fairness* : valider le graphe avant admission (cycles, dépendances manquantes, politiques de complétion).

## Axe 2 — Parallel vs sequential agent orchestration

**Question** : quand le parallèle paie, quand il nuit ?

**Synthèse** :
- Le parallélisme paie sur des sous-tâches **indépendantes** (fan-out/fan-in, lanes disjointes) ; il nuit ou ne paie pas sur des tâches **séquentielles** à dépendances fortes, ou quand un agent unique est déjà suffisant. (agentops practice ranking).
- Les patterns d'orchestration distinguent explicitement séquentiel (pipeline), parallèle (fan-out sur entrées indépendantes) et hybride/DAG (mix). La règle de sélection = dépendance de données. (Gainam, Orbis, Microsoft/agent frameworks patterns).
- « Scale by parallel execution » : exécuter simultanément sans blocage les tâches sans conflit ; la coordination/cohésion détermine le gain réel. (Medium parallel execution; arXiv cohesion-aware partitioning).

**Implication MidasERP** : la sérialisation est le régime par défaut sûr **seulement** quand il y a dépendance (même fichier / vrai ordre). Pour des scopes disjoints, le défaut doit s'inverser → parallèle obligatoire. Cela aligne le protocole sur le pattern « fan-out sur indépendants, séquentiel sur dépendants ».

**Sources (URLs)** :
1. https://github.com/boshu2/agentops/blob/main/docs/research/agentops-practice-ranking-2026-10/practices.md — *agentops practice ranking* : « Multi-agent coordination helps parallel tasks, hurts sequential ones, and stops paying once one agent is strong enough. »
2. https://gainam.com/insights/multi-agent-orchestration-patterns — *Multi-Agent Orchestration Patterns* : séquentiel vs parallèle (fan-out) vs hybride, choix par dépendances.
3. https://medium.com/@manojjahgirdar/scale-a-multi-agent-system-effectively-by-parallel-execution-of-agents-acc79a126a0b — *Scale a multi-agent system effectively by parallel execution of agents*.
4. https://arxiv.org/pdf/2606.00953 — *When Parallelism Pays Off: Cohesion-Aware Task Partitioning for Multi-Agent Coding* : partitionnement conscient de la cohésion ; exécution via task list partagée à scopes disjoints.
5. https://orbisds.com/insight?a=ai-agent-orchestration-types-architecture-and-production-best-practices — *AI Agent Orchestration* (types/architecture/prod).

## Axe 3 — Amdahl / overhead de coordination (limites du parallélisme)

**Question** : pourquoi « toujours paralléliser » n'est pas non plus la bonne règle, et où est le compromis ?

**Synthèse** :
- **Loi d'Amdahl** : `Speedup = 1 / ((1-P) + P/N)`. La fraction séquentielle `(1-P)` borne le gain ; les rendements sont décroissants quand N croît. Appliqué aux agents : la part réellement dépendante (même fichier, ordre imposé) est le `(1-P)` incompressible. 
- L'overhead de coordination/merge **croît** avec le nombre d'agents et peut inverser le gain (contention, conflits de merge, coût d'assemblage). « Stop parallelizing your AI agents » / « When More Agents Hurt » : l'Amdahl idéal suppose parallélisme parfait sans coût de coordination — faux en pratique.
- Conséquence de conception : paralléliser **uniquement** les unités réellement indépendantes (P), garder séquentiel le `(1-P)` dépendant, et borner N (plafond) pour contenir l'overhead.

**Implication MidasERP** : la règle n°9 est l'application directe d'Amdahl au périmètre fichiers : (1-P) = tâches liées par même fichier/vrai ordre → sérialiser (justifié) ; P = scopes disjoints → paralléliser (obligatoire) ; N borné à ≤10 (G1-G10) pour limiter l'overhead/coordination. Le quota partagé est un coût de capacité, pas une dépendance de (1-P) — il ne justifie pas la sérialisation.

**Sources (URLs)** :
1. https://en.wikipedia.org/wiki/Amdahl%27s_law — définition et formule de la loi d'Amdahl.
2. https://www.syncstaff.ai/blog/amdahl-s-law — *Amdahl's Law: Calculate the Limit Before Adding Agents* (calculateur speedup/overhead).
3. https://thedailydeveloper.substack.com/p/stop-parallelizing-your-ai-agents — *Stop parallelizing your AI agents* : limite séquentielle + coût de coordination ignoré par l'Amdahl idéal.
4. https://techrxiv.org/doi/full/10.36227/techrxiv.177220351.10957097/v1 — *When More Agents Hurt: Generalized Amdahl Bounds for Speculative Parallelism in Agentic Software Pipelines* : overhead de sélection/merge croissant avec N.
5. https://medium.com/@yashash.gc/parallel-agents-are-just-multithreading-a-new-architecture-for-peer-agent-coordination-079c5340f759 — *Parallel Agents Are Just Multithreading* : mapping Amdahl ↔ overhead de coordination des agents.

## Conclusion opérationnelle (transférée en règle n°9 / §11.12)

- **Décider par le graphe de dépendances fichiers**, pas par habitude.
- **Disjoint = parallèle obligatoire** (≤10). **Dépendant = séquentiel justifié** (trace bus).
- **Re-mapper les slots après chaque livraison** (ordonnanceur readiness-based, pas lot figé).
- **Quota ≠ dépendance** ; **N borné** pour contenir l'overhead (Amdahl/coordination).

_Nota : recherche documentaire web (synthèse) — les URLs ci-dessus sont les sources primaires citées ; pas de scraping de contenu protégé au-delà des extraits de recherche._
