# AGENTS.md - MidasERP

Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript strict, Drizzle ORM + Postgres (`postgres.js`), Vitest, Docker, Node 22. Code, commentaires, UI et noms métier sont en **français** : garder ce style (tables/colonnes SQL en snake_case, champs TS en camelCase avec mapping explicite Drizzle). `README.md` est la référence produit (décisions D12–D25, quotas par palier, limites connues) mais certains chiffres y sont datés (ex. nombre de tests) : préférer le code et les scripts.

## Commandes

- Installer : `npm ci` (lockfile npm uniquement, pas de pnpm/yarn).
- Vérification complète, dans cet ordre (celui de la CI) : `npm run lint` → `npm test` → `npm run build`.
  - Il existe un script `typecheck` (`tsc --noEmit`) dans `package.json` ; `npm run qa` (=`node scripts/run-qa.mjs`) l'exécute en étape séparée avec `lint → check:env → typecheck → test → build` + une étape « Intégrité fichiers » (NUL + marqueurs de conflit, fichiers trackés). `npm run build` typecheck aussi le projet.
  - La CI exécute aussi `npm audit --audit-level=high` avant lint.
  - `npm run build` et `npm test` n'ont besoin ni de base ni de `.env` (env lues paresseusement, cf. `src/db/index.ts`, `src/lib/auth.ts`).
- Test ciblé : `npx vitest run src/lib/auth.test.ts -t "nom du test"`.
- Dev complet : copier `.env.example` en `.env` puis `docker compose up` (services `db`, `migrate`, `app`, `cron`). `migrate` applique les migrations puis s'arrête ; `app` attend sa réussite.
- `npm run dev` hors Docker exige un Postgres accessible via `DATABASE_URL` et `npm run db:migrate` appliqué à la main.
- Base : `npm run db:generate` (après modification du schéma), `db:migrate`, `db:seed` (grille `paliers_tarifs` + compte Brevo Essentiel), `db:studio`.
- Bootstrap : aucune inscription publique. Premier admin via `ADMIN_EMAIL=... ADMIN_MOT_DE_PASSE=... DATABASE_URL=... npm run db:creer-admin` (mot de passe ≥ 12 caractères ; rejouer met à jour le mot de passe). Rôle `editeur` créé uniquement hors UI via `npm run db:creer-editeur` (`EDITEUR_EMAIL`, `EDITEUR_MOT_DE_PASSE`).

## Architecture (non évident)

- Un seul codebase pour **deux déploiements** : le registre central (un VPS, Traefik dans `infra/`) et un conteneur + Postgres **dédié par client** (isolation par infrastructure ; ne jamais ajouter de filtre `client_id` applicatif aux tables métier).
- Tables du registre central : `src/db/schema.ts` (clients, abonnements, tarifs, clés API, tickets, store, communauté…). Tables métier client : `src/db/schema-metier.ts` (utilisateurs, événements, billets, paiements…). `drizzle.config.ts` couvre les deux ; `db` (`src/db/index.ts`) est un proxy paresseux.
- Un conteneur client joint le registre via `REGISTRE_URL` + `CLIENT_ID` (`src/lib/*-registre.ts`, `registre-cache.ts`, `modules-client.ts`, `vitrine-portfolio.ts`, routes proxy `/api/parametres-api/*`, `/api/support/*`). D13 : ces appels sont **non bloquants** et doivent se replier proprement (cache, valeur par défaut, 404/403) si le registre est absent ou non configuré.
- Routes plutôt propres au registre : `/api/licence/verifier`, `/api/brevo/reserver-envoi`, `/api/cles-api/*`. L'API publique (`/api/public/*`, jetons Bearer) tourne sur les conteneurs clients.
- Secrets central-only : `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`. Ils ne sont pas tous déclarés dans `docker-compose*.yml` (lacune connue, cf. README) : ne pas supposer qu'ils sont injectés par compose. `API_PUBLIQUE_CLE_PUBLIQUE` existe sur le registre et chaque conteneur client.
- Migrations : fichiers `drizzle/NNNN_*.sql` + `drizzle/meta/` versionnés, appliqués par `drizzle-kit migrate`. Une migration appliquée ne se modifie jamais ; uniquement des évolutions additives (pas de suppression de données). Modifier les schémas puis `npm run db:generate` et vérifier le SQL généré.
- Intégrations optionnelles (Stripe, DeepL, Brevo, VAPID web-push, UniversalSign, WhatsApp, Extism/WASM, registre) : **dégradation silencieuse** si les variables manquent (ex. le `cron` de traduction sort sans rien faire). Ne pas lever d'erreur sur une variable optionnelle absente ; toute nouvelle variable va dans `.env.example`, et si utile au conteneur client aussi dans `docker-compose.prod.yml` + `scripts/provisionner-client.sh`.
- Docker multi-target : `deps`, `builder`, `migrator`, `cron` (crond, `src/scripts/traduire-vitrine.ts` à 3h), `runner` standalone. Volumes : `uploads_data` → `public/uploads`, `wasm_modules_data` → `/app/wasm-modules` (jamais servi en statique).
- En-têtes de sécurité dans `next.config.ts` : `X-Frame-Options: DENY` partout sauf `/widget` (iframe cliente, seule exception) ; caméra autorisée uniquement sur `/billets/scan`. Ajuster ce fichier si une page doit être embarquée ou utiliser la caméra.

## Conventions API / autorisation

- Chaque route API commence par `const refus = verifierDroit(request, "<table>", "lecture" | "ecriture" | "suppression")` (`src/lib/autorisation.ts`) et retourne `refus` tel quel (401/403). La `MATRICE` est deny-by-default (rôle × table × droit) : toute nouvelle table doit y être ajoutée explicitement ; ne pas coder de vérification de rôle ad hoc.
- Valider le corps avec un schéma zod de `src/lib/validation.ts` via `validerCorps(schema, await request.json())` → 400 `{ error }`. Dates au format `AAAA-MM-JJ` (`dateSchema`). Erreurs JSON : `{ error: string }`.
- Suppression : helper `supprimerParId` (`src/lib/api.ts`) → 204, 404 si absent, 409 si contrainte FK.
- Rôles : `administrateur`, `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`. `artiste` n'a aucun droit table-wide : accès scopé par ligne via `/api/moi/*` (jointure `utilisateurs.artiste_id`). `pilotage` = lecture seule (KPI + stats questionnaires). `editeur` = équipe MIDAS, non assignable via l'UI (`utilisateurSchema` l'exclut volontairement).
- API publique (`/api/public/*`) : auth Bearer sans session (`verifierDroitApiPublique`, scopes fermés `table:droit` dans `src/lib/api-publique-scopes.ts`), jeton Ed25519 vérifié localement avec contrôle `clientId === CLIENT_ID`. OpenAPI servi par `/api/public/docs`, généré depuis zod v4 (`z.toJSONSchema`).
- UI : Server Components par défaut dans `src/app/<module>/page.tsx`. Session lue depuis le cookie `session` (HMAC, 12 h) dans `src/app/layout.tsx` ; navigation filtrée par rôle dans `src/components/barre-navigation.tsx`. Pages non authentifiées : `/login`, `/vitrine*`, `/widget`, `/repondre/[id]`, `/confidentialite`, `/mentions-legales` ; tout contenu public doit être échappé avant rendu (cf. `src/lib/texte-riche.ts`).

## Tests & qualité

- Tests **unitaires uniquement**, colocalisés `src/**/*.test.ts` (101 fichiers trackés ; dernière mesure QA : 101 fichiers / 948 tests, 2027-01-01), environnement Vitest `node`, alias `@` → `src` ; pas de jsdom, pas de tests React, pas de base Postgres ni de tests HTTP réels. Chaque nouveau test doit être tracké ; un test non committé n'est pas couvert par la CI.
- Pattern attendu : mettre la logique testable dans des fonctions pures de `src/lib/` et les tester avec des stubs d'env (`vi.stubEnv`), plutôt que d'improviser des tests d'intégration DB.
- ESLint flat (`eslint.config.mjs`) : `js.configs.recommended` + `typescript-eslint` recommended, ignore `.next`, `node_modules`, `drizzle`, `public/sw.js`.

## DA graphiques

- Registre des directions artistiques : `docs/da/README.md` (multi-DA, convention `docs/da/<id>-v<version>.md`, processus d'ajout documenté).
- DA en vigueur — `cabaret-midas` v1.2 (communiqués de presse + documents internes Association MIDAS) : `docs/da/cabaret-midas-communiques-v1-2.md` (couleurs `#4F8F53` / `#1F2A22` / `#EEF4EE` / `#5F665F`, police unique Carlito/Calibri, A4 bandeau 52 mm + liseré vert, phrase-titre obligatoire en communiqué).
- Toute génération de document PDF/communiqué Midas suit la DA du registre ; en cas de doute entre le texte de la DA et un PDF de référence, le PDF fait foi.
- Ajout d'une nouvelle DA : déposer la source dans `docs/da/`, créer la spec `<id>-v<version>.md`, référencer dans le registre, validation COORD1.

## Sous-agents OpenCode

- `.opencode/agents/` définit les agents projet : `coordinator` (primaire), `architect`, `db-api`, `ui-next`, `biz-logic`, `devops-sec`, `qa-tests`, `explore`, `general` — tous sur `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (Ollama fallback).
- Règles : max 10 parallèles, 1 fichier/agent, QA avant commit.

## Agent coord-enfant

- `.opencode/agents/coord-enfant.md` — Coordinateur enfant (COORD2..N), session indépendante, modèle `nvidia/nvidia/nemotron-3-ultra-550b-a55b`, tool `task` pour 10 sous-agents max, RSI obligatoire après chaque vague.

## Modèles disponibles pour sous-agents

- `nvidia/nvidia/nemotron-3-ultra-550b-a55b` — **OBLIGATOIRE** pour tous sous-agents (architect, db-api, ui-next, biz-logic, devops-sec, qa-tests, explore, general)
- `ollama/qwen2.5-coder:14b-instruct-q3_K_M` — FALLBACK UNIQUEMENT si Nemotron indisponible

## Règles absolues coordination (COORD1)

| #   | Règle                            | Description                                                          |
| --- | -------------------------------- | -------------------------------------------------------------------- |
| R1  | THREADS SYSTÉMATIQUES            | 1 thread/task dédié, jamais 2 sur même fichier                       |
| R2  | CONTRÔLE MÉMOIRE OBLIGATOIRE     | `wmic OS get FreePhysicalMemory /Value` AVANT tout lancement         |
| R3  | MAX 10 SOUS-AGENTS PARALLÈLES    | Jamais plus de 10 en simultané (Nemotron 3 Ultra)                    |
| R4  | 1 FICHIER = 1 AGENT MAX          | Jamais 2 agents sur même fichier                                     |
| R5  | QCM OBLIGATOIRE                  | Si ambiguïté → 1 question cliquable via outil `question`             |
| R6  | VALIDATION QA APRÈS CHAQUE ÉTAPE | lint → test → tsc → build                                            |
| R7  | SÉQUENTIEL ONLY                  | 1 tâche = 1 agent = validation = étape suivante                      |
| R8  | BRANCHE                          | Décision opérateur (2026-12-31, réitérée 2027-01-01) : main EST la branche de travail autorisée (commit/push/pull directs) ; phase-2-conception-design = historique (mergée e81e513). AUCUN agent ne switch de branche ni ne pousse ailleurs sans décision COORD1 explicite |
| R9  | COMMANDES WINDOWS                | `npm.cmd` / `npx.cmd` uniquement                                     |
| R10 | ZERO QUESTIONS UTILISATEUR       | Sauf QCM obligatoire via outil `question`                            |
| R11 | CALIBRATION TECHNICIENS          | 1 fichier/module par appel task                                      |
| R12 | BASCULE ARCHITECTE               | Si échec outil → @architect immédiatement                            |
| R13 | SHELL VIA `shell` OU TERMINAUX   | Jamais d'action `code` + `spawn` pour du shell (permission denied)   |
| R14 | QA SUR HEAD COMMITTÉ             | QA 4/4 UNIQUEMENT sur HEAD committé, jamais sur working tree         |
| R15 | NETTOYAGE PRÉALABLE              | Fichiers coordination (NUL/conflits) nettoyés avant toute validation |
| R16 | LOCKS ORPHELINS = DETTE          | Purgés avant tout push                                               |
| R17 | BOOTSTRAP = CONTRAT              | Bootstrap COORD1 respecté scrupuleusement (contrat vivant)           |
| R18 | RSI VALIDATION 100 % | Une RSI ne peut être validée qu'à 100 % atteint — tout score < 100 % = RSI non validée (pénalités environnementales recalibrées par mitigations documentées, jamais par complaisance) |
| R19 | RECHERCHE EN LIGNE OBLIGATOIRE | Toute RSI doit être étayée par recherche en ligne — chaque passe RSI cite ses sources (axes : méthodologies RSI/auto-amélioration, production-readiness SaaS, Next.js/Docker/CI-CD, sécurité multi-tenant, billing/licence SaaS, estimation projet) ; synthèses dans docs/rsi-recherches/ |
| R20 | RSI EN COUCHES | Protocole RSI en couches : fichier par fichier (src/+scripts/+drizzle exhaustif, par vagues) → fonctionnalité par fonctionnalité → module par module → RSI global MidasERP → RSI des bootstraps. Chaque couche s'appuie sur la précédente + recherche en ligne |
| R21 | DIMENSION TEMPORELLE TÂCHES | coord-tasks porte Taille (S/M/L), Heures prévues/réelles, Début/Fin, ETA cumulées, Méthode (analogique/PERT) — migration effectuée 2027-01-01 (cf. docs/coord-protocol.md §9 et docs/estimation-methodologie.md) |
| R22 | USER FLOW OPTIMISATION | Toute interface/composant/fonctionnalité applique la charte UX (docs/charte-ux-userflow.md) : chemin le plus court (Happy Path, clics/écrans évalués AVANT code), Loi de Hick (champs strictement nécessaires, options avancées repliables), validation inline temps réel sans impasse ni perte de saisie, raccourcis/modales/actions groupées |
| R23 | VÉRIFICATION DES ACTIONS DÉLÉGUÉES | COORD1 vérifie systématiquement la bonne exécution des actions par les sessions enfants : preuves matérielles obligatoires (lignes horodatées au bus, commits git, artefacts fichiers, rapports ETAT-*) — jamais de conformité déclarée sans preuve ; vérification sélective priorisée (pushes, schémas DB, sécurité en tête) ; non-conformité → interruption + reprise en main (escalade automate) |
| R24 | COMMUNICATION EN BOUCLE FERMÉE | Tout ordre opérationnel suit le cycle ÉMISSION → ACCUSÉ-INTERPRÉTATION (le destinataire reformule intention + étapes prévues) → VALIDATION (l'émetteur confirme) → EXÉCUTION → PREUVE (bus) → VÉRIFICATION COORD1. Performatives bus normalisées : [ORDRE], [ACCUSÉ], [ETAT], [PREUVE], [ETAT-BLOQUE], [ETAT-FIN] — avec identifiant de message (anti-rejeu). Un ACCUSÉ est TERMINAL : n'y répondre jamais (boucles d'acquittement interdites). Un COORDN transmet l'intention exacte sans jamais l'élargir (fidélité des ordres) |
| R25 | CITATION OBLIGATOIRE DES SESSIONS ENFANTS | Tout message mentionnant une session enfant (COORDN) doit inclure le COORD-ID, le session ID et le lien cliquable `opencode session attach <session-id>`. S'applique à TOUS les messages, rapports et communications. |
## État RSI (2026-12-31 — POST VAGUES B/C)

**TAUX GLOBAL : 95 %** — Technique 100 % + Coordination 100 % + Livrabilité 85 %.
**Règle de validation : 100 % uniquement (opérateur 2027-01-01 — R18)**

**3 bloqueurs historiques LEVÉS (preuves/commits) :**

1. **Migration drizzle 0033/0032 → T-025 RÉCONCILIÉ** : 0033 orphelin supprimé, journal idx 33, snapshot 0034 tracké, `check:migrations` PASS, chaîne 0000→0032→0034 (commit `84443ef`).
2. **Working tree sale → PROPRE** : 200 fichiers / 17 commits → tout poussé (push `b39ac7e..84a14f8`).
3. **2 P1 sécurité → RÉSOLUS** :
   - T-048d (paiement) : RÉSOLU, preuve Stripe commit `a4fc91e`.
   - T-048b (Brevo) : ANNULÉ, GO REFUSÉ déploiement, fail-open accepté tracé P1-B1.
   - Backdoor seed-demo éliminée (commit `429fc76`).

**Dette restante (human-in-the-loop) :**

- **6 items architecture** en attente validation humaine → `docs/rsi-pending-approvals.md` (normalisation métriques, daemons Node v26, registre mojibake, lifecycle locks, cohérence tâches/locks, sync RSI vs git).
- **Backlog post-démo** tracé dans `docs/master-directives.md` section « Décisions COORD1 2026-12-31 » (T-023, T-024, T-100, T-059, T-061, `db:seed` non idempotent).

## Scripts Mécaniques

- `scripts/rsi-loop.ts` — Boucle RSI formelle (OBSERVE/ANALYZE/FIX/VERIFY) — cron 1h — flag `--deep` pour inventaires exhaustifs (tests, fail-open, TODO/FIXME, fraîcheur docs, migrations, couverture)
- `scripts/coord-polling.ts` — Polling coordination (bus tâches/locks) — cron 30s — ✅ (existe, corrigé QA commit `2390569`)
- `scripts/coord-automation.ts` — Automation daemon (cron 1h RSI + contrôles d'intégrité) — ✅ (existe, corrigé QA commit `2390569`)

## MÉTHODE RSI FORMELLE (OBLIGATOIRE — 4 PHASES)

### Outil : `scripts/rsi-loop.ts`

Exécution : `npx.cmd tsx scripts/rsi-loop.ts [coordinateur]` (cron 1h via automation daemon)

### 4 PHASES RSI (OBLIGATOIRES APRÈS CHAQUE VAGUE/ACTION MAJEURE)

#### 1. OBSERVE — Capture métriques

- `git status --porcelain` (fichiers modifiés)
- `git log --oneline -10` (commits récents)
- Logs applicatifs, erreurs, durée, qualité (0..1)
- Persistance : `docs/rsi-history.md` (JSONL append-only)

#### 2. ANALYZE — Détecte patterns

- Échecs récurrents (≥2 occurrences)
- Clusters d'erreurs (≥5 erreurs)
- Corrélations : qualité <0.5, durée >5s
- Confiance 0..1 par pattern

#### 3. FIX — Propose/applique corrections

- Catégories : `regle` | `script` | `config` | `architecture`
- **ARCHITECTURE = HUMAN-IN-THE-LOOP** (jamais auto-appliqué)
- En attente : `docs/rsi-pending-approvals.md`
- Appliqué auto : `docs/rsi-rules.md`

#### 4. VERIFY — Valide corrections

- Tests OK, QA OK, métriques améliorées
- Leçon apprise persistée
- QA complète déclenchée par automation daemon

### RÈGLES RSI OBLIGATOIRES

- Après CHAQUE vague d'enfants + checkpoint systémique
- Après CHAQUE action majeure COORD1
- Avant CHAQUE nouvelle vague (checkpoint)
- Human-in-the-loop : architecture, migrations, sécurité
- Exécution auto : `cron 1h` via automation daemon + `--once` manuel
- Script : `scripts/rsi-loop.ts` (validé tsc/eslint)
