# Constats sécurité routes (lot 6) — 2026-12-28

## Registre / interne
- `api/licence/verifier` GET: aucune auth/signature/RBAC; valide seulement présence `clientId`; retourne statut/palier/dateFin/options. Risque énumération/fuite métadonnées si endpoint exposé (design D13 à confirmer).
- `api/cles-api/[id]` PATCH: garde `refuserSiCleInterneInvalide` OK; Zod `clientId` UUID; update filtré `id+clientId`; 404/204. Pas de verifierDroit (by design interne).

## Conforme
- `api/export-fec` GET: verifierDroit mouvements lecture; validation regex dates AAAA-MM-JJ; pas de contrôle `debut<=fin`; export texte/JSON aperçu.

Rien d'autre.