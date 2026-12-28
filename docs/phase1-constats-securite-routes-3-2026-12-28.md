# Constats sécurité routes (lot 3) — 2026-12-28

## Design conteneur->registre / exposition par clientId (à valider)
- `src/app/api/store/modules/mes-abonnements/route.ts` : GET sans auth/RBAC/session, prend `clientId` query, retourne modules actifs approuvés du client. Risque énumération/fuite si endpoint exposé.
- `src/app/api/sav/tickets/route.ts` : GET avec `clientId` (branche conteneur) sans auth/RBAC visible; POST sans auth/RBAC visible (confiance réseau interne), Zod OK.

## Publics par design
- `src/app/api/store/modules/[slug]/route.ts` : GET public, ne renvoie que module approuvé sinon 404; renvoie objet module complet.
- `src/app/api/public/v1/demandes-amelioration/route.ts` : POST Bearer jeton API publique requis, Zod, pas de contrôle scope (documenté).

## Proxy/RBAC
- `src/app/api/support/tickets/route.ts` : RBAC lecture/écriture, proxy registre, 503 fallback, ne relaie pas clientId navigateur.

## Build
- `npm run build` PASS (exit 0), 2 warnings Turbopack non bloquants (crypto edge trace, fs tracing chatter pièces jointes).
