# Orchestration / cadence — audit 2026-12-28

## Failles observées
- Contexte modèle gonflé par résultats d'agents inline -> mitigation: persister constats en docs lot, garder réponses courtes.
- Trop d'agents sur même provider peut créer 429/quota -> mitigation: vagues, relancer sur retour background-result, pas de burst.
- Risque doublon fichier -> règle: 1 agent par fichier cible.
- Tracker JSON utile mais manuel -> mettre à jour à chaque lot.

## Protocole cadence
1. Check mémoire/ressource avant lot (wmic si local/Ollama; quota si cloud).
2. Lancer 5-15 agents lecture seule sur fichiers distincts.
3. À chaque retour: consolider en doc lot + commit atomique.
4. Relancer immédiatement nouveaux agents sur slots libres (jamais interrompre un thread actif).
5. QA (lint/test/typecheck/build) après lots code/config.

## État
- Lint/tests/typecheck/build PASS (dernier passage).
- Audits sécurité routes en cours; constats lots 1-4 commités.
- Aucune modif code métier sans GO explicite.
