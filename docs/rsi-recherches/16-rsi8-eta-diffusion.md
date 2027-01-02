# Recherche RSI8 — ETA & diffusion des estimations de temps de travail (2027-01-02)

**Contexte projet** : MidasERP (Next.js/TS, coordination multi-agents COORD1/COORDN). Incident du jour : sous-estimation ETA par les enfants (B3 prorata « ~20 min » ≠ réalité ; B5 silence 3h après ETA 60-90) ; quotas modèles (flint épuisé ~1h, Nemotron 429 ×3, contributor-free timeouts) rendent les ETA incertains ; règle n°9 (graphe de dépendances) permet le parallèle mais le wall-clock d'une vague = max des ETA, pas la somme. Constats mesurés : audit lecture-seule 693 fichiers ≈ 2h ; fix chirurgical simple ≈ 15-30 min ; fix multi-fichiers ≈ 45-90 min ; audit 4-5 fichiers ≈ 30-45 min ; migrations/drizzle ≈ 20-40 min ; docs addendum ≈ 25-40 min. Facteur d'écart observé ETA déclaré/réel ≈ ×1,5-3.
**Mandat R19** : recherche en ligne 3 axes, 3-5 URLs/axe + synthèse. Sources consultées 2027-01-02.

---

## Axe (a) — Estimation agile multi-agents/IA (analogique, PERT, three-point, marge d'incertitude)

### Sources (5)
1. Wikipedia — *Three-point estimation* (PERT : E=(O+4M+P)/6, SD=(P-O)/6). https://en.wikipedia.org/wiki/Three-point_estimation
2. TechAdemy — *PERT Estimation Technique: Complete Guide*. https://www.techademy.com/blog/pert-estimation-technique/
3. OnPlana — *PERT Estimation Formula Explained (Three-Point Guide)*. https://onplana.com/blog/pert-estimation-three-point-guide/
4. Wikipedia — *Cone of Uncertainty* (Boehm/McConnell ; ratio best/worst 4× au départ, se resserre avec l'avancement). https://en.wikipedia.org/wiki/Cone_of_Uncertainty
5. SEI/CMU — *Software Cost Estimation Explained* (Boehm, Software Engineering Economics, 1981 ; cône d'incertitude sur taille/effort/coût). https://www.sei.cmu.edu/blog/software-cost-estimation-explained/
6. (complément calibration) Statistical PERT — estimation calibrée à partir d'historiques. https://www.statisticalpert.com/

### Synthèse
- **Three-point / PERT** : au lieu d'un point unique, on estime O (optimiste), M (le plus probable), P (pessimiste). Espérance PERT : `E = (O + 4M + P) / 6` (pondère le probable) ; écart-type `σ = (P - O) / 6` mesure l'incertitude. Une fourchette `[O, P]` ou `[M, P]` communique l'incertitude au lieu de la masquer.
- **Cone of Uncertainty (Boehm/McConnell)** : en phase amont/concept, l'erreur peut aller de ×0,25 à ×4 ; elle se réduit à mesure que le travail est précisé. Conséquence : une ETA précoce est structurellement incertaine → il faut l'exprimer en fourchette et la réviser.
- **Calibration analogique** : les estimations se fiabilisent en les ancrant sur des réels mesurés (actual/estimate). Un facteur de calibration (ratio réel/estimé) corrige le biais d'optimisme systématique. Pour MidasERP, le facteur observé est ×1,5-3 (voir base de calibration mesurée, findings RSI8).
- **Application agents/IA** : les tâches agentiques ont une variance élevée (quotas modèles, outils, blocages réseau, contexte). Une ETA point-unique est anti-pattern : préférer une fourchette [optimale, probable] + révision obligatoire quand l'écart se matérialise (×2 temps écoulé sans jalon).

## Axe (b) — Diffusion/communication des ETA dans les systèmes distribués (engagement conditionnel, GenCoord/µACP, reporting périodique)

### Sources (5)
1. Martin Fowler — *Heartbeat* (pattern systèmes distribués : signal périodique de liveness/progrès, intervalle > RTT, timeout → suspicion d'échec). https://martinfowler.com/articles/patterns-of-distributed-systems/heartbeat.html
2. System Design Handbook — *Heartbeat In Distributed Systems: A Complete Guide* (reporting périodique de statut). https://www.systemdesignhandbook.com/guides/heartbeat-distributed-systems/
3. Telang, Singh, Yolum — *Risk-aware analysis for interpretations of probabilistic achievement and maintenance commitments* (engagements conditionnels/probabilistes, révision quand le risque change). https://www.sciencedirect.com/science/article/pii/S0004370223000103
4. arXiv — *Maxwait: A Generalized Mechanism for Distributed Time-Sensitive Systems* (compromis timing/consistance sous délais de communication et incertitude de synchro). https://arxiv.org/pdf/2601.21146.pdf
5. arXiv — *A Deterministic Commitment Rule over Unstructured DAGs for Optimistic Replication* (compromis réactivité vs consistance ; coordination avant réponse). https://arxiv.org/html/2610.41837v1
6. (ancre interne) GenCoord/µACP — vus en RSI② (communication structurée inter-agents, engagements explicites, messages typés). Référence projet interne : `docs/rsi-recherches/02-rsi2-communication-coordination.md` (déjà au dépôt).

### Synthèse
- **Reporting périodique (heartbeat)** : un système distribué fiable ne reste pas silencieux ; il émet des signaux périodiques (liveness/progrès). L'absence de signal dans la fenêtre attendue est un signal d'anomalie (timeout/suspicion). Transposé à la coordination : un agent qui dépasse son ETA sans jalon doit émettre un `[ETAT]` de révision, pas du silence (le silence est ambigu : travail en cours vs bloqué).
- **Engagement conditionnel** : les engagements (commitments) en environnement incertain doivent être conditionnels/probabilistes et révisés quand les conditions changent (Telang et al.). Transposé : une ETA est un engagement conditionnel (« sous réserve de quota/outillage »), pas une promesse ferme ; la révision est une obligation, pas un aveu d'échec.
- **Timing sous incertitude** (Maxwait) : en système temps-sensible distribué, les délais de communication et l'incertitude de synchro imposent d'expliciter les bornes temporelles et de décider sous incertitude bornée. Transposé : publier une fourchette + prochaine échéance de mise à jour borne l'incertitude pour le coordinateur.
- **Compromis réactivité/coordination** : la coordination a un coût (messages, attentes). Diffuser les ETA à cadence fixe (cycle automation + événements majeurs) évite le surcoût du polling ad hoc tout en gardant la visibilité.
- **Ancre GenCoord/µACP (RSI②)** : confirme le besoin de messages structurés/typés et d'engagements explicites entre agents — cohérent avec R24 (performatives bus) et avec la diffusion d'ETA comme performative d'état.

## Axe (c) — Amdahl/overhead de parallélisation + law of large numbers sur tâches hétérogènes (wall-clock des vagues)

### Sources (5)
1. Wikipedia — *Amdahl's law* (S = 1/((1-p) + p/s) ; le speedup est borné par la fraction séquentielle). https://en.wikipedia.org/wiki/Amdahl%27s_law
2. GeeksforGeeks — *Amdahl's Law in Computer Architecture* (formulation et preuve). https://www.geeksforgeeks.org/computer-organization-architecture/computer-organization-amdahls-law-and-its-proof/
3. SyncStaff — *Amdahl's Law: Calculate the Limit Before Adding Agents* (application pratique agents/parallélisation). https://syncstaff.ai/blog/amdahl-s-law
4. CrashTech — *Why Distributed Systems Prefer Independence over Coordination* (coordination synchrone = goulot ; overhead de lock/consensus/2PC). https://crashtech.in/articles/why-distributed-systems-prefer-independence-over-coordination
5. Splunk — *Amdahl's Law: Understanding the Basics* (goulots, rendements décroissants). https://www.splunk.com/en_us/blog/learn/amdahls-law.html

### Synthèse
- **Amdahl** : même avec N agents parallèles, la fraction séquentielle (dépendances, fichier partagé, validation, merge, décision COORD1) borne le speedup. Ajouter des agents ne réduit pas le temps séquentiel.
- **Overhead de coordination** : la parallélisation réelle ajoute des coûts absents du calcul naïf — synchronisation bus, résolution de conflits, relecture, intégration, attentes de quota. CrashTech rappelle que toute coordination synchrone transforme le plus lent en goulot global.
- **Wall-clock d'une vague parallèle** : pour des tâches disjointes lancées en parallèle, le temps mural ≈ `max(ETA_i) + overhead_coordination`, **pas** `Σ ETA_i`. L'overhead (dispatch, collecte preuves, QA, résolution conflits résiduels) justifie un facteur multiplicatif prudent (1,2-1,5) sur le max.
- **Tâches hétérogènes / straggler** : quand les durées sont hétérogènes (écart ×1,5-3 observé ici), la vague est dominée par la tâche la plus lente (effet straggler, analogue au max d'un échantillon). La « loi des grands nombres » ne lisse pas une vague petite/hétérogène ; elle ne s'applique qu'à de grands lots homogènes. Donc : planifier sur le max, pas sur la moyenne.
- **Règle opérationnelle dérivée** : `ETA_vague = max(ETA_i fourchette probable) × 1,2-1,5` (overhead coordination) ; publier la fourchette [optimale=max(optimales)×1,2, probable=max(probables)×1,5].

## Conclusion (transposition MidasERP)
1. **Fourchette, pas point** (PERT/cône) : ETA communiquée en `[optimale, probable]`, calibrée sur les réels (×1,5-3).
2. **Engagement conditionnel + heartbeat** : ETA = engagement conditionnel révisé ; silence interdit ; révision obligatoire si ×2 temps écoulé sans jalon.
3. **Wall-clock = max, pas somme** (Amdahl/overhead/straggler) : vague parallèle planifiée sur le max × 1,2-1,5.
4. **Diffusion cadencée** : tableau ETA vivant à chaque cycle automation + événement majeur (extension directive n°6), et consigne de l'écart ETA/réel pour recalibration continue.
