# Constats sécurité routes (lot 26) — 2026-12-28

## Conformes
- `api/support/tickets/[id]` GET: verifierDroit tickets lecture, proxy registre; 503 confond introuvable/injoignable.
- `api/contacts/[id]/export` GET: verifierDroit contacts lecture, export RGPD portabilité (contact + adhésions/consentements/échanges/billets) sans redaction.
- `api/contacts/import` POST: verifierDroit contacts ecriture (aperçu et confirmation `?confirmer=1`), parse CSV + validation Zod par ligne, création auditée + enregistrement consentement. Pas de limite taille/nombre lignes visible.
- `api/questionnaires/[id]/statistiques` GET: verifierDroit questionnaires lecture, agrégats uniquement (pas de coordonnées individuelles).

## Public / mixte
- `api/questionnaires/[id]/reponses` POST: public (sans session), gated par questionnaire publié + `accesPublic`, Zod + contrôle champs obligatoires, anti-spam/rate-limit absent. GET: verifierDroit questionnaires lecture, retourne toutes réponses sans pagination.
