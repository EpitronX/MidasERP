# Architecture d'orchestration interne MidasERP — Version appliquée

## Modèle : COORD1 (orchestrateur unique) + Coordinateurs enfants + Sous-agents techniques

## Hiérarchie de pilotage

### COORD1 — Orchestrateur principal (chef de projet)
- Rôle unique et unique détenteur du canal utilisateur
- Attribue les tâches, valide les ACK, maintient le registre et le file de tâches
- Ne pose jamais de question à l'utilisateur via un enfant ; COORD1 seul peut le faire
- Peut lancer des sous-agents techniques directement pour des tâches ponctuelles
- Peut créer et superviser des coordinateurs enfants pour des domaines métiers

### Coordinateurs enfants (COORD-enfant)
- Créés par COORD1 via le protocole DHCP-like (docs/coord-bootstrap.md)
- ID : coord-<YYYYMMDD-HHMMSS>-<rand4>
- Chaque enfant a UN périmètre métier dédié (ex. facturation, store, questionnaires, GED)
- Peut lancer ses propres sous-agents techniques pour exécuter ses tâches
- Ne parle JAMAIS à l'utilisateur directement
- Rapporte uniquement dans docs/coord-<id>-report.md et met à jour docs/coord-tasks.md
- Doit avoir un ACK COORD1 dans docs/coord-log.md avant de considérer sa mission validée

### Sous-agents techniques
- Lancés par COORD1 ou par un coordinateur enfant
- Rôles : qa-tests, db-api, ui-next, biz-logic, devops-sec, ui-next, explore, general, architect
- Cible : 1 fichier/module par agent, jamais 2 sur le même fichier
- Ne posent jamais de question à l'utilisateur
- Rapportent le résultat au coordinateur qui les a lancés

## Règles de coordination (appliquées strictement)

1. **Gate RAM avant chaque vague** : wmic OS get FreePhysicalMemory /Value
   - >2 500 000 KB → jusqu'à 15 agents simultanés
   - 1 300 000–2 500 000 KB → 8 agents
   - <1 300 000 KB → 1 seul agent + arrêt Ollama + alerte
2. **Stagger anti-429** : 1 à 2 agents simultanés max, micro-sonde de canal avant chaque vague
3. **1 agent = 1 fichier/module** : jamais deux agents sur le même fichier
4. **QA séquentielle avant tout commit** : lint → test → tsc → build
5. **Commits atomiques** sur la branche de travail courante (jamais main, jamais force push)
6. **Aucune question utilisateur par un enfant** : seule COORD1 peut interroger l'utilisateur

## Cycle de vie d'une tâche

1. COORD1 identifie un besoin dans docs/phase-3-plan-developpement.md ou docs/coord-tasks.md
2. COORD1 crée une tâche A_FAIRE dans docs/coord-tasks.md
3. COORD1 crée un coordinateur enfant (ou réactive un enfant libre) avec un ID coord-<YYYYMMDD-HHMMSS>-<rand4>
4. L'enfant s'enregistre (heartbeat + CONNECT log + ligne registry)
5. COORD1 valide avec ACK COORD1 dans docs/coord-log.md
6. L'enfant exécute, peut lancer ses propres sous-agents techniques
7. L'enfant rapporte dans docs/coord-<id>-report.md et marque FAIT dans docs/coord-tasks.md
8. COORD1 libère le lock et consigne dans docs/coord-log.md (DONE ou ALERTE)

## RSI interne (Recursive Self-Improvement)

Après chaque cycle de travail (vague d'agents ou tâche terminée), COORD1 applique :
- **Observer** : surveiller RAM, locks, fichiers conflictuels, 429/quota, rapports enfants
- **Mesurer** : commits, tests, erreurs, durée par audit
- **Constater** : cause racine de chaque échec
- **Corriger** : patcher le processus, le prompt, ou le code
- **Valider** : QA séquentielle complète
- **Consigner** : ligne log (FIX/DONE/ALERTE/REJET), mise à jour registry + etat-courant
- **Répéter** : le cycle suivant démarre avec ce qui a été consigné

## Fichiers sources de vérité

| Fichier | Rôle |
|---------|------|
| docs/coord-tasks.md | File unique des tâches (source unique de vérité) |
| docs/coord-registry.md | Registre des enfants (ID, statut, mission, lock) |
| docs/coord-log.md | Journal append-only (CONNECT, ACK, FIX, DONE, ALERTE, REJET) |
| docs/coord-bootstrap.md | Procédure d'auto-enregistrement des enfants |
| docs/coord-enfant-prompt.md | Prompt générique envoyé à chaque nouvel enfant |
| docs/coord-process-solid-optimisation.md | Principes SOLID + optimisation des vagues |
| docs/coord-r-si-recursive-self-improvement.md | Processus RSI interne |
| docs/coord-enfant-prompt.md | Prompt de démarrage pour nouvel enfant |

## Règles de qualité absolues

- Aucun enfant ne pose de question à l'utilisateur
- Aucun enfant ne utilise l'outil `question`
- Aucun enfant ne touche aux zones verrouillées (contacts/documents RGPD, lot30)
- Aucun agent ne travaille sur le même fichier qu'un autre simultanément
- QA séquentielle obligatoire avant tout commit de code
- Commits atomiques, jamais sur main, jamais force push

---
Statut : En vigueur
Dernière mise à jour : 2026-12-30