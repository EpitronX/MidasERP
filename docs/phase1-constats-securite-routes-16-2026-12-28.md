# Constats sécurité routes (lot 16) — 2026-12-28

## Session-only / ad hoc (à valider selon convention)
- `api/utilisateurs/mentionnables` GET: session requise, pas verifierDroit (by design), expose id+nom utilisateurs actifs non editeur.
- `api/chatter/mentions` GET: session requise, scopé userId, pas verifierDroit.
- `api/chatter/mentions/non-lues` GET: session requise, scopé userId.
- `api/chatter/mentions/[id]/lu` POST: session requise, update scopé userId+id, pas verifierDroit.
- `api/moi/evenements` GET: session+role artiste ad hoc, scopé artisteId.
- `api/contacts/[id]/anonymiser` POST: session+role administrateur manuel, pas verifierDroit, anonymisation RGPD + consentement false.
- `api/billets/[id]/entree` POST: session + estAutorise manuel (billets/ecriture), anti double-scan logique non atomique DB.

## Public / design
- `api/auth/logout` POST: supprime cookie session, pas de contrôle auth.
- `api/store/guideline` GET: public lecture seule.

## Risque / à confirmer
- `api/sav/quota` GET: aucune auth/RBAC, clientId query seul; exposition quota par énumération clientId.
