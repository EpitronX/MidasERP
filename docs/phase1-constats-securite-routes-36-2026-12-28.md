# Constats sécurité routes (lot 36) — 2026-12-28

## Conformes / cadrées
- `api/contacts/export` GET: verifierDroit contacts lecture + filtre de portée `clauseResponsable(obtenirSession, contacts.responsableId)`, export CSV 4 colonnes; pas de params/body/schéma.

## Sensibles / à valider
- `api/modules` GET: verifierDroit modules lecture; retourne tous les modules (sans pagination/filtre) avec auteur nom/email + version `en_revue` (`capacitesDemandees`). Exposition `auteurEmail` à confirmer selon besoin.
- `api/pages-publiques/[id]/renouveler` POST: verifierDroit pagesPubliques ecriture; pas de body/validation. Si Stripe configuré+montant: crée session Checkout `payment` (metadata `pagePubliqueId`, URLs construites depuis header `Host`) et retourne URL (prolongation confirmée par webhook). Sinon renouvellement immédiat (`expireLe`). Pas de try/catch/idempotence visible.

Rien d'autre.