# RSI2 — Recherche en ligne (Coordination MidasERP)

Date : 2027-01-01  
Auteur : RSI2 (iceman-free, sous-agent coordination)  
Périmètre : coordination multi-agents, daemons/locks/health, traçabilité performatives & gestion incidents.

> Règle R19 : 3 axes, 3–5 URLs/axe, 1 phrase de synthèse par axe. Sources consultées via websearch (2026-2027).

## Axe 1 — Audit de protocoles de coordination multi-agents (performances, garde-fous, handoffs)

URLs (5) :
1. https://arxiv.org/pdf/2604.09744 — MPAC: A Multi-Principal Agent Coordination Protocol (arXiv 2026, multi-principal handoffs, timeouts).
2. https://www.splunk.com/en_us/blog/artificial-intelligence/multi-agent-coordination-strategies.html — Multi-Agent Coordination: 10 Strategies (gestion conflits, allocation, ordre).
3. https://mbrenndoerfer.com/writing/multi-agent-systems-coordination-communication-protocols — Multi-Agent Systems: Coordination and Communication Protocols (patterns architecturaux).
4. https://owasp.github.io/APTS/standard/appendix/Multi_Agent_Coordination.md — OWASP APTS Multi-Agent Coordination (timeouts/disagreement ne doivent pas “proceed” par défaut, logs reconstructibles).
5. https://trussed.ai/resources/article-12-traceability-multi-agent-workflows — Article 12 Traceability in Multi-Agent Workflows (événements à capturer, gaps de preuve).

Synthèse (1 phrase) : Les protocoles robustes imposent des handoffs explicites, des timeouts qui échouent en sécurité (pas de “proceed” implicite), et des journaux de coordination reconstructibles (qui savait quoi / qui a décidé / qui a agi) — exactement le contrat R23/R24/§11 du bus MidasERP.

## Axe 2 — Health checks daemons, locks TTL, détection de locks/stale processes

URLs (5) :
1. https://docs.oracle.com/en/database/oracle/oracle-database/19/atnms/automated-daemon-mode-operation.html — Oracle ORAchk/EXAchk automated daemon mode (health checks récurrents planifiés).
2. https://antondevtips.com/blog/12-essential-distributed-system-design-patterns-every-architect-should-know — 12 Distributed System Design Patterns (timeouts, heartbeats, watchdogs).
3. https://medium.com/@thealonemusk/daemons-the-invisible-workforce-running-every-server-on-earth-1412355c5ecf — Daemons: invisible workforce (supervision, redémarrage, visibilité).
4. https://docs.aws.amazon.com/wellarchitected/latest/framework/wellarchitected-framework.pdf — AWS Well-Architected Framework (fitness functions, contrôles automatisés, garde-fous).
5. https://www.oligo.security/academy/devsecops-in-2025-principles-technologies-best-practices — DevSecOps 2025 (contrôles automatisés intégrés, checks continus).

Synthèse (1 phrase) : Les daemons fiables combinent health checks récurrents, TTL/expiry sur les verrous, heartbeats avec seuil de staleness, et supervision qui signale l’écart (jamais un “OK” statique non vérifié) — ce qui pointe les gaps actuels de MidasERP (health daemon-timers statique, doctor/ack désalignés du format réel).

## Axe 3 — Traçabilité performatives (FIPA/μACP) & gestion d’incidents coordination (rate-limit/fallback)

URLs (5) :
1. https://mbrenndoerfer.com/writing/multi-agent-systems-coordination-communication-protocols/communication-protocols — Communication Protocols (performatives FIPA: request/inform/propose/agree/refuse, sémantique explicite).
2. https://conf.researchr.org/details/ase-2025/mas-gain-2025-papers/1/Traceability-and-Accountability-in-Role-Specialized-Multi-Agent-LLM-Pipelines — Traceability & Accountability in Role-Specialized Multi-Agent LLM Pipelines (ASE 2025, handoff structuré = précision + responsabilité).
3. https://dev.to/mudassirworks/why-rate-limits-kill-your-ai-agents-in-production-and-the-patterns-that-actually-work-20n6 — Rate limits kill AI agents in prod (backoff+jitter, respect Retry-After, fallback chain, degraded mode).
4. https://medium.com/@Modexa/when-rate-limits-hit-agents-melt-down-62543e2ab515 — When Rate Limits Hit, Agents Melt Down (backoff, floor, degraded mode, ne pas absorber l’erreur silencieusement).
5. https://agent8.org/en/blog/ai-agent-system-resilience-strategy — Resilient AI Agent Orchestration (rate limits TPM, chaîne de pensée = risque d’amplification, circuit breaker).

Synthèse (1 phrase) : Une traçabilité performative type FIPA (acte explicite + ID + état terminal) et une gestion d’incidents “fail-safe” (backoff/fallback explicite, pas de silence, escalade) réduisent les boucles, les pertes d’ordres et les melt-downs sur rate-limit — cohérent avec R24/R23 et avec la leçon “COORD1 model explicite TOUJOURS”.

## Implications MidasERP (RSI2)

- Conserver le bus append-only mais **normaliser** le format (un seul schéma machine-lisible) pour que doctor/ack/automation puissent vérifier réellement.
- Rendre les health checks **probants** (vérifier réellement les timers/process, pas une constante “ok”).
- Graver les incidents modèles du jour (contributor-free timeouts, flint quota, Nemotron 429 ×3, iceman-free validé) dans le log + master-directives, avec la chaîne officielle et la règle “model explicite TOUJOURS”.
- Traiter la corruption NUL/UTF-16 du log comme incident de données (constat + remédiation contrôlée hors RSI2 destructive).
