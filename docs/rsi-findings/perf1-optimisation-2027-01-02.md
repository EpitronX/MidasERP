# PERF-1 — Audit optimisation & performance (code/statique, sans stack live)

**Date** : 2027-01-02  
**Auteur** : sous-agent `opencode/iceman-free` (audit only, aucun correctif)  
**Base lue** : `origin/main` (fetch initial effectué ; HEAD local = `cc3399e5` = `origin/main` au moment du fetch) — lecture via working tree aligné + `git show origin/main:<fichier>` documenté.  
**Périmètre** : MidasERP v1.1.0 (Next.js 16 App Router, React 19, Drizzle/Postgres, standalone Docker). **Aucune stack live** (WSL2/Docker en attente opérateur) ⇒ audit statique/code uniquement + plan de mesure prêt-à-l'emploi.  
**Concurrents (disjoints, non touchés)** : GAP-1, GAP-2, HTML v2 `docs/apercu`.  
**Recherche R19** : `docs/rsi-recherches/33-perf1-perf.md` (17 sources, dont 6 canoniques web.dev/Google + 6 PG + 5 k6).

---

## 0. Réponse directe opérateur — « y'a des squelettes dans l'app ? »

**Oui, partiellement (12 pages), mais pas de « vrais » skeletons shimmer et couverture très incomplète.**

- **Inventaire `loading.tsx` (12, tous sous `src/app/`)** : `billets/loading.tsx`, `comptabilite/loading.tsx`, `configuration-initiale/loading.tsx`, `cotisations/loading.tsx`, `diffusion-plateformes/loading.tsx`, `dons/loading.tsx`, `evenements/loading.tsx`, `lieux/loading.tsx`, `pages-publiques/loading.tsx`, `parametres-ia/loading.tsx`, `questionnaires/loading.tsx`, `utilisateurs/loading.tsx` (preuve : `git ls-files "src/app/**/loading.tsx"`).
- **Style actuel = texte + blocs gris inline, PAS de shimmer** (ex. `src/app/evenements/loading.tsx:1-12` : `<p>Chargement…</p>` + 4 `<div>` gris `#e5e7eb`, styles inline ; `aria-busy="true"` présent — bon point accessibilité). Aucun composant skeleton réutilisable/shimmer détecté.
- **Couverture** : **12 / 117 pages** (`page.tsx`) ont un `loading.tsx` sibling ; **105 pages sans `loading.tsx`** (dont la racine `src/app/page.tsx` qui n'est pas matchée par le glob `**/page.tsx` mais existe). Preuve de calcul : 116 `src/app/**/page.tsx` + `src/app/page.tsx` = 117 ; 12 appariées.
- **Surfaces CRITIQUES sans loading.tsx** (impact ressenti « délai de chargement ») :
  - Dashboard/root : `src/app/page.tsx` (**pas de loading.tsx** ; page `force-dynamic`, 4+ requêtes DB séquentielles/agrégations en JS — voir §1/§5).
  - Login : `src/app/login/page.tsx` (pas de loading.tsx).
  - Pilotage : `src/app/pilotage/page.tsx`.
  - Vitrine publique (landing/SEO) : `src/app/vitrine/page.tsx`, `src/app/vitrine/evenements/page.tsx`, `src/app/vitrine/evenements/[id]/page.tsx`, `src/app/vitrine/[id]/page.tsx`, `src/app/vitrine/informations/page.tsx` (aucun loading).
  - Réponse publique questionnaire : `src/app/repondre/[id]/page.tsx`.
  - Détails/formulaires `[id]`/`nouveau`/listes non couvertes (ex. `contacts/page.tsx`, `artistes/page.tsx`, `paiements/page.tsx`, `mouvements/page.tsx`, `documents/*`, `mes-*`, `store/*`, `support/*`, etc. — liste complète reproductible via `git ls-files "src/app/**/page.tsx"` moins les 12 appariées).
- **Recommandation (DYN n°4 / UX)** : (1) créer un composant `Skeleton`/shimmer réutilisable (CSS `@keyframes` + `prefers-reduced-motion` fallback), (2) généraliser par vagues : vague A surfaces critiques (root dashboard, login, vitrine/*, pilotage, repondre/[id]) ; vague B listes métier restantes ; vague C détails/formulaires `[id]`/`nouveau`. Garder `aria-busy`/libellés. (Pas implémenté ici — audit only.)

---

## 1. Base de données / index / requêtes

### 1.1 Index existants (preuve schéma + migrations)

**Schéma (`src/db/schema-metier.ts`, `src/db/schema.ts`)** : quasi aucun index explicite. Seul index déclaré en schéma : `ecrituresProrata` → `index("ecritures_prorata_ecriture_mere_id_idx").on(table.ecritureMereId)` (`schema-metier.ts:1166-1183`, ligne index 1182). Des `unique()` existent (ex. `diffusion` unique `(evenementId, plateformeId)` `schema-metier.ts:199-216` L215 ; `pagesPubliquesTraductions` unique `(pagePubliqueId, langue)` `schema-metier.ts:510-523` L522) — créent des index uniques, mais ciblés unicité métier, pas les filtres de liste.

**Migrations (`drizzle/*.sql`, grep `CREATE INDEX`) — 7 index non-unique/unique hors PK/UNIQUE de table** :
- `drizzle/0030_ajoute_webhooks_sortants.sql:25` : `webhooks_livraisons_a_traiter_idx` sur `(statut, prochaine_tentative)`.
- `drizzle/0031_ajoute_audit_log_et_versions.sql:33-34` : `audit_log_entite_idx` sur `(table_metier, entite_id)` ; `audit_log_horodatage_idx` sur `(horodatage)`.
- `drizzle/0034_add_fk_cles_api_brevo_quota.sql:3` : `idx_cles_api_brevo_quota_id` sur `cles_api(brevo_quota_id)`.
- `drizzle/0036_ajoute_revocation_jetons_api_publique.sql:13-14,22` : `jetons_emis_cle_id_idx`, `jetons_emis_expires_at_idx`, `jetons_revokes_cle_id_idx`.
- `drizzle/0040_prorata_ecritures.sql:15` : `ecritures_prorata_ecriture_mere_id_idx`.

**Constat** : aucune indexation sur les tables métier à fort volume/filtrage (événements, billets, paiements, mouvements, contacts, documents, erreurs_application, pages_publiques, etc.). Les FK Postgres **ne sont pas indexées automatiquement** (cf. R19 Percona/Schemint/Basic.pgsql).

### 1.2 Candidats index manquants (corrélés aux filtres/joins observés)

| Candidat | Colonnes suggérées | Justification (preuve code) | Impact/Effort |
|---|---|---|---|
| `evenements` liste/agenda | `(archive, statut, date)` ou `(date)` (+ partiel `WHERE archive=false`) | Filtré `archive=false, statut!=annule, date>=today` (dashboard `src/app/page.tsx:141-149`) ; liste ordonnée par `date desc` (`src/app/api/evenements/route.ts:33,44`) ; filtre RLS `responsableId` (`route.ts:23-26`). | Élevé / Faible |
| `billets` par événement/statut | `(evenement_id, statut)` (+ `date_achat`) | Anti-surres. compte `confirme` par événement (`src/lib/billetterie-anti-surreservation.ts:89,98,131,189`) ; GET ordonne `dateAchat desc` (`src/app/api/billets/route.ts:24,33`) ; dashboard filtre `date_achat >= seuil30j` (`src/app/page.tsx:157-161`). | Élevé / Faible |
| `mouvements` liste/tréso | `(date)` | GET `orderBy desc(date)` sans limit (`src/app/api/mouvements/route.ts:14`) ; prévisionnel filtre date/sens (`src/lib/previsionnel-tresorerie.ts:251`). | Moyen / Faible |
| `paiements` par événement/artiste | `(evenement_id)`, `(artiste_id)` | FK + lookups (`schema-metier.ts:272-273` ; routes paiements). | Moyen / Faible |
| `contacts` RLS/responsable | `(responsable_id, created_at)` | Filtre `clauseResponsable` + orderBy createdAt + limit 500 (`src/app/api/contacts/route.ts:24-28`). | Moyen / Faible |
| `pages_publiques` vitrine | `(publie, created_at)` / `(expire_le)` | Dashboard filtre `publie=true` (`src/app/page.tsx:193-195`) ; liste `orderBy createdAt desc` sans limit (`src/app/api/pages-publiques/route.ts:33-37`). | Moyen / Faible |
| `erreurs_application` admin | `(horodatage)` | Liste `orderBy horodatage desc limit 500` (`src/app/api/erreurs/route.ts:31-32`) ; pas d'index (audit_log en a un, mais pas erreurs_application). | Faible / Faible |
| `documents` / `ecritures_comptables` / `lignes_ecriture` | FK `ecriture_id`, `documentable`/dates selon requêtes | `lignesEcriture` jointuré par `ecritureId` (ledger `src/lib/ledger.ts:404,429,514`) — N+1 amplifie l'absence d'index. | Moyen / Faible |
| `audit_log` | déjà indexé `(table_metier,entite_id)` + `(horodatage)` (`0031:33-34`) | OK pour les usages vus ; dashboard compte distinct utilisateur sur fenêtre 30j (`src/app/page.tsx:177-188`) — index horodatage utile mais requête ramène 20k lignes. | (déjà couvert partiellement) |

> Note méthode : candidats « probables », à valider par `EXPLAIN (ANALYZE, BUFFERS)` sur données représentatives (R19 §2). Ne pas indexer aveuglément toutes les FK (coût écritures) ; prioriser FK à fort trafic lecture / DELETE parent / listes.

### 1.3 Pagination / LIMIT absents (listes)

- **Paginé** (seuls 2 endpoints) : `GET /api/evenements` (`src/app/api/evenements/route.ts:18-50`, `lirePagination`, mode `tout` possible, sinon `limit/offset` + `count`) ; `GET /api/billets` (`src/app/api/billets/route.ts:18-39`, idem).
- **Sans pagination (retourne tout)** : `GET /api/mouvements` (`src/app/api/mouvements/route.ts:14` — `select * orderBy date desc`, **aucun limit**) ; `GET /api/pages-publiques` (`src/app/api/pages-publiques/route.ts:33-37`, aucun limit) ; `GET /api/artistes` (`src/app/api/artistes/route.ts:13-17`, aucun limit). Probable sur d'autres listes (seul `lirePagination` retrouvé dans 2 routes).
- **Limit fixe (non paginé)** : `GET /api/contacts` `limit(500)` (`src/app/api/contacts/route.ts:28`) ; `GET /api/erreurs` `limit(LIMITE_LISTE=500)` (`src/app/api/erreurs/route.ts:9,32`).
- **Risque** : croissance linéaire mémoire/latence JSON ; le mode `?tout=1` sur evenements/billets contourne aussi la pagination.

### 1.4 N+1 / boucles avec requêtes

Preuves (boucles + await db.*) :
- `src/lib/ledger.ts:510-514` — `listerEcritures()` : boucle sur écritures puis `select ... from lignesEcriture where ecritureId = ecriture.id` **par écriture** (N+1 classique). Idem `annulerEcrituresOrigine` `ledger.ts:425-429` (boucle écritures + select lignes par écriture).
- `src/lib/webhooks.ts:107-170` — boucle `for (const livraison of aTraiter)` avec updates/inserts par livraison (N écritures séquentielles ; volume borné par lot mais pattern séquentiel).
- `src/lib/prospection.ts:90-115` — boucle messages dus avec selects/updates par message.
- `src/app/page.tsx:157-188` — dashboard : charge jusqu'à **5000** lignes billets (`limit(5000)`) puis agrège en JS (`serieBilletsParPeriode`) ; charge jusqu'à **20000** lignes audit_log (`limit(20000)`) puis `Set` en JS pour compter les utilisateurs distincts. Correctif structurel (sans changer sémantique) : `count(*)`/`group by`/`count(distinct utilisateur_id)` côté SQL + index horodatage (déjà présent pour audit_log).

### 1.5 Jointures lourdes / volumétrie

- `src/app/api/erreurs/route.ts:17-33` : `leftJoin(utilisateurs)` + orderBy horodatage desc + limit 500 (OK borné, mais pas d'index sur `erreurs_application.horodatage`).
- `listerEcritures` (ledger) : 1 requête liste + N requêtes lignes (voir 1.4) — devient lourd avec historique comptable.
- Aucune jointure « explosive » évidente en liste publique ; risque principal = listes non paginées + absence d'index FK/date.

---

## 2. Next.js / bundle / rendu

### 2.1 `next.config.ts` (preuve `next.config.ts:1-82`)

- `output: "standalone"` ✅ (`next.config.ts:52`) — adapté Docker (`node .next/standalone/server.js`).
- **Pas de config `images`** (aucun `images.remotePatterns`/`formats`/`deviceSizes`) — cohérent avec absence de `next/image`, mais aucune optimisation image.
- **Pas de config `compress`/`poweredByHeader`/`reactStrictMode`/`experimental`** explicite. Compression HTTP : Next la gère par défaut en `next start`, mais en déploiement réel elle est souvent déléguée à Traefik/reverse proxy (à confirmer en infra) — ne pas compter dessus sans mesure.
- **Headers sécurité** présents (nosniff, DENY sauf `/widget`, Referrer-Policy, Permissions-Policy, HSTS 1j, CSP). Bon, mais **aucun header `Cache-Control` applicatif** pour assets statiques/public/uploads (géré par Next/infra ? à vérifier en stack). CSP inclut `'unsafe-inline' 'unsafe-eval'` (`next.config.ts:9-21`) — contrainte perf/sécurité (bloque certaines optimisations, surface XSS accrue) mais pas un levier latence direct.
- `export const dynamic = "force-dynamic"` sur dashboard (`src/app/page.tsx:12`) — attendu (données session/temps réel), empêche cache statique.

### 2.2 Server/Client components & bundle JS

- **85 fichiers `"use client"`** sous `src/` (preuve : `git grep -l '"use client"' -- src` = 85). Beaucoup sont des formulaires/composants interactifs (ex. `artistes/[id]/artiste-form.tsx`, `billets/billet-form.tsx`, `configuration-initiale/configuration-initiale-form.tsx`, etc.) — pattern attendu App Router.
- **Pages `page.tsx` majoritairement Server Components** (pas de `"use client"` dans les pages listées, ex. dashboard `src/app/page.tsx` est async server). ✅ conforme.
- **Risque bundle** : 85 composants client => JS hydratation potentiellement significatif sur modules riches (formulaires, scan billets `billets/scan/scanner-billets.tsx` client). **Aucune mesure bundle** (pas de `@next/bundle-analyzer` détecté en config ; analyse non exécutée ici). À mesurer avec `ANALYZE`/`next build --experimental-analyze` ou bundle analyzer en CI.

### 2.3 Fonts

- Bebas Neue self-hostée : `public/fonts/bebas-neue.ttf` (**56 136 octets**, preuve `Get-Item`). Déclarée en `@font-face` dans `src/app/globals.css:36-42` avec `font-display: swap` ✅ et `format("truetype")`.
- **Manques perf** : format TTF uniquement (pas de WOFF2, ~30-50% plus lourd que WOFF2) ; **pas de `<link rel="preload" as="font" ... crossorigin>`** ; font globale (`globals.css` importé par `layout.tsx:10`) donc peut bloquer le rendu du texte de titrage (FOIT limité par swap, mais swap => FOUT/CLS possible sur titres). Subset unicode non visible.

### 2.4 CSS

- `src/app/globals.css` : **25 376 octets / 990 lignes** (preuve taille) — monolithique global. Modules CSS colocalisés existent aussi (ex. `dashboard.module.css` importé `src/app/page.tsx:10`). Risque : CSS global envoyé largement ; pas critique vu taille modérée, mais à surveiller (pas de split par route pour le global).

### 2.5 Images

- **`next/image` non utilisé** (aucun import `next/image` dans `src/` ; `next-env.d.ts:2` référence types seulement ; `src/proxy.ts:109` matcheur exclut `_next/image`). 
- **`<img>` brut** : `src/app/vitrine/[id]/page.tsx:62` (`<img key={url} src={url} alt={titre} className="page-publique__photo" />` — photos vitrine uploadées, **pas de lazy loading explicite, pas de dimensions responsive, pas de format moderne, pas de cache CDN**) ; `src/app/billets/[id]/page.tsx:100` (QR data URL 240x240, OK) ; placeholders logo commentés login/vitrine.
- **Impact** : pages vitrine publiques (SEO/landing) servent les photos `public/uploads` en taille originale — risque LCP/poids élevé mobile. Quick win : `next/image` ou au minimum `loading="lazy" decoding="async"` + dimensions + variantes redimensionnées à l'upload.

### 2.6 Standalone / healthcheck

- `output: "standalone"` confirmé (`next.config.ts:52`). Dockerfile multi-target runner standalone présent (rappel AGENTS). Healthcheck / route santé : référencée côté monitoring (blackbox probe `/api/health` dans `monitoring/prometheus.yml:108-129`, `monitoring/blackbox.yml:10-35`). ✅ cohérent.

---

## 3. Squelettes / délais de chargement

*(Voir §0 réponse directe.)* Synthèse :
- 12 loading.tsx seulement, style texte + rectangles gris inline (pas shimmer), `aria-busy` OK.
- 105/117 pages sans loading (dont root dashboard, login, pilotage, toute la vitrine, repondre, formulaires/détails).
- Risque UX : navigation App Router affiche un blanc/attente sur segments sans `loading.tsx` pendant fetch serveur (notamment root `force-dynamic` avec requêtes DB multiples `src/app/page.tsx:133-214`).
- Pas de `Suspense` manuel audité ici (hors scope rapide) ; recommandation : loading.tsx segment + Suspense granulaire sur widgets lents.

---

## 4. Outils de mesure PRÊTS (résumé opérationnel) + plan clé en main

### 4.1 k6 (existant)

Dossier `loadtests/` : `common.js`, `api-publique.js`, `login.js`, `vitrine.js`, `package.json`.

| Script | Cible | Charge | Seuils p95 / erreurs | Scénarios couverts |
|---|---|---|---|---|
| `loadtests/vitrine.js` | `/vitrine`, `/vitrine/evenements`, `/vitrine/billetterie` (+ `?lang=` fr/en/de/es/it, 20% navigation multi-pages) | 50 VUs constants, 30s | p95 < 500 ms (global + par endpoint), `http_req_failed < 1%`, 0x 5xx, checks HTML/redirect | Vitrine publique lecture (3 pages). |
| `loadtests/login.js` | `POST /api/auth/login` (5 comptes démo valides + 2 invalides 5%) | 20 VUs constants, 20s | p95 < 400 ms, `http_req_failed < 1%`, 0x 5xx, checks cookie/session | Auth login (charge + rate-limit implicite). |
| `loadtests/api-publique.js` | `/api/public/v1/evenements`, `/api/public/v1/billets` (Bearer démo) | 30 VUs constants, 30s | p95 < 300 ms (global + par endpoint), `http_req_failed < 0.5%`, 0x 5xx | API publique lecture (2 endpoints, pagination/tri). |
| `loadtests/common.js` | helpers (BASE_URL/DEMO creds/token, métriques custom, checks, pause humaine) | — | seuils communs p95<500, err<1% | Support. |

**Seuils définis** : oui (p95 par script/endpoint, taux erreur, 5xx=0). **Manques scénarios** (non couverts) : dashboard authentifié (`/`), pilotage, listes métier lourdes (mouvements/paiements/contacts), détail `[id]`, checkout/billetterie public transactionnel (POST), parcours « créer événement → vendre billet », upload, export FEC, API publique en écriture/idempotence, montée en charge (ramp), stress/spike/soak (les scripts sont `constant-vus` fixes).

### 4.2 Prometheus / Grafana / Alertmanager / blackbox

- **Prometheus** (`monitoring/prometheus.yml`) : scrape `app /metrics` (30s, cible statique `host.docker.internal:3000` registre ; clients à ajouter via SD), `node-exporter:9100`, `postgres-exporter:9187`, `cadvisor:8080`, `traefik:8080`, `blackbox` probe `/api/health` (`module http_2xx`), `alertmanager:9093`, plus jobs `unleash`/`glitchtip` référencés en en-tête. Règles `rules/*.yml`. ⚠️ cibles clients/staging non dynamiquement provisionnées (commentaire docker_sd_config).
- **Grafana** (`monitoring/grafana-provisioning/dashboards/`) : 4 dashboards provisionnés — `midaserp-app.json` (health blackbox, taux erreur 5xx 5m via Traefik, statut sauvegarde, etc.), `midaserp-db.json`, `midaserp-traefik.json`, `midaserp-unleash.json`. Datasource Prometheus provisionnée.
- **Alertmanager** (`monitoring/alertmanager.yml`) : config **statique valide**, **receivers null** (aucune notification externe) — **à configurer** en déploiement réel (email/Slack/PagerDuty/webhook via template/envsubst hors repo). Routage P1/P2/P3 + inhibitions définis. ✅ explicitement assumé « démo / zéro secret ».
- **Blackbox** (`monitoring/blackbox.yml`) : modules `http_2xx` (GET 200, 10s), `http_health_json`, `http_tls_check`, `tcp_connect`, `dns_check`, `icmp_ping`. Sonde `/api/health`.

### 4.3 Sentry

- `src/sentry.server.config.ts` / `src/instrumentation-client.ts` : Sentry/GlitchTip SDK, `tracesSampleRate` lu depuis env (`SENTRY_TRACES_SAMPLE_RATE` / `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`), défaut **0.1 (10%)** (`src/lib/sentry-sanitize.ts:265` `TAUX_ECHANTILLONNAGE_TRACES_DEFAUT = 0.1`, lecture L267). Scrubbing PII (`beforeSend`/`beforeSendTransaction`). No-op sans DSN. Pas de Session Replay (OpenReplay séparé). ✅ conforme mention « traces 0.1 ».

### 4.4 PLAN DE MESURE CLÉ EN MAIN (quand stack WSL2/VPS up)

> Hypothèse : stack démarrée (`docker compose up`), démo seedée (`npm run db:seed-demo`), BASE_URL accessible. Remplacer les secrets/IDs par l'env réel ; ne jamais committer de jetons.

#### A. k6 — protocole (commandes exactes)

```bash
# Prérequis
cd loadtests && npm ci

# 1) Smoke (sanity, 1 VU, 30s) — avant tout
npx k6 run --vus 1 --duration 30s vitrine.js -e BASE_URL=http://localhost:3000
npx k6 run --vus 1 --duration 30s login.js -e BASE_URL=http://localhost:3000 -e DEMO_EMAIL=admin.demo@midaserp.local -e DEMO_PASSWORD=DemoPass123456
npx k6 run --vus 1 --duration 30s api-publique.js -e BASE_URL=http://localhost:3000 -e DEMO_API_TOKEN=<jeton> -e CLIENT_ID=<clientId>

# 2) Baseline « average » (scripts existants)
npx k6 run vitrine.js -e BASE_URL=http://localhost:3000
npx k6 run login.js -e BASE_URL=http://localhost:3000 -e DEMO_EMAIL=admin.demo@midaserp.local -e DEMO_PASSWORD=DemoPass123456
npx k6 run api-publique.js -e BASE_URL=http://localhost:3000 -e DEMO_API_TOKEN=<jeton> -e CLIENT_ID=<clientId>

# 3) Ramp (à ajouter dans scripts ou via scénario) — recommandation
#   vitrine: 0->20 VUs (1m) hold (3m) 20->50 (1m) hold (2m) ->0
#   API: arrival-rate 10->50 req/s (ramping-arrival-rate) pour éviter coordinated omission

# 4) Sorties archivables
npx k6 run --out json=./resultats/vitrine-baseline.json vitrine.js -e BASE_URL=http://localhost:3000
```

**Seuils suggérés (à recalibrer après 1ère baseline, méthode « observé + 30-55% headroom », R19 §3)** :

| Endpoint / parcours | p95 cible (initial) | p99 garde-fou | Erreurs | Notes |
|---|---|---:|---:|---|
| `GET /vitrine` (SSR public) | < 500 ms | < 1200 ms | < 1% | existant ; LCP corrélé |
| `GET /vitrine/evenements` | < 500 ms | < 1200 ms | < 1% | existant |
| `GET /vitrine/billetterie` | < 500 ms | < 1200 ms | < 1% | existant |
| `POST /api/auth/login` | < 400 ms | < 800 ms | < 1% (hors 401 attendus) | bcrypt + DB |
| `GET /api/public/v1/evenements` | < 300 ms | < 600 ms | < 0.5% | existant |
| `GET /api/public/v1/billets` | < 300 ms | < 600 ms | < 0.5% | existant |
| `GET /` dashboard (auth) | < 800 ms | < 1500 ms | < 1% | **à créer** (session cookie) |
| `GET /pilotage` (auth) | < 1000 ms | < 2000 ms | < 1% | **à créer** |
| `GET /api/mouvements` (auth) | < 500 ms | < 1200 ms | < 1% | **à créer** (liste non paginée — surveiller dérive) |
| Parcours checkout public (POST billet) | < 800 ms | < 1500 ms | < 0.5% | **à créer** (idempotence, anti-surres.) |

**Scénarios manquants à ajouter (priorité)** : P1 dashboard+pilotage authentifiés (cookie session), P1 checkout public POST billet (avec header Idempotency-Key), P2 listes métier volumineuses (mouvements/contacts/evenements?all=1), P2 ramp + stress (ramping-arrival-rate), P3 soak 30-60 min (fuite mémoire/connexions).

#### B. Lighthouse (6 pages clés) — Core Web Vitals lab

À lancer sur stack servie (local/VPS), navigateur Chrome stable, profil propre, 3 runs médiane :

```bash
# Exemple (Node/Lighthouse CLI)
npx lighthouse http://localhost:3000/ --output=json --output=html --output-path=./resultats/lh-login --preset=desktop
npx lighthouse http://localhost:3000/login --output=json --output=html --output-path=./resultats/lh-login
npx lighthouse http://localhost:3000/vitrine --output=json --output=html --output-path=./resultats/lh-vitrine
npx lighthouse http://localhost:3000/vitrine/evenements --output=json --output=html --output-path=./resultats/lh-vitrine-evenements
# pages auth : utiliser puppeteer/script de login ou cookie, sinon mesurer en mode public uniquement
# /repondre/<id> : avec un id de démo seedé
```

**Pages cibles** : (1) landing vitrine `/vitrine`, (2) `/login`, (3) dashboard `/` (auth), (4) `/vitrine/evenements`, (5) détail `/vitrine/evenements/<id>` ou `/vitrine/<id>`, (6) `/repondre/<id>` (public).  
**Cibles CWV (R19 §1, 75e p. champ ; en lab viser mieux)** : LCP ≤ 2.5 s (bon) / > 4 s mauvais ; INP ≤ 200 ms / > 500 ms (lab : interagir/TBT proxy) ; CLS ≤ 0.1 / > 0.25. Compléter par TTFB (< 800 ms bon PSI), FCP < 1.8 s.

#### C. Postgres — EXPLAIN ANALYZE (5 requêtes listes majeures)

Sur une base avec données représentatives (seed démo volumétré ou copie anonymisée) :

```sql
-- 1. Evenements à venir (dashboard)
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM evenements
WHERE archive = false AND statut <> 'annule' AND date >= CURRENT_DATE;

-- 2. Liste evenements (API, ordre date desc)
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM evenements ORDER BY date DESC LIMIT 50 OFFSET 0;

-- 3. Billets 30j (dashboard)
EXPLAIN (ANALYZE, BUFFERS)
SELECT date_achat FROM billets WHERE date_achat >= NOW() - INTERVAL '30 days' LIMIT 5000;

-- 4. Mouvements (liste complète actuelle — risque)
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM mouvements ORDER BY date DESC;

-- 5. Audit log utilisateurs actifs 30j (dashboard)
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(DISTINCT utilisateur_id) FROM audit_log WHERE horodatage >= NOW() - INTERVAL '30 days';
```

Capturer plans + temps + buffers avant/après tout ajout d'index. Vérifier utilisation des index `audit_log_horodatage_idx` (0031) sur (5).

#### D. Observabilité stack

- Prometheus : vérifier targets `up` (`app`, postgres-exporter, cadvisor, traefik, blackbox). Confirmer `/metrics` app exposé.
- Grafana : dashboards midaserp-app/db/traefik/unleash chargés ; vérifier panneau health blackbox et taux 5xx.
- Alertmanager : **receivers null** (`monitoring/alertmanager.yml:25-45`) — configurer secrets/receivers hors repo avant prod.
- Sentry : valider DSN env + taux traces 0.1 (`src/sentry.server.config.ts:17`, `src/instrumentation-client.ts:20`).

---

## 5. Synthèse — Top 10 optimisations (impact × effort)

| # | Optimisation | Impact | Effort | Preuve / note |
|---|---|---:|---:|---|
| 1 | **Ajouter index DB sur colonnes de filtre/jointure listes** (evenements(date,archive,statut), billets(evenement_id,statut,date_achat), mouvements(date), paiements(evenement_id,artiste_id), pages_publiques(publie,created_at), erreurs_application(horodatage), FK chaudes) | Élevé (scale) | Faible | §1.1-1.2 ; 7 index seulement en migrations ; FK non indexées. Quick win, à valider EXPLAIN. |
| 2 | **Paginer les listes non bornées** (`/api/mouvements`, `/api/pages-publiques`, `/api/artistes` + autres sans `lirePagination`) ; limiter/encadrer `?all=1` | Élevé | Faible-Moyen | `mouvements/route.ts:14` ; `pages-publiques/route.ts:33-37` ; `artistes/route.ts:13-17` ; seuls evenements/billets paginés. |
| 3 | **Éliminer N+1 ledger** (`listerEcritures`/`annulerEcrituresOrigine`) par fetch groupé des lignes (`WHERE ecriture_id IN (...)`) | Moyen-Élevé (compta) | Moyen | `src/lib/ledger.ts:425-429,510-514`. |
| 4 | **Dashboard : agréger en SQL** (count distinct utilisateurs, série billets) au lieu de ramener 20k/5k lignes en JS | Moyen | Faible | `src/app/page.tsx:157-188` (limits 5000/20000 + traitement JS). |
| 5 | **Généraliser `loading.tsx` shimmer sur surfaces critiques** (root, login, vitrine, pilotage, repondre) puis listes/détails | Moyen (UX perçue) | Faible-Moyen | §0 ; 12/117 seulement, pas de shimmer (`evenements/loading.tsx`). |
| 6 | **Optimiser images vitrine** : `next/image` ou `<img loading="lazy" decoding="async">` + tailles/variants ; éviter photos originales | Moyen-Élevé (LCP vitrine mobile) | Moyen | `src/app/vitrine/[id]/page.tsx:62` `<img>` brut ; pas de `next/image`. |
| 7 | **Font Bebas Neue en WOFF2 + preload** (ou subset) ; garder `display:swap` | Faible-Moyen (LCP/CLS titres) | Faible | `public/fonts/bebas-neue.ttf` 56 Ko ; `globals.css:36-42` TTF only, pas de preload. |
| 8 | **Mesure réelle + scénarios k6 manquants** (dashboard/pilotage/checkout POST/ramp/stress) ; calibrer seuils sur baseline | Élevé (pilotage) | Moyen | `loadtests/` ne couvre que vitrine/login/API publique GET ; constant-vus uniquement. |
| 9 | **Cache/headers assets & public** (Cache-Control immutable pour fonts/static, policy uploads) + vérifier compression réelle derrière Traefik/standalone | Moyen | Faible | `next.config.ts` sans headers cache ; compression non explicite. |
| 10 | **Réduire coût hydration** : audit 85 `"use client"`, extraire îlots interactifs, lazy-load composants lourds (scanner, formulaires riches) | Moyen (TTI/INP) | Moyen-Élevé | 85 clients ; `scanner-billets.tsx` client. À mesurer bundle analyzer. |

**Quick wins (ordre conseillé, faible risque)** : 1 (index après EXPLAIN), 2 (pagination endpoints sans limit), 4 (SQL agrégé dashboard), 7 (WOFF2/preload), 5 vague A (loading critiques), 9 (headers cache).

## 6. Ce qui NE PEUT PAS être jugé sans mesure (honnêteté)

- **Latences réelles p50/p95/p99** des endpoints/pages (DB réelle, réseau, cold/warm, concurrence) — inconnues sans stack live + k6/Lighthouse.
- **Core Web Vitals champ** (LCP/INP/CLS réels utilisateurs, CrUX/PSI) — aucun trafic réel mesuré ; l'audit ne peut que pointer les risques (images non optimisées, font TTF, JS client, pas de skeletons sur pages critiques).
- **Goulots DB réels** (plans EXPLAIN sur données volumineuses, locks, bloat, cache hit ratio, connexions) — dépend du volume et des stats.
- **Taille bundle JS par route / TTI / INP réel** — nécessite `next build` analyse + trace navigateur.
- **Efficacité cache CDN/reverse-proxy/compression** en prod — dépend infra Traefik/VPS.
- **Saturation sous charge** (rate-limit, pool DB, mémoire Node, timeouts) — nécessite stress/ramp/soak.

## 7. Anomalies / limites d'audit

- Environnement Windows PowerShell : certaines commandes Unix (`wc`, `sed`, `tail`, `&&`) indisponibles ; contournements PowerShell/Node utilisés (sans impact sur preuves). 
- `git grep "lirePagination"` ne trouve que 2 routes (evenements, billets) — confirme faible adoption pagination, mais l'exhaustivité « toutes les listes » nécessiterait un passage route par route (non fait exhaustivement).
- Aucun test de perf exécuté (pas de stack) ; aucun fichier modifié hors les 2 livrables.
- Alerte monitoring : Alertmanager receivers = null (volontaire démo) — à brancher avant prod.
- Sentry DSN dépend env ; tracesSampleRate défaut 0.1 confirmé dans code.

## 8. Livrables & git

- `docs/rsi-findings/perf1-optimisation-2027-01-02.md` (ce rapport)
- `docs/rsi-recherches/33-perf1-perf.md` (sources R19)

*Fin de rapport PERF-1.*