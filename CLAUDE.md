# CLAUDE.md - MidasERP

Instructions pour tout agent travaillant sur ce depot. Voir aussi `@AGENTS.md` (etat reel et conventions du depot) et `.cursorrules` (principes d'ingenierie). En cas de doute, le code et les scripts font foi.

## Mission

MIDAS ERP est un ERP open-source, auto-hebergeable et souverain (hebergement UE, zero tracking publicitaire tiers) pour les Auto-entrepreneurs, les Associations (Loi 1901 et Droit local Alsace-Moselle), les PME et les Tiers-lieux (coworking, FabLab, lieux culturels hybrides).

## Regle d'execution n°1

**Execution par phases strictes.** Traiter une phase ou une sous-tache a la fois, presenter le resultat, puis attendre un GO explicite. Ne jamais coder plusieurs lots d'un coup.

**Preservation de l'existant.** Conserver la bascule Vitrine publique / Espace interne, les themes Sombre / Clair, la couleur d'accent `#ff2e63` et les 4 onglets de base (Evenements, Reservations, Tresorerie, Membres). Toute evolution est additive : pas de suppression de donnees, pas de migration appliquee modifiee, pas de refonte visuelle non demandee. L'application vouvoie et dit « evenement », jamais « soiree ».

## Etat reel du depot (verifie le 28/12/2026)

- **Portage qeaxhe & Socle critique acheves** : Journal d'audit immuable (`audit_log` + trigger Postgres), verrouillage optimiste sur 15 tables metier (colonne `version`, HTTP 409 et formulaires), import/export CSV des contacts, filet RBAC centralise dans le proxy, palette de commande (`Ctrl+K` avec `cmdk`), et liens vers la documentation OpenAPI interactive. Maquette de reference Vitrine creative archivee dans `docs/maquettes/vitrine-creative` avec polices et icones auto-hebergees. Tous les tests et le build production passent avec succes.
- Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript strict, Drizzle ORM + `postgres.js`, PostgreSQL, zod v4, Vitest, ESLint flat + Biome, Knip, Husky, Playwright (`e2e/`), Docker Compose.
- 31 migrations dans `drizzle/` (dont la migration 0031).
- Deja presents : ADR `docs/adr/`, validation d'env Zod, `/api/health`, `/api/docs` et `/api/public/docs`, webhooks signes, seed, GED, chatter, prospection, diffusion, notifications, modules WASM, Sentry, OpenReplay, Unleash.
- Pas encore presents (differe) : Tailwind CSS, shadcn/ui, Lucide, fast-check, services d'outils, Documenso, Fider, Redis, NATS, multi-tenant applicatif.

## Principes d'ingenierie (resume, detail dans `.cursorrules`)

1. SOLID et Separation of Concerns : `schema/` (Zod), `repository/` (SQL isole), `service/` (logique pure), `ui/` (affichage). 200 lignes max par fichier, complexite inferieure a 10 par fonction.
2. DRY : un contrat Zod unique, type TS et OpenAPI derives.
3. KISS / YAGNI / Boy Scout : zero code speculatif, code mort et imports inutilises nettoyes a chaque edition.
4. Fail-Fast et typage strict : zero `any`, zero `as` force dans le code nouveau, validation aux frontieres.
5. Functional Core : calculs financiers et fiscaux en fonctions pures, entiers en centimes ou decimal, jamais de `float` JS, property-based testing quand fast-check est ajoute.
6. DDD et Loi de Demeter : nommage metier explicite, pas de SQL direct inter-modules.
7. Outillage : cible Biome + Husky + Knip. ESLint reste en place tant que la bascule Biome n'est pas validee dans une etape dediee.

## Commandes

- Verification complete, dans cet ordre : `npm run lint` puis `npm test` puis `npm run build`. Pas de script `typecheck` : utiliser `npx tsc --noEmit` ou le build.
- Test cible : `npx vitest run src/lib/<fichier>.test.ts -t "nom du test"`.
- Base : `npm run db:generate` (apres modification du schema), `db:migrate`, `db:seed`, `db:seed-demo` (comptes et donnees de demonstration, refuse en production), `db:studio`.
- Qualite : `npm run knip`, `npm run biome:staged` ; le hook pre-commit (Husky + lint-staged) applique Biome, ESLint et les tests lies aux fichiers indexes.
- Webhooks : `npm run webhooks:dispatcher` (script du cron, chaque minute) ou `POST /api/webhooks/dispatch` avec `WEBHOOKS_DISPATCH_SECRET`.
- `npm run build` et `npm test` ne doivent pas exiger de base ni de `.env` (env lues paresseusement).

## Architecture a connaitre

- Deux deploiements sur un codebase : registre central (`src/db/schema.ts`) et conteneur client dedie (`src/db/schema-metier.ts`). Isolation par infrastructure : aucun filtre `client_id` applicatif sur les tables metier.
- Les appels client vers le registre (`src/lib/*-registre.ts`, `registre-cache.ts`, `modules-client.ts`, `vitrine-portfolio.ts`) sont non bloquants et se replient proprement (cache, valeur par defaut, 404/403).
- Chaque route API commence par `verifierDroit` et valide son corps avec un schema Zod. La `MATRICE` de `src/lib/autorisation.ts` est deny-by-default.
- Routes publiques : `/login`, `/vitrine*`, `/widget`, `/repondre/[id]`, `/confidentialite`, `/mentions-legales`, `/api/health`, `/api/docs`. Tout contenu public est echappe (`src/lib/texte-riche.ts`).
- Webhooks sortants : `src/db/schema-webhooks.ts`, `src/lib/webhooks.ts` ; evenements fermes dans `EVENEMENTS_WEBHOOK_DISPONIBLES` (`src/lib/validation.ts`) ; abonnements reserves a l'administrateur ; file de livraison traitee par le cron, jamais dans la requete utilisateur ; `declencherWebhook` ne fait jamais echouer l'ecriture metier.
- Integrations optionnelles (Stripe, DeepL, Brevo, VAPID, UniversalSign, WhatsApp, Extism/WASM, registre) : degradation silencieuse si la variable manque, jamais d'erreur au demarrage.

## Qualite

- Tests unitaires uniquement, colocalises `src/**/*.test.ts`, environnement `node`, pas de jsdom, pas de base ni de HTTP reel. Mettre la logique testable dans `src/lib/`.
- Sous-agents : maximum 2 en parallele, jamais deux sur le meme fichier. Validation finale (`lint`, typecheck, `npm test`, build) confiee a `qa-tests`.
