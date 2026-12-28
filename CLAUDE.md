# CLAUDE.md - MidasERP

Instructions pour tout agent sur ce dépôt. Références: `AGENTS.md` (conventions/état réel), `.cursorrules` (règles d'ingénierie). En cas de doute, le code et les scripts font foi.

## Stack exacte (réelle)
- Next.js 16 App Router (`output: "standalone"`), React 19, TypeScript strict.
- Drizzle ORM + PostgreSQL (`postgres.js`), Zod v4, Vitest, ESLint/TS.
- Tailwind/shadcn: **non présents** aujourd'hui (ne pas introduire sans GO). UI actuelle = CSS/composants maison.
- Deux déploiements, un codebase: registre central (`src/db/schema.ts`) et conteneur client dédié (`src/db/schema-metier.ts`). Isolation par infrastructure: aucun filtre `client_id` applicatif sur les tables métier.

## Règle d'exécution n°1
- **Sécurisation/audit avant toute modif métier.** Traiter une phase/sous-tâche à la fois, présenter le résultat, attendre le **GO** explicite avant correctif.
- **Préservation stricte de l'existant**: bascule Vitrine publique / Espace interne, thèmes Sombre/Clair, accent `#ff2e63`, 4 onglets de base (Événements, Réservations, Trésorerie, Membres). Pas de refonte visuelle non demandée.
- **Additif**: migrations additives uniquement; jamais modifier une migration appliquée. Pas de suppression de données.
- Langue: français, vouvoiement, “événement” (jamais “soirée”).

## Garde-fous techniques (obligatoires)
- **Fichiers < 200 lignes** (nouveau code). Legacy > 200 lignes: gelé, ne pas faire grossir; extraire.
- **Zéro `any`**, zéro `as` forcé dans le code nouveau. Typage strict.
- **Validation Zod** sur toutes les Server Actions / Routes API (corps/params). Pas de mutation non validée.
- **Argent = entiers en centimes** (ou decimal) pour tout nouveau calcul financier/fiscal; jamais de `float` JS. Ne pas convertir les `numeric` existants en float.
- **RBAC/tenancy**: route API = `verifierDroit(request, "<table>", "lecture|ecriture|suppression")` en premier (MATRICE deny-by-default). Pas de check rôle ad hoc. Mutations protégées; isolation tenant par infra.
- **Erreurs**: JSON `{ error: string }`; 400 validation, 401/403 authz, 404 absent, 409 conflit/FK.
- **Secrets/env**: aucune variable optionnelle ne doit faire échouer au démarrage (dégradation silencieuse). Nouvelle var => `.env.example` (+ compose/provisioning si nécessaire).
- **Contenu public** échappé (`src/lib/texte-riche.ts`). `/widget` seule exception iframe; caméra uniquement `/billets/scan`.

## Commandes
- Vérification (ordre): `npm run lint` → `npm test` → `npm run build`. Typecheck: `npx tsc --noEmit` (pas de script dédié).
- Test ciblé: `npx vitest run src/lib/<fichier>.test.ts -t "nom du test"`.
- DB: `npm run db:generate` (après modif schéma) / `db:migrate` / `db:seed` / `db:studio`.
- `npm run build` et `npm test` doivent passer sans base ni `.env`.

## Qualité / tests
- Unitaires uniquement, colocalisés `src/**/*.test.ts`, env `node`, pas de DB/HTTP réel/jsdom. Logique testable dans `src/lib/` (fonctions pures, stubs `vi.stubEnv`).
- Max 2 sous-agents en parallèle, jamais deux sur le même fichier. Validation finale par `qa-tests`.
