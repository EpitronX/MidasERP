# Constats sécurité routes (lot 33) — 2026-12-28

## API publique v1 (cadrées)
- `api/public/v1/billets` GET/POST: verifierDroitApiV1 lecture/ecriture, query allowlist (tri/champs) + curseur validé, POST JSON protégé + Zod + insert whitelist + webhook `billets.cree`.
- `api/public/v1/contacts` GET: verifierDroitApiV1 lecture seule, allowlists tri/champs, curseur date validé, projection champs (RGPD).
- `api/public/v1/evenements` GET/POST: verifierDroitApiV1 lecture/ecriture, allowlists, POST JSON protégé + Zod + insert whitelist + webhook `evenements.cree`.
- `api/public/v1/lieux` GET: verifierDroitApiV1 lecture seule, allowlists, curseur date validé si tri `createdAt`, projection champs.

## Support / demandes
- `api/support/tickets/[id]/messages` POST: verifierDroit tickets ecriture + Zod (`contenu`), auteur résolu via session/DB, envoi registre; pas de contrôle ownership ticket visible dans la route; 503 si registre indisponible.
- `api/public/demandes-amelioration` GET/POST: pattern ad hoc (pas verifierDroit). GET session+`estAutorise` lecture sinon 403. POST valide corps avant auth; session+ecriture => interne, sinon jeton API requis (401) accepté quel que soit scope (`origine=api`, `utilisateurId` null), insert whitelist; notif best-effort.
