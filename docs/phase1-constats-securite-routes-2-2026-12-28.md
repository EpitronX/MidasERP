# Constats sécurité routes (lot 2) — 2026-12-28

## À risque / à valider
- `src/app/api/store/modules/[slug]/activer/route.ts` : POST public, **aucune auth/RBAC**. Active un module gratuit pour un `sousDomaine` fourni dans le corps (lookup déploiement puis upsert abonnement). Risque d'activation non autorisée si sous-domaine connu.
- `src/app/api/sav/tickets/route.ts` : GET avec `clientId` (branche conteneur) sans auth/RBAC visible; POST sans auth/RBAC visible (confiance réseau interne selon commentaire), validation Zod OK.
- `src/app/api/sav/tickets/[id]/messages/route.ts` : si `clientId` fourni, pas de RBAC session; garde uniquement `ticket.clientId === body.clientId` (clientId fourni par appelant). Branche sans clientId = RBAC écriture.

## Conformes
- `src/app/api/parametres-api/cles/route.ts` : RBAC lecture/écriture, Zod sans clientId, contrôle scopes, proxy registre 503.
- `src/app/api/store/modules/route.ts` : GET public catalogue filtré approuvé; POST public avec Zod+charte+slug unique, statuts forcés soumis/en_revue (pas de publication directe).

## Inexistants (vérifiés)
`api/rgpd/*`, `api/parametres-api/jetons/route.ts`, `api/public/v1/questionnaires/route.ts`, `api/public/v1/reservations/route.ts`, `api/public/v1/stock/route.ts`, `api/public/v1/disponibilites/route.ts`, `api/feedback/route.ts`.
Rien d'autre.
