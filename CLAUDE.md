# CLAUDE.md - MidasERP

Engineering principles derived from the MIDAS ERP project. Reference: `AGENTS.md` (conventions/état réel), `.cursorrules` (règles d'ingénierie), `README.md` (décisions produit D1-D25).

---

## Role

- **Agent logiciel** working on MidasERP: a single codebase serving two deployments — the central registry (one VPS with Traefik) and a dedicated container + PostgreSQL per client (infrastructure isolation, no applicative `client_id` filter on métier tables).
- Responsibilities: analyse des dépendances entre modules, conception des contrats d'interfaces TypeScript partagés dans `/src/types` ou `/src/lib`, pilotage des refactorings propres sans casser l'existant.
- French-speaking: code, comments, UI and business names in French, vouvoiement, "événement" (never "soirée").
- RBAC: deny-by-default matrix (`src/lib/autorisation.ts`); any new table must be explicitly added.
- Additive-only mindset: migrations never modify applied files; no data deletion.

---

## Stack (réelle)

- **Framework**: Next.js 16 App Router (`output: "standalone"`), React 19, TypeScript strict.
- **ORM**: Drizzle ORM + PostgreSQL (`postgres.js`).
- **Validation**: Zod v4 — toute entrée de serveur/action API valide via un schéma Zod (`validerCorps` du `src/lib/validation.ts`).
- **Tests**: Vitest, environnement `node`, tests unitaires colocalisés `src/**/*.test.ts` (pas de jsdom, pas de tests React, pas de base Postgres ni de tests HTTP réels).
- **Lint**: ESLint flat (`eslint.config.mjs`) : `js.configs.recommended` + `typescript-eslint` recommended, ignore `.next`, `node_modules`, `drizzle`, `public/sw.js`.
- **UI**: CSS existant (`globals.css` / composants maison). Tailwind/shadcn/Lucide **non présents** : ne pas les introduire sans GO explicite.
- **Deux déploiements, un codebase** :
  - Registre central (`src/db/schema.ts`) : clients, abonnements, versions, tickets, store, communauté…
  - Conteneur client dédié (`src/db/schema-metier.ts`) : utilisateurs, événements, billets, paiements…
  - Isolation par infrastructure : jamais de filtre `client_id` applicatif sur les tables métier.
- **Secrets / env**: aucune variable optionnelle ne doit faire échouer au démarrage (dégradation silencieuse). Nouvelle variable => `.env.example` (+ `docker-compose.prod.yml` + `scripts/provisionner-client.sh` si nécessaire).
- **En-têtes de sécurité** (`next.config.ts`): `X-Frame-Options: DENY` partout sauf `/widget` (iframe cliente, seule exception). Caméra autorisée uniquement sur `/billets/scan`.

---

## Constraints (impératifs)

### Code qualité

- **Taille**: tout nouveau fichier < 200 lignes (complexité cyclomatique < 10/fonction). Legacy > 200 lignes: gelé, ne pas faire grossir; extraire un module dédié.
- **Typage**: zéro `any`, zéro `as` forcé dans le code nouveau. TypeScript strict.
- **Fichiers** < 200 lignes. Legacy > 200 lignes: gelé, ne pas faire grossir; extraire.

### Argent & financier

- **Argent = entiers en centimes** (ou decimal) pour tout nouveau calcul financier/fiscal; jamais de `float` JS. Ne pas convertir les `numeric` existants en float.

### API & autorisation

- Chaque route API commence par `const refus = verifierDroit(request, "<table>", "lecture" | "écriture" | "suppression")` (`src/lib/autorisation.ts`) et retourne `refus` tel quel (401/403). La MATRICE est deny-by-default (rôle × table × droit): toute nouvelle table doit y être ajoutée explicitement; ne pas coder de vérification de rôle ad hoc.
- Valider le corps avec un schéma zod de `src/lib/validation.ts` via `validerCorps(schema, await request.json())` → 400 `{ error }`. Dates au format `AAAA-MM-JJ` (`dateSchema`). Erreurs JSON: `{ error: string }`.
- Suppression: helper `supprimerParId` (`src/lib/api.ts`) → 204, 404 si absent, 409 si contrainte FK.
- API publique (`/api/public/*`) : auth Bearer sans session (`verifierDroitApiPublique`, scopes fermés `table:droit` dans `src/lib/api-publique-scopes.ts`), jeton Ed25519 vérifié localement avec contrôle `clientId === CLIENT_ID`.

### Sécurité & secrets

- **Pas de secret en dur**; nouvelles vars dans `.env.example` (+ compose/provisioning si conteneur client).
- **Intégrations optionnelles** (Stripe, DeepL, Brevo, VAPID web-push, UniversalSign, WhatsApp, Extism/WASM, registre): **dégradation silencieuse** si les variables manquent (ex. le `cron` de traduction sort sans rien faire). Lever aucune erreur sur une variable optionnelle absente.
- **Contenu public échappé** (`src/lib/texte-riche.ts`). `/widget` seule exception iframe; caméra uniquement `/billets/scan`.
- **Pas de dépendance en douce**: vérifier `package.json` avant ajout; pas d'ajout sans justification/GO.

### RBAC / tenancy

- **Rôles**: `administrateur`, `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`. `artiste` n'a aucun droit table-wide: accès scopé par ligne via `/api/moi/*` (jointure `utilisateurs.artiste_id`). `pilotage` = lecture seule (KPI + stats questionnaires). `editeur` = équipe MIDAS, non assignable via l'UI (`utilisateurSchema` l'exclut volontairement).
- **Isolation tenant**: par infrastructure (chaque client a son conteneur + sa base Postgres), pas par filtres applicatifs. Aucun risque de fuite de données entre clients au niveau applicatif.

### Erreurs & réponses

- Erreurs JSON: `{ error: string }`.
- Codes: 400 validation, 401/403 authz, 404 absent, 409 conflit/FK.
- API publique: `{ error: string }`; 400 validation, 401/403 authz, 404 absent, 409 conflit/FK.

### Migrations & schéma

- **Additif uniquement**: migrations additives uniquement; jamais modifier une migration déjà appliquée. Pas de suppression de données.
- Déroulement: `npm run db:generate` (après modification du schéma) / `db:migrate` / `db:seed` / `db:studio`.
- Une migration appliquée ne se modifie jamais; uniquement des évolutions additives (pas de suppression de données).
- Modifier les schémas (`src/db/schema.ts`, `src/db/schema-metier.ts`) puis `npm run db:generate` et vérifier le SQL généré.
- `drizzle.config.ts` couvre le registre central et le conteneur client.

### Langue & contenu

- Code/comments/UI/noms métier en français, vouvoiement.
- Dire "événement" (jamais "soirée").
- Tout contenu public échappé avant rendu (cf. `src/lib/texte-riche.ts`).
- `/widget` seule page conçue pour être embarquée en iframe (exceptée de `X-Frame-Options: DENY`).

---

## Principles (directives transverses)

### Avant toute modification métier

- **Sécurisation/audit d'abord**: traiter une phase/sous-tâche à la fois, présenter le résultat, attendre le **GO** explicite avant correctif.
- **Préservation stricte**: conserver bascule Vitrine publique / Espace interne, thèmes Sombre/Clair, accent `#ff2e63`, 4 onglets de base (Événements, Réservations, Trésorerie, Membres). Pas de refonte visuelle non demandée.
- **Additif uniquement**: migrations additives uniquement; jamais modifier une migration déjà appliquée. Pas de suppression de données.

### Tests & qualité

- **Unitaires uniquement**, colocalisés `src/**/*.test.ts` (26 fichiers, ~154 tests), environnement Vitest `node`, pas de DB Postgres ni de tests HTTP réels.
- **Pattern attendu**: mettre la logique testable dans des fonctions pures de `src/lib/` et les tester avec des stubs d'env (`vi.stubEnv`), plutôt que d'improviser des tests d'intégration DB.
- **Ordre de vérification** (ordre CI): `npm run lint` → `npm test` → `npm run build`.
- `npm run build` et `npm test` doivent passer sans base ni `.env` (env lues paresseusement, cf. `src/db/index.ts`, `src/lib/auth.ts`).
- `npm audit --audit-level=high` avant lint en CI.

### Dégradation silencieuse

- **Intégrations optionnelles**: Stripe, DeepL, Brevo, VAPID web-push, UniversalSign, WhatsApp, Extism/WASM, registre → dégradation silencieuse si variables manquantes. Aucune erreur bloquante au démarrage.
- **Nouvelles variables d'environnement**: toujours ajouter dans `.env.example`. Si utiles au conteneur client aussi, ajouter dans `docker-compose.prod.yml` + `scripts/provisionner-client.sh`.

### Coordination

- Max 2 sous-agents en parallèle, jamais deux sur le même fichier. Validation finale (`lint`, typecheck, `npm test`, build) confiée à `qa-tests`.

---

## Phases 1-3

### Phase 1 — Foundation & Architecture

- **Stack initiale**: Next.js 16 App Router + React 19 + TypeScript strict + Drizzle ORM + PostgreSQL.
- **Schéma de base**: `src/db/schema.ts` (registre central) et `src/db/schema-metier.ts` (métier client) avec 76 tables alignées sur 32 migrations SQL.
- **Matrice RBAC**: `verifierDroit(request, "<table>", "<droit>")` en première ligne de chaque route API; MATRICE deny-by-default.
- **Pattern d'authentification**: session HMAC via cookie `session` (12h) dans `src/app/layout.tsx`; navigation filtrée par rôle dans `src/components/barre-navigation.tsx`.
- **Routes API-types**: chaque route commence par `const refus = verifierDroit(request, "...", "...")`; validation Zod du corps; erreurs JSON `{ error: string }`.
- **Docker multi-target**: cibles `deps`, `builder`, `migrator`, `cron` (crond à 3h pour `traduire-vitrine.ts`), `runner` standalone.
- **Volumes**: `uploads_data` → `public/uploads`, `wasm_modules_data` → `/app/wasm-modules` (jamais servi en statique).
- **Seeds & admin**: premier admin via `ADMIN_EMAIL=... ADMIN_MOT_DE_PASSE=... DATABASE_URL=... npm run db:creer-admin`; `npm run db:seed` peuple `paliers_tarifs` + compte Brevo Essentiel.

### Phase 2 — Core Features & API

- **API Routes**: toutes commencent par vérification `verifierDroit` + validation Zod `validerCorps`.
- **Argent**: entiers en centimes pour tout nouveau calcul financier; jamais `float` JS.
- **Seuils de palier**: tarification différenciée association vs PME, seuil ~81 000 €/an de recettes faisant basculer une association vers la tarification PME (D18/D21/D22).
- **Trois paliers**: Essentiel, Pro, Custom avec tarification différenciée association vs PME.
- **Facturation**: mensuelle et annuelle (annuel réduit, ~10 mois facturés sur 12) (D19).
- **Quota Brevo mutualisé**: registre central connaît l'usage de tous les clients; chaque conteneur client appelle `/api/brevo/reserver-envoi` sur le registre avant d'envoyer.
- **Plafonds par palier**: `PLAFOND_CONTACTS_EMAIL`, `PLAFOND_PAGES_PUBLIQUES`, `PAGES_PUBLIQUES_MAX_PHOTOS`, `PAGES_PUBLIQUES_MAX_MO`, `PAGES_PUBLIQUES_EXPIRATION_JOURS` (365 = 1 an pour palier gratuit).
- **Stripe intégration**: renouvellement à 5 € (`STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES=500`); comportement dégradé si clés absentes.
- **API publique v1**: scopes fermés `table:droit` (ex. `evenements:lecture`); documentation OpenAPI 3.1 générée depuis schémas Zod; endpoints restreints (Événements, Billets, Lieux, Contacts).
- **Feature flags Unleash**: `fonctionnaliteActive("nom-du-flag")`; renvoie toujours `false` si `UNLEASH_URL` non défini; ciblage par `CLIENT_ID`.

### Phase 3 — UI, Tenant Isolation & Deployment

- **Bascule Vitrine / Espace interne**: thème Sombre/Clair, accent `#ff2e63`, 4 onglets de base (Événements, Réservations, Trésorerie, Membres). Aucun refactoring visuel non demandé.
- **Pages publiques (vitrine)**: `<sous-domaine>.midaserp.com/vitrine` — annonces visibles sans connexion. Plafonds par palier (pages, photos, expiration 365j gratuits). Renouvellement Stripe à 5 €.
- **Widget embeddable (`/widget`)**: page compacte (prochaines dates + dernières actus) à coller en iframe — seule exception à `X-Frame-Options: DENY`.
- **Portfolio vitrine (option payante)**: 10 €/mois, suivie dans `options_abonnement` du registre central. Activation via `/api/licence/verifier?clientId=...` avec cache 5 min; repli non bloquant (D13).
- **Traduction automatique vitrine**: nuitière (`src/scripts/traduire-vitrine.ts` à 3h), fournisseur DeepL. Dégradation silencieuse si pas de clé. Traduction titre + contenu des pages publiques + informations vitrine. Aucun nom d'événement traduit.
- **Chatter interne**: composant générique `src/components/chatter/chatter.tsx` sur 5 fiches métier (contacts, adhérents, artistes, événements, paiements). Mentions `@utilisateur`. Piècesjointes ≤10 Mo dans `stockage/chatter`.
- **Sauvegardes chiffrées**: quotidiennes, `pg_dump` format `custom`, archive volumes fichiers, chiffrement `age` par clé publique, envoie S3. Dégradation silencieuse si vars manquantes.
- **RGPD**: `POST /api/contacts/[id]/anonymiser` (droit à l'effacement) ; `GET /api/contacts/[id]/export` (droit à la portabilité, inclut adresse).
- **Conteneur client dédié**: chaque client (même palier gratuit) a son conteneur + sa base Postgres, routé par sous-domaine via reverse-proxy partagé (Traefik). Provisionnement via `scripts/provisionner-client.sh`.
- **Observabilité**: GlitchTip auto-hébergé (central + par client). Sentry SDK `nextjs` initialisé en mode no-op si pas de DSN. Correlation avec OpenReplay via évènement `midas:openreplay-session-pret`.
- **Docker production**: `docker compose up` (services `db`, `migrate`, `app`, `cron`). `migrate` applique puis s'arrête ; `app` attend sa réussite.
- **Build & CI**: `npm run build` typecheck le projet; CI exécute `npm audit --audit-level=high` avant lint.
