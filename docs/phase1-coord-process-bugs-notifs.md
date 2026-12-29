# Process coordination Phase 1 — Gestion des bugs & Notifications écrites

> Restauré le 2026-12-29 après compactage. Source de vérité COORD1. S'applique à tous les coordinateurs enfants.

## 1. Cycle de gestion des bugs (B1–B7)

| Étape | Action | Sortie |
|---|---|---|
| B1 | Constat : signalement factuel (fichier, ligne, comportement observé vs attendu) | Ligne BUG dans le log |
| B2 | Reproduction minimale : 1 cas de test ou commande reproduisant le bug | Preuve dans le rapport |
| B3 | Classification : P1 (bloquant livraison/sécurité), P2 (dégradation silencieuse), P3 (cosmétique) | Priorité notée |
| B4 | Fix minimal scoped : 1 fichier cible, 1 agent, pas de refactor incident | Diff unifié |
| B5 | QA séquentielle : lint → test → tsc → build, arrêt au premier échec | Statut par étape |
| B6 | Commit atomique : message préfixé `fix:`, 1 fichier par commit, jamais main, jamais force push | SHA |
| B7 | Consignation : ligne FIX dans le log + mise à jour docs/phase1-etat-courant.md | Traçabilité |

Interdits : fix sans B2, fix multi-fichiers non validé, retry aveugle (3 échecs d'un canal = canal suspendu).

## 2. Notifications écrites (append-only)

Tous les événements de coordination sont des lignes dans docs/phase1-coord-log.md, format :
`<TYPE> | <ISO8601> | <id> | <cible> | <détail> | <statut>`

Types autorisés :
- CONNECT : enregistrement d'un coordinateur
- ACK COORD1 : confirmation COORD1 (sans elle, mission non validée)
- BUG : constat B1 (inclure classification B3 si disponible)
- FIX : fin B6 (inclure SHA)
- DONE : tâche terminée et prouvée
- ALERTE : incident bloquant (canal épuisé, RAM < 1 300 000 KB, violation de lock)

Règles :
- Append-only : jamais réécrire une ligne existante.
- Heartbeat : docs/phase1-heartbeat-<id>.md mis à jour à chaque prise de tâche.
- Question d'un enfant : jamais posée à l'utilisateur ; écrite dans docs/phase1-coord-<id>-report.md, section « Questions pour COORD1 » (contexte factuel + options + recommandation + impact), puis poursuivre sur du sûr.

## 3. Sonde de canal (leçon 2026-12-29)

Avant toute vague d'agents, tester le canal d'exécution avec 1 micro-tâche (ex. une commande wmic). Si la sonde échoue : basculer de canal (OpenRouter gratuit → payant → Ollama local → agent sans modèle forcé), sans relancer la vague. 3 échecs consécutifs d'un canal = suspension.
