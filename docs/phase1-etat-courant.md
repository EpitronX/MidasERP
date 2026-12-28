# État courant Phase 1 — 2026-12-28

## Vert
- lint/test/typecheck/build PASS.
- Docs/checks/scripts Phase 1 commités.
- Constats sécurité lots 1-4 + synthèse API v1 commités.

## Risques ouverts (GO code requis)
- `src/app/api/brevo/reserver-envoi/route.ts` : garde clé interne non timing-safe / 500 nommant env (aligner sur `refuserSiCleInterneInvalide`).
- `src/app/api/store/modules/[slug]/activer/route.ts` : POST public sans auth/RBAC.
- `src/app/api/push/abonnement/route.ts` : pas de verifierDroit; DELETE non scopé userId (IDOR potentiel).
- `src/app/api/sav/tickets*` : branches clientId sans auth forte (design à confirmer).
- `src/app/api/store/modules/mes-abonnements/route.ts` : GET par clientId sans auth (design conteneur->registre).

## Décisions en attente
- GO code correctifs sécurité.
- GO CI (npm audit, lockfile, dépendances, format/lint final CI).
- Politique auth endpoints conteneur->registre.

## Règle
- Aucun code métier sans GO explicite; commits atomiques; pas de push.
