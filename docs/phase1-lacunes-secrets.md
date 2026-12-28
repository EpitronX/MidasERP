# Phase 1 — Lacunes d'injection des secrets (constat factuel)

Vérification du 28/12/2026 sur l'état courant du dépôt (fichiers lus :
`.env.example`, `docker-compose.yml`, `docker-compose.prod.yml`,
`infra/docker-compose.yml`, `scripts/provisionner-client.sh`,
`src/lib/env.ts`, README « API publique »).

## État par secret

### `BREVO_QUOTA_CLE_INTERNE` (central-only)

- `.env.example` : présent, documenté « uniquement sur le registre central »
  (l. 10). ✅
- `src/lib/env.ts` : déclaré (l. 61). ✅
- Consommation : `src/app/api/brevo/reserver-envoi/route.ts` (route registre).
- `docker-compose*.yml` : **absent de tous les fichiers compose du dépôt**, y
  compris `infra/docker-compose.yml` (qui ne déploie que Traefik + Unleash).
  Aucun manifeste de déploiement du registre central n'existe dans le dépôt :
  le secret n'est donc injecté nulle part tel que câblé. ⚠️ Lacune réelle,
  déjà signalée dans le README (section « API publique », « Lacune
  préexistante »), mais qui concerne ici l'absence de compose registre, pas
  les fichiers clients.
- `provisionner-client.sh` : absent — **correct** (ne doit jamais atteindre un
  conteneur client ; à conserver tel quel).

### `WEBHOOKS_DISPATCH_SECRET`

- `.env.example` : présent (l. 47, optionnel, dispatch HTTP → 503 sans
  valeur). ✅
- `src/lib/env.ts` : déclaré (l. 39). ✅
- `docker-compose.yml` : injecté dans `app` (l. 78) **et** `cron` (l. 134). ✅
- `docker-compose.prod.yml` : non redéclaré, mais la surcouche prod s'emploie
  avec le fichier de base (`-f docker-compose.yml -f docker-compose.prod.yml`),
  donc la variable transite via l'interpolation du fichier de base. OK.
- `scripts/provisionner-client.sh` : **absent de la liste explicite de
  variables exportées** (l. 58–84). Il ne transite que si la variable est
  exportée dans l'environnement de l'hôte ou présente dans le `.env` du dépôt
  au moment de l'appel — incohérence mineure avec les autres secrets
  optionnels (Stripe, Sentry…) qui y sont tous whitelistés. ⚠️ À ajouter pour
  alignement.

### `API_PUBLIQUE_CLE_PRIVEE` (central-only, jamais sur un client)

- `.env.example` : présent, documenté « uniquement sur le registre central,
  jamais sur un conteneur client » (l. 32–36). ✅
- `src/lib/env.ts` : déclaré (l. 37). ✅
- Consommation : `src/lib/jeton-api-publique.ts` (signature des jetons, côté
  registre).
- Fichiers compose clients et `provisionner-client.sh` : **absents — c'est
  intentionnel et correct**. Ne pas ajouter : le README (l. 503–506) présente
  cette absence comme une lacune « par cohérence », alors que l'injection en
  client serait une faute de sécurité. La lacune réelle est la même que pour
  `BREVO_QUOTA_CLE_INTERNE` : aucun manifeste registre dans le dépôt.

### Constat annexe : paragraphe du README obsolète

Le README (l. 498–506) affirme que `STRIPE_WEBHOOK_SECRET` « ne sont déclarés
dans aucun des fichiers `docker-compose*.yml` » : **faux aujourd'hui** —
`STRIPE_WEBHOOK_SECRET` est injecté par `docker-compose.prod.yml` (l. 28) et
whitelisé par `provisionner-client.sh` (l. 32). Le paragraphe devrait être mis
à jour (hors périmètre de ce document).

## Recommandations d'alignement (sans toucher aux fichiers clients pour les
secrets central-only)

1. Ajouter un manifeste de déploiement du registre central (ou documenter
   explicitement hors dépôt) injectant `BREVO_QUOTA_CLE_INTERNE`,
   `API_PUBLIQUE_CLE_PRIVEE`, `CLES_API_CLE_INTERNE` et
   `STRIPE_WEBHOOK_SECRET` côté registre.
2. Ajouter `WEBHOOKS_DISPATCH_SECRET` à la liste exportée de
   `scripts/provisionner-client.sh` (pattern `${WEBHOOKS_DISPATCH_SECRET:-}`
   déjà utilisé dans `docker-compose.yml`).
3. Ne **pas** injecter `API_PUBLIQUE_CLE_PRIVEE` ni
   `BREVO_QUOTA_CLE_INTERNE` dans `docker-compose.yml`,
   `docker-compose.prod.yml` ni `provisionner-client.sh` (statut
   central-only ; l'absence actuelle y est conforme).
4. Mettre à jour le paragraphe « Lacune préexistante » du README (obsolète
   pour `STRIPE_WEBHOOK_SECRET`).
5. `src/lib/env.ts` : déjà aligné (les trois secrets y sont déclarés) ; rien à
   changer.