# Constats sécurité routes — 2026-12-28 (lecture seule)

## Points à corriger (GO requis avant code)
- `src/app/api/brevo/reserver-envoi/route.ts` : garde clé interne manuelle (`process.env.BREVO_QUOTA_CLE_INTERNE` + comparaison `!==`, erreur 500 qui nomme la variable). Incohérent avec `refuserSiCleInterneInvalide` (timing-safe, 503 générique). À aligner.
- `src/app/api/stripe/webhook/route.ts` : signature Stripe OK, mais idempotence incomplète (pas de dédup par `event.id`; `invoice.paid` peut insérer des revenus dupliqués; `subscription.deleted` réécrit `dateFin`).

## Points à valider (design/registre)
- `src/app/api/licence/verifier/route.ts` : GET public sans auth, expose statut/palier/options/dateFin pour tout `clientId` fourni (oracle existence 404/200).
- `src/app/api/sav/quota/route.ts` : GET sans auth visible, `clientId` en query.
- `src/app/api/webhooks/dispatch/route.ts` : secret partagé `x-webhooks-dispatch-secret` (503 si absent, 401 si invalide), pas de rate-limit; dépend de `secretDispatchValide`.

## Conformes / attendus
- `auth/login` : Zod, rate-limit, hash factice anti-timing, message unique, cookie session.
- `auth/logout` : POST supprime cookie session.
- `parametres-api/cles/[id]` : RBAC suppression puis proxy registre.
- `pages-publiques/[id]/renouveler` : RBAC écriture, Stripe Checkout ou renouvellement immédiat selon config.
- `/api/moi/*` et `utilisateurs/mentionnables` : session requise, scope utilisateur/champs minimaux.
