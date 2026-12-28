# Constats sécurité routes (lot 8) — 2026-12-28

## Conformes
- `api/utilisateurs/[id]` PATCH/DELETE: verifierDroit ecriture/suppression, Zod+version PATCH, anti auto-suppression, anti retrait dernier admin actif, editeur masqué 404, hash mdp si fourni, retour colonnes publiques only, 409 unicité.
- `api/evenements/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit + RLS responsable (404 masqué), PATCH Zod+version+modifierAvecAudit; DELETE via supprimerParId.
- `api/contacts` GET/POST: verifierDroit, GET clauseResponsable, POST Zod + plafond annuaire (409) + consentement explicite défaut false + enregistrement + creerAvecAudit.
- `api/contacts/[id]` PATCH: verifierDroit écriture, Zod+version, clauseResponsable+modifierAvecAudit, enregistre consentement; DELETE via supprimerParId.
- `api/paiements` GET/POST: verifierDroit lecture/ecriture, POST Zod+creerAvecAudit+notif WhatsApp si facture manquante; GET sans pagination.

## Inexistants
- `api/factures/route.ts`.

Rien d'autre.