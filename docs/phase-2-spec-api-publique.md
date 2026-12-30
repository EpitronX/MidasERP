# Spécification — API publique (/api/public/*)

## Authentification
- Auth Bearer sans session.
- Jeton Ed25519 vérifié localement.
- Contrôle clientId === CLIENT_ID.
- Scopes fermés (table:droit) dans src/lib/api-publique-scopes.ts.

## Documentation OpenAPI
- Servi par /api/public/docs.
- Généré depuis zod v4 (z.toJSONSchema).

## Rôles et scopes
- scopes : table:droit (ex. billets:lecture, cotisations:écriture).
- Pas de session, pas de cookie.

---
Statut : À faire