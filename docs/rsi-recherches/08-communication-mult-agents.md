# Synthèse recherche axe 8 — Communication multi-agents (2027-01-01)

**Auteur** : COORD1 (mandat opérateur n°5)  
**Date** : 2027-01-01  
**Référence** : R19 (recherche en ligne obligatoire), R20 (RSI en couches — couche bootstraps), R23/R24 (règles gravées)

---

## 1. Sources citées

| Axe | Source | URL | Date accès | Extraits clés |
|-----|--------|-----|------------|---------------|
| **A1** Orchestration supervisor/worker | TypingMind « Multi-Agent Orchestration » | https://typingmind.com/skills/selvarajmurugesan90-multi-agent-orchestration | 2027-01-01 | Supervisor doit **valider les hand-offs contre un schéma attendu** (« rather than assuming compliance ») ; vérification indépendante > auto-revue ; limites tâches explicites mutuellement exclusives ; contexte borné par rôle |
| **A1** | arXiv 2611.28173 « Selective Verification in Multi-Agent Orchestration » | https://arxiv.org/abs/2611.28173 | 2027-01-01 | Conception = autorité/état + graphe contrôle + graphe messages + règle routage ; **vérification sélective dans un budget** (prioriser cas où contrôle réduit le plus l'erreur) ; **limiter les retries** |
| **A1** | Fastio « AI Agent Delegation Patterns » | https://fast.io/resources/ai-agent-delegation-patterns | 2027-01-01 | Supervisor = Décomposer/Assigner/**Revoir**/Intégrer ; worker = contexte borné + erreurs contenues niveau worker |
| **A1** | Deloitte via AgentMarketCap | https://agentmarketcap.ai/blog/2026/04/08 | 2027-01-01 | **« Delegation quality »** — spécification précise sous-tâche ; **signalement modes d'échec par le worker** (communiquer l'incertitude plutôt que low-confidence qui looks confident) ; passing contexte stateful (intention amont) |
| **A1** | BitPixel / ai-agentsplus best practices 2026 | https://ai-agentsplus.com/best-practices | 2027-01-01 | Patterns supervisor/parallel/hierarchical/P2P ; tiers modèles (supervisor coûteux, workers économiques, validation petits modèles) ; métriques monitoring |
| **A2** Blackboard / bus partagé | Adaptive Recall « AI Agent Memory Sharing Patterns » | https://adaptiverecall.com/ai-agent-memory/sharing-patterns | 2027-01-01 | Blackboard = workspace structuré (sections hypothèse/preuve/actions/résultats) + composant contrôle ; « l'état du blackboard est un **audit trail complet** » du workflow |
| **A2** | Labarna « Multi-Agent Orchestration Patterns » | https://labarna.ai/blog/multi-agent-orchestration-patterns | 2027-01-01 | Agents ne se font **JAMAIS d'appels directs** — couplage uniquement au **schéma de données** du blackboard ; contention → parer en **partitionnant le blackboard en domaines alignés sur les spécialisations** |
| **A2** | Paul Serban « Beyond Peer-to-Peer: 4 Decoupled Patterns » | https://paulserban.eu/blog/post/beyond-peer-to-peer-4-decoupled-patterns | 2027-01-01 | 3 composants (blackboard, knowledge sources, mécanisme contrôle) ; observabilité excellente ; SPOF/bottleneck si non partitionné |
| **A2** | Codelit « AI Agent Architecture Patterns » | https://codelit.io/blog/ai-agent-architecture-patterns | 2027-01-01 | Shared state (simple, race conditions) vs event-driven (pub/sub, découlé, scalable) |
| **A3** Communication boucle fermée | Fastio « Closed-Loop Communication » | https://fast.io/resources/closed-loop-communication-ai-agents | 2027-01-01 | Protocole **check-back** — émetteur transmet instruction ; récepteur **accuse réception ET restitue son interprétation** (fichier acknowledgement avec étapes prévues + outils + format sortie) ; émetteur **valide l'interprétation contre l'intention AVANT exécution** ; chaque étape vérifiée avant la suivante |
| **A3** | IETF draft-liu-agent-action-confirmation (AACP) | https://datatracker.ietf.org/doc/draft-liu-agent-action-confirmation | 2027-01-01 | Confirmations **vérifiables comme authentiques** (pas fabriquées par agent intermédiaire) ; agent peut invoquer mauvaise opération ou bons paramètres ; **opérations à effets de bord non réversibles** → confirmation compte plus que lecture |
| **A3** | Manhattan A2A « 5 éléments standardisés » | https://manh.com/our-insights | 2027-01-01 | « **Confirmation and Error Handling** » — accusés complétion, rapports progression, problèmes dans **formats cohérents** → « feedback loops vérifiant que la coordination a marché et escaladant intelligemment » |
| **A3** | Zylos « Breaking Acknowledgment Loops » | https://zylos.ai/research/2026-06-29-agent-acknowledgment-loops-behavioral-idempotency | 2027-01-01 | 2 modes panne — **Replay** (même message 2× = doubles effets de bord, non transactionnels pour LLM) et **Boucles d'acquittement** (« politeness as a liveness bug » — chaînes confirmation→confirmation→confirmation INFINIES) ; précédent FIPA ACL : **performatives** (INFORM, REQUEST, CONFIRM, AGREE, CANCEL…) + **termination explicite conversations** |
| **A3** | IEEE 11393196 | https://ieeexplore.ieee.org/document/11393196 | 2027-01-01 | Contexte borné par sous-agent, **messages à schéma bien défini**, couche Monitoring/Audit loggant entrées/sorties/rationnels |
| **A3** | Force Equals « Gouvernance handoffs » (YouTube) | https://youtube.com/@forceequals | 2027-01-01 | Panes craintes = données à agent non autorisé, **instructions amplifiées** (« une suggestion devient un ordre au troisième agent »), autorité empruntée ; points de passage définis par protocoles = **endroits où poser des contrôles** |

---

## 2. Findings clés (validés par la recherche)

| # | Finding | Source(s) | Implication MidasERP |
|---|---------|-----------|----------------------|
| **F1** | Le supervisor doit **valider les hand-offs contre un schéma attendu**, pas seulement les router | TypingMind, arXiv 2611.28173 | Notre bus = blackboard ; le `[ACCUSÉ]` avec reformulation + plan est ce schéma — COORD1 valide AVANT exécution |
| **F2** | **Vérification sélective dans un budget** — prioriser les cas où le contrôle réduit le plus l'erreur | arXiv 2611.28173 | R23 : COORD1 vérifie 100 % pushes/schémas DB/sécurité, échantillonnage sur le reste |
| **F3** | **Limiter les retries** — max 2 tentatives puis escalade | arXiv 2611.28173, Zylos | Garde-fou existant « max 2 tentatives » validé ; formalisé dans protocole §11 |
| **F4** | Worker doit **signaler ses modes d'échec** (incertitude) plutôt que produire du low-confidence confident | Deloitte | `[ETAT-BLOQUE]` obligatoire — gravé dans bootstrap COORDN (obligation c) |
| **F5** | Contexte stateful = **intention amont**, pas juste la tâche | Deloitte | `[ORDRE]` porte l'intention exacte ; fidélité en cascade (R24, obligation d) |
| **F6** | **Blackboard = audit trail complet** — workspace structuré + contrôle | Adaptive Recall, Paul Serban | `docs/rsi-history.md` JSONL append-only + `coord-log.md` + `phase1-coord-log.md` = audit trail |
| **F7** | **Partitionnement anti-contention** : domaines alignés sur spécialisations | Labarna, Paul Serban | R4 (1 fichier=1 agent) + scopes COORDN + locks = partitionnement effectif |
| **F8** | **Check-back / boucle fermée** : récepteur reformule intention + étapes + outils + format sortie ; émetteur valide AVANT exécution | Fastio | Cycle ÉMISSION→ACCUSÉ-INTERPRÉTATION→VALIDATION→EXÉCUTION→PREUVE→VÉRIFICATION (R24) |
| **F9** | Confirmations **vérifiables authentiques** — pas fabriquées par intermédiaire | IETF AACP | `[PREUVE]` = commit hash / fichier / rapport — artefacts vérifiables, pas déclaration |
| **F10** | **Performatives normalisées** + IDs messages + **termination explicite** (anti-boucles ACK) | Zylos, FIPA ACL | 6 performatives `[ORDRE]` `[ACCUSÉ]` `[ETAT]` `[PREUVE]` `[ETAT-BLOQUE]` `[ETAT-FIN]` avec `id=` unique |
| **F11** | **Anti-Replay** : message dupliqué = doubles effets de bord (non transactionnel LLM) | Zylos | `id=<COORD>-<seq>` unique par ordre — détection duplicata au bus |
| **F12** | **Anti-amplification** : « une suggestion devient un ordre au troisième agent » | Force Equals | Fidélité des ordres (R24, obligation d) — COORDN transmet intention exacte sans l'élargir |
| **F13** | Points de passage protocole = **endroits où poser des contrôles** | Force Equals | Validation COORD1 au `[ACCUSÉ]` (avant exécution) + à la `[PREUVE]` (après) = 2 points de contrôle |

---

## 3. Mapping MidasERP — Validé / Gaps corrigés

### ✅ Validé par la recherche (déjà en place)

| Élément MidasERP | Finding recherche | Preuve dans le codebase |
|------------------|-------------------|-------------------------|
| Bus = **blackboard** (sections tasks/log/locks/status + contrôle COORD1+automation+daemons) | F6, F7 | `docs/coord-log.md`, `phase1-coord-log.md`, `coord-tasks.md`, `lock-*.md`, `scripts/coord-automation.ts`, `scripts/coord-polling.ts` |
| **R4** (1 fichier=1 agent) + scopes COORDN + locks = **partitionnement anti-contention** | F7 | `AGENTS.md` R4, `coord-protocol.md` §3, bootstrap § « Auto-attribution » |
| `rsi-history.md` JSONL append-only = **audit trail complet** | F6 | `scripts/rsi-loop.ts` phase OBSERVE → append JSONL |
| **Garde-fous anti-boucle** (max 2 tentatives) = « limit retries » | F3 | `coord-protocol.md` §9.4 « > 2 essais → arrêt », bootstrap daemons |
| **QA ciblée** = « selective verification » | F2 | `AGENTS.md` R6, `coord-protocol.md` §7, R23 priorisation critique/haute/standard |

### 🔧 Gaps corrigés par cette mise à jour (2027-01-01)

| Gap | Correction | Fichiers impactés |
|-----|------------|-------------------|
| **(1) Boucle fermée incomplète** — « delivered: true » prouve livraison PAS compréhension | Cycle complet ÉMISSION→ACCUSÉ-INTERPRÉTATION→VALIDATION→EXÉCUTION→PREUVE→VÉRIFICATION | `coord-protocol.md` §11.1, `coord-bootstrap.md` obligations (a)(b) |
| **(2) Performatives + IDs messages absents** | 6 performatives normalisées `[ORDRE]` `[ACCUSÉ]` `[ETAT]` `[PREUVE]` `[ETAT-BLOQUE]` `[ETAT-FIN]` avec `id=` unique anti-replay | `coord-protocol.md` §11.2, `coord-bootstrap.md` obligations (a)(b)(e) |
| **(3) Contrat de délégation manquant** | 5 champs obligatoires : périmètre + livrable + critères + obligation ETAT-BLOQUE + fidélité | `coord-protocol.md` §11.3, `coord-bootstrap.md` obligations (c)(d) |
| **(4) R23 obligation vérification COORD1** | Règle opérateur gravée : vérification sélective priorisée, non-conformité = interruption + reprise | `AGENTS.md` R23, `coord-protocol.md` §11.4-11.5 |
| **(5) Fidélité des ordres** | COORDN transmet intention exacte sans l'élargir (anti-amplification) | `AGENTS.md` R24, `coord-protocol.md` §11.3, `coord-bootstrap.md` obligation (d) |
| **(6) Escalade automatique** | Automation daemon surveille bus → escalade sur ETAT-BLOQUE >15min, PREUVE absente >30min, preuves non conformes | `coord-protocol.md` §11.5, `scripts/coord-automation.ts` (à armer) |

---

## 4. Règles gravées (R23/R24) — Extrait AGENTS.md

| # | Règle | Description |
|---|-------|-------------|
| **R23** | **VÉRIFICATION DES ACTIONS DÉLÉGUÉES** | COORD1 vérifie systématiquement la bonne exécution des actions par les sessions enfants : preuves matérielles obligatoires (lignes horodatées au bus, commits git, artefacts fichiers, rapports ETAT-*) — jamais de conformité déclarée sans preuve ; vérification sélective priorisée (pushes, schémas DB, sécurité en tête) ; non-conformité → interruption + reprise en main (escalade automate) |
| **R24** | **COMMUNICATION EN BOUCLE FERMÉE** | Tout ordre opérationnel suit le cycle ÉMISSION → ACCUSÉ-INTERPRÉTATION (le destinataire reformule intention + étapes prévues) → VALIDATION (l'émetteur confirme) → EXÉCUTION → PREUVE (bus) → VÉRIFICATION COORD1. Performatives bus normalisées : [ORDRE], [ACCUSÉ], [ETAT], [PREUVE], [ETAT-BLOQUE], [ETAT-FIN] — avec identifiant de message (anti-rejeu). Un ACCUSÉ est TERMINAL : n'y répondre jamais (boucles d'acquittement interdites). Un COORDN transmet l'intention exacte sans jamais l'élargir (fidélité des ordres) |

---

## 5. Protocole §11 — Résumé opérationnel

Le protocole `docs/coord-protocol.md` §11 contient :

1. **§11.1** — Cycle de communication en boucle fermée (tableau 6 phases)
2. **§11.2** — Format des performatives bus (tableau 6 performatives + exemples lignes bus)
3. **§11.3** — Contrat de délégation (5 champs obligatoires)
4. **§11.4** — Vérification sélective COORD1 (tableau priorités critique/haute/standard)
5. **§11.5** — Escalade automatique (conditions + format)
6. **§11.6** — Renvois croisés (R23/R24, bootstrap COORDN, décision opérateur, synthèse axe 8)

---

## 6. Critères-action RSI futures (couche bootstraps)

Pour toute future passe RSI sur le périmètre bootstraps/coordination, les patterns suivants doivent être détectés et traités :

| Pattern | Détection | Action attendue |
|---------|-----------|-----------------|
| **Absence [ACCUSÉ]** après [ORDRE] > 2 min | `grep "\[ORDRE" coord-log.md` sans `[ACCUSÉ` correspondant même `id=` | Escalade auto → `[ETAT-BLOQUE id=…] \| AUTOMATION \| accusé manquant` |
| **[ACCUSÉ] sans reformulation** (copié-collé) | `[ACCUSÉ` ne contient pas « interprétation: » ou « étapes: » | Rejet VALIDATION → `[ETAT id=…] \| COORD1 \| rejeté \| accusé incomplet` |
| **Exécution sans VALIDATION** COORD1 | `[ETAT` avancement >0% sans `[ETAT` validé préalable | Interruption + `[ETAT-BLOQUE id=…] \| COORD1 \| exécution non autorisée` |
| **[PREUVE] absente** > 30 min après `[ETAT 100%]` | Timestamp `[ETAT 100%]` + 30 min < now sans `[PREUVE` même `id=` | Escalade auto |
| **Preuves non conformes** aux critères | `grep` critères (ex. `R23≥2`) échoue sur artefacts | `[ETAT-FIN id=…] \| COORD1 \| non-conforme \| grep échoué` |
| **Boucle ACK** (réponse à [ACCUSÉ]) | Ligne bus répond à un `[ACCUSÉ` (même `id=` + auteur ≠ émetteur original) | Suppression ligne + alerte `[ETAT-BLOQUE] \| AUTOMATION \| boucle ACK détectée` |
| **Replay** (même `id=` 2×) | `id=` dupliqué dans bus | Deuxième occurrence ignorée + alerte |
| **Amplification ordre** (périmètre élargi en cascade) | `[ORDRE` émis par COORDN avec périmètre ≠ `[ORDRE` reçu de COORD1 | Rejet + `[ETAT-BLOQUE] \| COORD1 \| amplification interdite` |
| **Absence [ETAT-FIN]** fin mission COORDN | Session heartbeat `actif` + aucune ligne bus depuis > 20 min + pas de `[ETAT-FIN]` | Escalade auto → `[ETAT-BLOQUE id=…] \| AUTOMATION \| fin mission silencieuse détectée` |
| **Silence radio** > 20 min sans `[ETAT]`/`[PREUVE]`/`[ETAT-BLOQUE]` | Timestamp dernière ligne bus COORDN + 20 min < now | Escalade auto + obligation COORDN tracer `[ETAT]` intermédiaire |

---

## 7. Références croisées

| Document | Section | Relation |
|----------|---------|----------|
| `AGENTS.md` | Règles absolues R23, R24 | Règles gravées source |
| `docs/coord-protocol.md` | §11 | Protocole opérationnel complet |
| `docs/coord-bootstrap.md` | Obligations COORDN | Contrat d'exécution enfants |
| `docs/master-directives.md` | Décision opérateur n°5 | Mandat + traçabilité |
| `docs/rsi-recherches/README.md` | Index axe 08 | Entrée index |
| `scripts/rsi-loop.ts` | Phases OBSERVE/ANALYZE/FIX/VERIFY | Détection patterns ci-dessus |
| `scripts/coord-automation.ts` | Cron escalade | Exécution escalade automatique |

---

## 8. Historique

| Date | Auteur | Action |
|------|--------|--------|
| 2027-01-01 | COORD1 | Création (mandat opérateur n°5 — recherches axe 8, gravure R23/R24, protocole §11, bootstrap COORDN) |
| 2027-01-01 | COORD1 | Addendum ETAT-FIN (observation opérateur : fin mission COORDN non détectée) — §11.7 protocole, obligations (g)(h) bootstrap, automation 15 min, leçon RSI cycle complet |