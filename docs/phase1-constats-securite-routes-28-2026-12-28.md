# Constats sécurité routes (lot 28) — 2026-12-28

## Sensibles / à valider
- `api/documents/[id]/signature` POST: verifierDroit documents ecriture + gates `gedActive`/`universignConfigure`; vérifie document non retiré et `statutSignature == brouillon`; valide corps Zod. Mais update DB non conditionné sur statut (race possible) et erreurs prestataire peuvent remonter en 502 avec message.
- `api/chatter/[id]/pieces-jointes` POST: existence message vérifiée avant RBAC (fuite existence possible), puis verifierDroit ecriture via `tableDroitPour(entiteType)`; validation fichier (instance, MIME whitelist, taille max), nom disque UUID, stockage local `uploads/chatter`.

Rien d'autre.