# Phase 1 RBAC Matrice

- **Deny-by-default** : `verifierDroit` refuse par défaut. Toute nouvelle table doit être déclarée explicitement dans la matrice ; pas de vérification de rôle ad hoc.
- **Rôles** : administrateur, gestionnaire, mc, artiste, pilotage, editeur.
- **Artiste** : droits scoped par ligne uniquement via `/api/moi/*` (jointure `utilisateurs.artiste_id`). Aucun droit table-wide.
- **Pilotage** : lecture seule (KPI + stats questionnaires).
- **Éditeur** : équipe MIDAS, non assignable via l'UI (exclu volontairement de `utilisateurSchema`).
- **Proxy** : appels non bloquants vers le registre (fallback cache, valeur par défaut, 404/403 si registre absent/configuré).
