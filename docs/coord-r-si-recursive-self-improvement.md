# RSI — Recursive Self-Improvement (MidasERP)

> Restauré le 2026-12-29. Méthode d'amélioration récursive appliquée à la coordination (COORD1, enfants) et aux audits P1.

## Sous-principe
Chaque cycle terminal doit produire un artefact durable (doc/commit/log) qui enrichit le cycle suivant. Rien ne se perd dans la conscience — tout se conserve dans le repo.

## Cycle RSI (6 phases)
| Phase | Action | Sortie |
|---|---|---|
| Observer | Surveiller l'état : RAM gate, locks, fichiers conflictuels, 429/quota, rapports enfants | État mesuré |
| Mesurer | Métriques obj : commits, tests, erreurs, smoke par audit | Valeur chiffrée |
| Constater | Cause racine factuelle de chaque échec (ex. canal qwen cassé 3/3 → suspendu ; 429 avec 3 agents simultanés → stagger ; import mort 0b3857c → supprimé) | Cause nommée |
| Correction | Règle d'action patchée et écrite (doc, discipline, ou refactor ciblé) | Artefact de correction |
| Validation | QA séquentielle (lint → test → tsc → build) avant tout commit code ; commits atomiques ; push fast-forward | Gate vert |
| Consigner | Ligne log (FIX/DONE/ALERTE/REJET), mise à jour registry + etat-courant | Traçabilité |
| Répéter | Le cycle suivant commence avec ce qui a été consigné — jamais avec les mêmes erreurs | Mémoire de process |

## Application concrète (règles)
1. Mesurer avant chaque vague : `wmic FreePhysicalMemory` + git status — 10/6/1 agents selon seuil.
2. Stagger anti-429 : **plafond 10, lancement par cohortes de 2-3, relance au retour background-result**, jamais de burst, aucun thread tué.
3. Micro-sonde canal avant chaque vague (1 tâche minuscule) — bascule : OpenRouter gratuit → payant → Ollama local → agent sans modèle forcé. 3 échecs = suspension.
4. Échec canal (qwen local 3/3) = suspension définitive de ce canal jusqu'à rétrouvaille — jamais de retry aveugle.
5. 1 agent = 1 fichier/module cible. Aucune collision.
6. Chaque cycle terminal produit au minimum 1 commit + 1 ligne log + 1 update registry/etat-courant.
7. Constat P1 non résolu = consigné dans etat-courant avec le plan + non bloquant (ne pas perdre le cycle).

## Déclaration
Ce process remplace tout autre modèle d'amélioration informel : toute fois où le stagger/canal/RAM gate est violé, c'est une régression RSI à consigner et corriger immédiatement (jamais laisser traîner).
