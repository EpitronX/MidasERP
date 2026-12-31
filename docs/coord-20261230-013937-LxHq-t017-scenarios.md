# T-017 — Tests de performance (charge, latence) — audit + scénarios

- **Auteur** : `coord-20261230-013937-LxHq`
- **Date** : 2026-12-30 (audit lecture seule ; aucun code modifié, commit en attente GO COORD1)
- **Tâche** : T-017 (P2) — `docs/coord-tasks.md`, statut `EN_COURS`
- **Lock** : `docs/lock-t017-tests-performance.md`

## 1. État des lieux

### 1.1 Une base perf existe déjà et est commitée (constat principal)

Contrairement à une table vierge, T-017 est **déjà partiellement outillée** :

- **Plan** : `docs/phase-4-tests-performance-plan.md` (commit `193a3e5` — « docs(phase4): plan tests de performance + script test »).
  - Métriques cibles : **P95 < 200 ms** (routes critiques), **100 req/s soutenus** (P-001), **0 erreur sur 10 000 requêtes** (P-003).
  - 4 scénarios : P-001 charge soutenance (100 req/s × 5 min), P-002 pic (500 req/s × 30 s), P-003 stabilité (10 000 req séquentielles), P-004 migration sous charge.
  - Outils cités : script maison en référence, **autocannon** et **k6** en compléments ponctuels (`npx`, non installés).
- **Script** : `scripts/test-performance.ts` (743 lignes, même commit) :
  - Générateur de charge intégré (workers + pacing, percentiles P50/P95/P99, débit req/s) — **aucune dépendance externe** (fetch natif).
  - Phase statique (audit disque, tourne en CI sans env) + phase dynamique sous `URL_CIBLE` + `TEST_PERF_CONFIRMATION=oui` (refus de tout hôte contenant « prod »).
  - P-004 : base dédiée `DATABASE_URL_TEST` avec garde-fous (refus si identique à `DATABASE_URL`, nom doit contenir `test`), créée puis détruite.
  - Seuils codés : `LATENCE_P95_CIBLE_MS = 200`, `DEBIT_CIBLE_REQ_S = 100`, tolérance débit 95 %, timeout requête 10 s.

**Mais lacunes d'exécution/intégration :**
- **Pas de script npm** dédié : `package.json` ne contient ni `test:perf` ni alias (les scripts sont `test` = `vitest run`, `test:e2e` = `playwright test`).
- **Pas de job CI** : `.github/workflows/ci.yml` a 3 jobs (`build` : audit→lint→test→build ; `e2e` : build + Playwright + service `postgres:17-alpine` ; `docker`), **aucun ne lance `scripts/test-performance.ts`** (même la phase statique).
- **Phase dynamique jamais exécutée** (aucun rapport de mesure P50/P95/P99 archivé dans `docs/`) : elle exige une instance buildée + `next start`, ce qui dépasse un audit documentaire.
- Référence croisée : `docs/coord-20261230-004111-3ouu-report.md` (L218) confirme que `test-performance.ts` (T-017) existait déjà hors périmètre de T-015.
- Vigilance QA : `docs/coord-coord-20261229-233403-do0t-report.md` signale **2 erreurs `no-unused-vars` lint dans `scripts/test-performance.ts`** (non corrigées à l'époque, hors périmètre de cet agent) — à re-vérifier par `qa-tests` avant tout commit.

### 1.2 Outillage de test global (vérifié)

| Élément | État | Preuve |
|---|---|---|
| Tests unitaires | **64 fichiers** `src/**/*.test.ts`, **307 déclarations** `it(`/`test(` (comptage shell ; certains rapports citent 357 exécutions — `it.each` compté une fois) | `glob src/**/*.test.ts`, `Select-String` |
| Playwright | **Présent** : `e2e/global-setup.ts`, `fixtures.ts`, `connexion.ts`, `connexion.spec.ts`, `evenement-billet.spec.ts` (3 tests) | `glob e2e/**` |
| Config e2e | `testDir ./e2e`, `workers: 1`, `fullyParallel: false`, retries 1 en CI, chromium seul, webServer `npm run start -p 3100` | `playwright.config.ts` L7–37 |
| CI | Job `e2e` avec service `postgres:17-alpine` (`midaserp_e2e`), `npm run build` puis `npm run test:e2e`, upload `playwright-report/` | `.github/workflows/ci.yml` L30–66 |
| Vitest | env `node`, alias `@`→`src`, `e2e/**` exclu | `vitest.config.ts` |
| Outils de charge externes | **Aucun installé** : ni k6, autocannon, artillery, lighthouse, ni `*.bench.ts` ni `bench*`/`perf*` dans `scripts/` (hors `test-performance.ts`) | `package.json` (deps/devDeps), glob, grep |
| Autres scripts Phase 4 | `scripts/test-integration.ts` (T-016), `scripts/test-migration.ts` (T-015), `scripts/run-qa.mjs` (lint→typecheck→test→build ; **n'inclut pas** le perf) | glob `scripts/*`, `run-qa.mjs` L155–159 |

**Note** : Playwright est un outil de **non-régression fonctionnelle** (workers 1, séquentiel) : il n'est **pas** un outil de charge et ne peut pas servir de base à T-017.

### 1.3 Goulots d'étranglement connus (documentés, à cibler)

1. **Listes sans pagination** : `README.md` L367–369 — « Pas de pagination ni de recherche sur les listes (Événements, Contacts, etc.) » → dégradation en O(n) avec gros volumes.
2. **Registre central : latence 3 s + stampede** (audits `docs/coord--report.md` P2-1, `coord-20261229-235429-jRke-2-report.md`) : en panne, chaque requête touchant GED/portfolio fait un fetch de 3 s, sans single-flight ni backoff ni jitter → N requêtes = N fetchs. Scénario de charge idéal « dégradation bornée ».
3. **Quotas / limiteur en mémoire** : `src/lib/limiteur.ts` (README L375–379), quota Brevo arbitré par le registre (verrouillage atomique, README L86–90) — sous charge, comportement des refus 429 à vérifier.
4. **Billetterie / scan QR** : `src/lib/billetterie-anti-surreservation.test.ts` (TOCTOU couvert en unitaire) — le scan concurrent en salle n'a jamais été éprouvé en charge réelle.
5. **Exports lourds (FEC)** : `src/lib/export-fec.test.ts`, génération de fichiers comptables — latence et mémoire sur gros périmètre.
6. **Imports CSV** : `src/lib/csv.test.ts`, `releve-bancaire-import.test.ts`, route `contacts/import` — traitement synchrone potentiellement long.
7. **Webhooks** : file `webhooks_livraisons` + dispatcher (`docs/webhooks-idempotence.md`, `scripts/dispatcher-webhooks.ts`) — débit d'acquittement sous pic d'événements.

## 2. Scénarios

> Faisabilité : les scénarios **S-1…S-4 sont déjà implémentés** dans `scripts/test-performance.ts` (outillage maison, exécutables tels quels). Les scénarios **S-5…S-9** nécessitent des ajustements (routes cibles, données volumétriques) et/ou un outil externe. Playwright ne convient à aucun des scénarios de charge ci-dessous.

### S-1 — P-001 Charge soutenance (existant)
- **Objectif** : tenir 100 req/s soutenus 5 min sans dégradation progressive.
- **Préconditions** : instance buildée (`next start`) sur base de test, données réalistes (≥ 50 modules au catalogue), `URL_CIBLE` + `TEST_PERF_CONFIRMATION=oui`.
- **Étapes/mesure** : `URL_CIBLE=… TEST_PERF_CONFIRMATION=oui npx tsx scripts/test-performance.ts` → P-001.
- **Métrique/seuil** : **P95 < 200 ms**, débit ≥ 95 req/s (95 % de la cible), 0 erreur 5xx/timeout.
- **Module cible** : `GET /api/store/modules` (défaut), extensible via `TEST_PERF_ROUTES`.
- **Priorité** : **P1**. **Faisabilité** : ✅ outillé (script), exécution = ~6 min + build ; hors CI aujourd'hui.

### S-2 — P-002 Pic de charge (existant)
- **Objectif** : comportement en rafale (×5 nominal) et récupération immédiate.
- **Préconditions** : idem S-1.
- **Étapes/mesure** : même commande → P-002 (500 req/s × 30 s, concurrence 50).
- **Métrique/seuil** : P95 < 200 ms pendant le pic, 0 erreur, débit ≥ 475 req/s.
- **Module cible** : routes store/commandes.
- **Priorité** : **P1**. **Faisabilité** : ✅ outillé.

### S-3 — P-003 Stabilité longue durée (existant)
- **Objectif** : détecter fuites mémoire / dérive / erreurs intermittentes.
- **Préconditions** : idem S-1.
- **Étapes/mesure** : 10 000 requêtes séquentielles (concurrence 1).
- **Métrique/seuil** : **0 erreur** (5xx/timeout) ; P95 stable (pas de dérive > 20 % entre premier et dernier décile — mesure à ajouter au rapport).
- **Module cible** : routes configurées.
- **Priorité** : **P1**. **Faisabilité** : ✅ outillé (la comparaison par déciles demande un petit enrichissement du rapport — code, GO requis).

### S-4 — P-004 Migration sous charge (existant)
- **Objectif** : migration Drizzle pendant activité nominale sans erreur 5xx.
- **Préconditions** : `DATABASE_URL_TEST` (base dédiée, nom contenant `test`), application déjà migrée côté cible.
- **Étapes/mesure** : charge 50 req/s × 10 s, migration appliquée à mi-parcours, comptage `__drizzle_migrations`.
- **Métrique/seuil** : migrations = journal (`n/n`), 0 erreur 5xx pendant la fenêtre.
- **Module cible** : toute l'application + schéma Drizzle.
- **Priorité** : **P1**. **Faisabilité** : ✅ outillé (base créée/détruite automatiquement).

### S-5 — Listes non paginées sous volume (nouveau)
- **Objectif** : quantifier la dégradation O(n) documentée (README L367) sur les listes sans pagination.
- **Préconditions** : base de test avec volumes gonflés (ex. 50 000 contacts, 20 000 événements, 100 000 billets — seed script ou SQL).
- **Étapes/mesure** : charge type S-1 (50 req/s × 60 s) sur `GET /api/contacts`, `GET /api/evenements`, `GET /api/billets` avec session authentifiée (le script ne gère pas les cookies → **autocannon** avec `Cookie` ou petit extension du script).
- **Métrique/seuil** : P95 < 300 ms à 50 k lignes ; alerter si P95 croît > ×3 entre 1 k et 50 k lignes.
- **Module cible** : routes listes (`src/app/api/contacts/route.ts`, `evenements`, `billets`).
- **Priorité** : **P2**. **Faisabilité** : ⚠️ partiel — le script maison ne supporte pas l'authentification par session ; **outil proposé : autocannon** (`npx autocannon -c 20 -d 60 -H "Cookie: session=…"`) ou extension du script (code → GO).

### S-6 — Scan QR billetterie concurrent (nouveau)
- **Objectif** : éprouver l'anti-sur-réservation et le scan en salle sous affluence (unitaires uniquement aujourd'hui : `billetterie-anti-surreservation.test.ts`).
- **Préconditions** : base de test, un événement avec N billets, comptes mc/gestionnaire, parcours de scan documenté (`/billets/scan`, seule page autorisée à la caméra).
- **Étapes/mesure** : 20 scans/s × 60 s sur la route de validation de billet (POST), mélange billets valides/déjà scannés/invalides.
- **Métrique/seuil** : 0 double-validation (invariant), 0 erreur 5xx, P95 < 200 ms, 4xx attendus comptés séparément.
- **Module cible** : routes billetterie (`src/app/api/billets/*`).
- **Priorité** : **P1** (parcours payant, invariant métier critique). **Faisabilité** : ⚠️ nécessite auth + POST → **autocannon/k6** (k6 mieux pour le mélange de statuts) ; le script maison ne couvre que le GET.

### S-7 — Export FEC sous charge (nouveau)
- **Objectif** : latence et mémoire d'un export comptable sur périmètre annuel.
- **Préconditions** : base avec une année d'écritures (≥ 100 k lignes).
- **Étapes/mesure** : 5 exports simultanés, mesure temps de génération + pic RSS.
- **Métrique/seuil** : export < 10 s, aucune erreur 5xx, pas d'OOM.
- **Module cible** : `src/lib/export-fec.ts` + route d'export FEC.
- **Priorité** : **P2**. **Faisabilité** : ⚠️ **autocannon** ou simple `curl` ×5 en parallèle + `/usr/bin/time -v`.

### S-8 — Import CSV volumineux (nouveau)
- **Objectif** : comportement d'un import synchrone de gros fichier (contacts, relevés bancaires).
- **Préconditions** : CSV de 10 Mo / 100 k lignes, session valide.
- **Étapes/mesure** : POST unique + 5 imports simultanés ; temps total, P95, erreurs.
- **Métrique/seuil** : import < 30 s pour 100 k lignes, 0 erreur 5xx, pas de timeout nginx/Next (30 s).
- **Module cible** : `src/app/api/contacts/import/route.ts`, `releve-bancaire-import`.
- **Priorité** : **P2**. **Faisabilité** : ⚠️ POST multipart → **k6** (`k6/http` multipart) ; autocannon limité en multipart.

### S-9 — Panne registre central : dégradation bornée D13 (nouveau)
- **Objectif** : valider que la panne du registre ne fait pas exploser la latence (constat P2-1 : fetch 3 s par requête, stampede sans single-flight).
- **Préconditions** : conteneur client avec `REGISTRE_URL` pointant vers un hôte mort (ou Blackhole), cache TTL expiré.
- **Étapes/mesure** : 50 req/s × 60 s sur pages GED/portfolio avec registre coupé ; puis 200 req simultanées (pic) pour mesurer le stampede.
- **Métrique/seuil** : latence bornée (P95 ≤ 3 s pendant la panne, puis < 500 ms grâce au backoff si implémenté), aucun 5xx, requêtes registre ≤ 1 par TTL (aujourd'hui attendu **NON conforme** → c'est le but : quantifier avant/après correctif).
- **Module cible** : `src/lib/registre-cache.ts`, routes `gedActive()`/`portfolioActif()`.
- **Priorité** : **P1** (risque production documenté). **Faisabilité** : ⚠️ **k6** (scénario à paliers + seuils déclaratifs) ou extension du script (code → GO).

### S-10 — Core Web Vitals / rendu front (nouveau, optionnel)
- **Objectif** : vérifier le poids bundle et le ressenti sur les pages publiques.
- **Préconditions** : instance buildée, `npx lighthouse` disponible.
- **Étapes/mesure** : Lighthouse sur `/`, `/vitrine`, `/login` (3 passes, médiane).
- **Métrique/seuil** : LCP < 2,5 s, CLS < 0,1, INP < 200 ms, bundle Next < 300 Ko gzippé par route.
- **Module cible** : pages publiques.
- **Priorité** : **P2**. **Faisabilité** : ✅ `npx lighthouse` (pas d'installation permanente) ; non couvert par le plan actuel.

## 3. Recommandation (arbitrage COORD1 — non tranché)

| Option | Contenu | Coût | Risques | Impact |
|---|---|---|---|---|
| **A — Rien de plus** | S'arrêter au plan + script existants : archiver un rapport d'exécution de P-001…P-004 fait à la main une fois, sans CI ni nouveaux scénarios. | Quasi nul (1 exécution locale ~10 min + build). | Scénarios métier critiques (S-6 billetterie, S-9 registre) jamais couverts ; script potentiellement cassé (lint signalé) jamais revu ; perf non régressée en continu. | Aucun fichier supplémentaire ; T-017 « couverte » au plus strict. |
| **B — k6/autocannon minimal en CI non bloquant** | Option A + ajouter la **phase statique** du script au job `build` CI (gratuite, sans env) + job `perf` **non bloquant** (continue-on-error) exécutant P-001…P-003 en exécution raccourcie sur une instance buildée ; corriger le lint du script. | Faible : 1 job CI (~5–8 min), aucune dépendance npm permanente (ou `npx autocannon`). | Bruit CI si la runner GitHub est lente (seuils P95 peut-être à re-calibrer pour CI) ; faux positifs. | Meilleure visibilité ; couvre S-1…S-4 en continu ; S-6/S-9 restent manuels. |
| **C — Suite perf complète** | Option B + implémenter S-5…S-9 (auth dans le script ou specs k6, seed volumétrique, scénario panne registre) + rapport archivé à chaque cycle go-live (critère 4 du plan). | Moyen : 1–3 jours de dev (code → GO COORD1), seed de données, maintenance des seuils. | Sur-ingénierie si le volume réel reste celui d'une association ; seuils fragiles en CI. | Couvre tous les goulots documentés ; alourdit la CI et le périmètre de revue. |

**Recommandation de l'auditeur (à confirmer, non tranchée)** : **Option B**, car l'essentiel du chantier (plan + script + seuils) est déjà fait et gratuit à intégrer ; les scénarios S-6 et S-9 restent en option C ou en campagne ponctuelle manuelle. **Question posée à COORD1 en section 4.**

## 4. Questions pour COORD1

1. **Arbitrage A / B / C** (section 3) : quelle option pour T-017 ?
2. **Commit** : la preuve attendue est « Rapport + commit » — faut-il committer ce rapport + le lock (doc seulement), ou faut-il un GO explicite pour tout commit (règle « Pas de code métier sans GO COORD1 ») ?
3. **Seuils CI** : en cas d'option B, les seuils P95 < 200 ms / 100 req/s sont-ils calibrés pour une runner GitHub partagée ou pour un environnement dédié ? Un job non bloquant (`continue-on-error`) vous convient-il ?
4. **Lint du script** : les 2 erreurs `no-unused-vars` signalées dans `scripts/test-performance.ts` (rapport do0t) sont-elles corrigées ? Si non, faut-il les inclure dans le périmètre T-017 (code → GO) ?
5. **Priorisation** : S-6 (scan billetterie) et S-9 (panne registre) sont notés P1 par l'auditeur mais sortent du plan actuel (P-001…P-004) — validez-vous leur ajout au périmètre, ou les laissons-nous en campagne ponctuelle ?
6. **Données volumétriques** : pour S-5/S-7/S-8, un seed dédié (`db:seed-demo` existe) doit-il être étendu, ou les volumes gonflés restent-ils hors CI ?

## Références

- `docs/phase-4-tests-performance-plan.md` — plan officiel T-017 (cibles, scénarios P-001…P-004, exécution).
- `scripts/test-performance.ts` — script maison (743 lignes, commit `193a3e5`).
- `playwright.config.ts`, `e2e/*`, `.github/workflows/ci.yml` — infra e2e (non adaptée à la charge).
- `README.md` L365–379 — limites connues (pagination, tests intégration datés, limiteur en mémoire).
- `docs/coord--report.md` (P2-1), `docs/coord-20261229-235429-jRke-2-report.md` — stampede/latence registre.
