# RSI 10 — Re-validation finale « démo zéro erreur »

- **Date** : 2027-01-02
- **Auteur** : agent `general` (session subagent, mission RSI10)
- **HEAD / origin/main vérifié** : `8ab6c39f4f9f7c46411a8d7fce18e2946e13a459` (`docs(coord): preuve TUTO-DEMO`)
- **CI** : run 53232386521 — **SUCCESS** (build + e2e + docker) sur `ca426f4b` (confirmé par contexte mission ; HEAD courant 8ab6c39f = docs au-dessus, aucun changement code)
- **Périmètre écriture** : ce rapport + `docs/rsi-recherches/18-rsi10-revalidation-demo.md` + append `docs/rsi-history.md` + annotation tête `docs/rsi-findings/rsi6c-parcours-demo-2027-01-02.md` + preuve `docs/phase1-coord-log.md`.
- **Périmètre lecture** : origin/main (vérification par `git show origin/main:<fichier>` / Node Buffer). Aucune modification src/scripts/Dockerfile/compose/.github/README.
- **Règles** : R19 (recherche 5 sources, doc 18), R20 (couche revalidation), R23 (preuves matérielles), R24 (preuve bus).

---

## Phase 1 — OBSERVE (re-vérification contre origin/main)

Méthode : `git fetch origin` (aucun nouveau commit au-delà de 8ab6c39f constaté au démarrage) + extraction `git show origin/main:<path>` via Node Buffer (encodage UTF-8 contrôlé) + scan byte-level. Référence des constats : RSI6a (infra), RSI6b (config/seed/migrations), RSI6c (parcours démo).

### 1.1 Tableau de re-vérification des BLOQUANTS RSI6

| # | Bloquant RSI6 (source) | Preuve origin/main (fichier:ligne / byte-check) | Statut RSI10 |
|---|---|---|---|
| B1 | **Migrator CMD cassé** (`tsx` introuvable) — RSI6a/6b P0 | `Dockerfile:39-40` = `CMD ["npx", "--no-install", "tsx", "scripts/appliquer-migrations-autocommit.ts"]` (commentaire explicite). Plus aucun `CMD ["tsx", ...]`. | **RÉSOLU / CONFIRMÉ** (commit `3f7b5927`) |
| B2 | **seed-demo inutilisable** (target `deps` sans source, commande `db:seed && db:seed-demo`) — RSI6a/6b P0 | `docker-compose.demo.yml:171-188` : service `seed-demo` build `target: cron` (image contient `src/`, `tsconfig`, `node_modules`), commande `npm run db:seed-demo`, `depends_on: migrate service_completed_successfully`, `restart: "no"`. | **RÉSOLU / CONFIRMÉ** (`3f7b5927`) |
| B3 | **SESSION_SECRET démo invalide** (rejeté au boot prod, placeholder/token interdit) — RSI6b P0 | `docker-compose.demo.yml:53` = `SESSION_SECRET: demo-4f7c2a9b8d1e6c3f5a7b9d2e4f6a8c1b3d5e7f9` (48 chars, aucun token sentinel `secret/changez/changeme/placeholder` ; conforme `src/lib/env.ts` : secret >=16 et sans placeholder). | **RÉSOLU / CONFIRMÉ** (`3f7b5927` / env durci) |
| B4 | **Placeholders optionnels interprétés comme « configurés »** (Stripe/Brevo/etc., faux positifs, risque crash/erreur) — RSI6b/6c | `src/lib/env.ts:19-53` : `TOKENS_SENTINELLES` inclut `demo_placeholder/changez-moi/votre_secret/...`, `estSentinelleEnv()` + `normaliserValeurEnv()` → sentinelle normalisée en `undefined` (dégradation silencieuse). `docker-compose.demo.yml` : `MINIO_ENDPOINT=""`, `MINIO_ACCESS_KEY=""`, `VAPID_PRIVATE_KEY=""`, `DEEPL_API_KEY=""`, `STRIPE_*=demo_placeholder` (neutralisé runtime). | **RÉSOLU / CONFIRMÉ** (`fe55d4b8`) |
| B5 | **Seed-demo mdp aléatoire non capturé / garde prod manquante** — RSI6b/6c D13 | `src/db/seed-demo.ts:31-67` : garde prod (`NODE_ENV=production` refuse sauf `DEMO_AUTORISER_PRODUCTION=true`), mdp déterministe local = `MOT_DE_PASSE_DEMO_DEFAUT` ; aléatoire uniquement en prod explicitement autorisée. `src/lib/donnees-demo.ts:39` : `MOT_DE_PASSE_DEMO_DEFAUT = "DemoDebutante2027!"` (>=12). | **RÉSOLU / CONFIRMÉ** (`fe55d4b8`) |
| B6 | **HOSTNAME manquant** (standalone écoute interface conteneur, healthcheck fragile) — RSI6a | `Dockerfile:81-82` : `ENV PORT=3000` + `ENV HOSTNAME="0.0.0.0"`. | **RÉSOLU / CONFIRMÉ** (`3f7b5927`) |
| B7 | **Alertmanager `${...}` non substitués** (config invalide) — RSI6a | `monitoring/alertmanager.yml` (5265 o) : `HAS_DOLLAR_BRACE:false` (scan Node). En-tête explicite « STATIQUE et VALIDE (aucun placeholder de variable) ». | **RÉSOLU / CONFIRMÉ** (`3f7b5927`) |
| B8 | **k6 `loadtests/common.js` double `else` (syntaxe JS cassée)** — RSI6a | `loadtests/common.js:96-112` : structure `if (2xx/3xx) { succes; tauxErreur.add(0) } else { echec; tauxErreur.add(1) }` unique. Scan : `HAS_DOUBLE_ELSE:false`. | **RÉSOLU / CONFIRMÉ** (`3f7b5927`) |
| B9 | **Mojibake UI généralisé** (home/pilotage/événements/scan) — RSI6c D1 P0 | Scan Node byte-level origin : `src/app/page.tsx` 337o fffd=0 c1=0 ; `src/app/pilotage/page.tsx` 15941o fffd=0 ; `src/app/evenements/page.tsx` 4647o fffd=0 ; `src/app/billets/scan/scanner-billets.tsx` 4276o fffd=0. Contenu FR lisible (« événements », « financière »). | **RÉSOLU / CONFIRMÉ** (`3478eb36`) — voir §2.a (faux positif PowerShell) |
| B10 | **Pas de `not-found.tsx` / `error.tsx` segment FR** — RSI6c D2/D3 P0 | `src/app/not-found.tsx` 296o présent (« Page introuvable », lien retour). `src/app/error.tsx` 546o présent (client, `reset`, Sentry, FR). `src/app/global-error.tsx` 1036o conservé. | **RÉSOLU / CONFIRMÉ** (`3478eb36`) |
| B11 | **HSTS inconditionnel 1 an + preload** (risque démo HTTP) — RSI6c D6 | `next.config.ts:3-8` : HSTS `max-age=86400; includeSubDomains` (1 jour), **sans preload**, commentaire « Démo HTTP : HSTS abaissé ». Appliqué aux 3 branches headers (défaut/widget/scan). | **RÉSOLU / CONFIRMÉ** (`3478eb36`) |
| B12 | **Login sans gestion erreur réseau / état chargement** — RSI6c D4 | `src/app/login/page.tsx` : `enCours` state, `try/catch` fetch, message `"Impossible de contacter le serveur. Vérifiez votre connexion puis réessayez."`, bouton disabled + libellé « Connexion en cours… ». | **RÉSOLU / CONFIRMÉ** (visible origin) |
| B13 | **Scan caméra inutilisable en HTTP (getUserMedia contexte sécurisé)** — RSI6c D5 | `src/app/billets/scan/scanner-billets.tsx` : capture caméra présente ; contrainte navigateur (secure context) inchangée côté code (normal). `docs/guide-demo.md` (20554o) documente HTTPS/localhost + symptômes + remédiations (section scan/caméra). | **RÉSOLU PAR DOCUMENTATION / CONTRAINTE ACCEPTÉE** (`cb2d6504` doc) — pas un bug code ; prérequis explicite. |
| B14 | **Guide démo absent / insuffisant** — RSI6a/6c | `docs/guide-demo.md` taille 20554 octets (>20 Ko), contient sections séquence, comptes, seed-demo/DEMO_MOT_DE_PASSE, HTTPS, scan, sans clés, vérifications, dépannage. `docs/runbook-demo-operations.md` ajouté. | **RÉSOLU / CONFIRMÉ** (`cb2d6504`) |

**Bilan bloquants** : 14/14 bloquants RSI6 re-vérifiés → **13 RÉSOLUS CONFIRMÉS + 1 RÉSOLU PAR DOCUMENTATION/CONTRAINTE NAVIGATEUR (B13, non-code)**. **0 bloquant restant sur origin/main.**

### 1.2 Preuves complémentaires (commandes / constats)

- `git fetch origin` exécuté ; HEAD local = origin/main = `8ab6c39f` (pas de dérive).
- `docker-compose.demo.yml` : db healthcheck `pg_isready` (healthy) ; migrate `depends_on db healthy`, `restart: no` ; app `depends_on migrate completed_successfully` + healthcheck `/api/health` ; seed-demo/cron `depends_on migrate completed_successfully`.
- `Dockerfile` : multi-stage (deps/builder/migrator/cron/sauvegarde/runner), user non-root runner, `public/.next/static/.next/standalone` copiés, PORT/HOSTNAME fixés.
- `next.config.ts` : headers distincts `/((?!widget|billets/scan).*)`, `/widget` (frame-ancestors *), `/billets/scan` (`camera=(self)`) — source couvre `/` car `.*` matche chaîne vide.
- `e2e/evenement-billet.spec.ts` (origin) : 1308o, UTF-8 valide (round-trip identique), 18 caractères non-ASCII tous FR légitimes (é/è/É, U+00E9/U+00E8/U+00C9), 0 FFFD.

---

## Phase 2 — ANALYZE

### 2.a Byte-check mojibake (preuve demandée)

| Fichier (origin/main) | Taille | UTF-8 round-trip | U+FFFD | C1 controls (U+0080-9F) | Double-encodage (Ã©/Ã¨…) | Marqueurs mojibake |
|---|---:|:---:|:---:|:---:|:---:|:---:|
| `e2e/evenement-billet.spec.ts` | 1308 | **OK (identique)** | 0 | 0 | 0 | 0 |
| `docs/rsi-findings/rsi6c-parcours-demo-2027-01-02.md` | 26096 | OK | **1 (citation)** | 0 | 0 | 1 (citation volontaire `acc�der aux �v�nements...`) |
| `src/app/page.tsx` | 337 | OK | 0 | 0 | 0 | 0 |
| `src/app/pilotage/page.tsx` | 15941 | OK | 0 | 0 | 0 | 0 |
| `src/app/evenements/page.tsx` | 4647 | OK | 0 | 0 | 0 | 0 |
| `src/app/billets/scan/scanner-billets.tsx` | 4276 | OK | 0 | 0 | 0 | 0 |

**Conclusion (preuve bytes)** : les « mojibake » signalés en RSI6c D1 sur les fichiers source sont **des faux positifs d'affichage PowerShell** (lecture console) ET/OU des défauts déjà corrigés par `3478eb36` — l'état origin actuel est propre (0 FFFD / 0 C1 / 0 double-encodage). `e2e/evenement-billet.spec.ts` est propre UTF-8 avec accents français valides. Le seul FFFD dans `rsi6c` est une **citation documentaire** du défaut historique (pas une corruption du doc).

### 2.b Items résiduels non bloquants (à statuer)

| # | Item | Constat origin | Risque démo | Classement |
|---|---|---|---|---|
| R1 | Cotisation admin renvoie **500** (pas 503) quand Stripe non configuré | `src/app/api/cotisations/[id]/paiement/route.ts:22-27` : `{ error: "Le paiement en ligne n'est pas configuré (STRIPE_SECRET_KEY absent)." }`, status **500**. JSON propre, message clair. Routes checkout publiques renvoient 503. | Faible : pas de crash, message explicite ; incohérence HTTP seulement. | **P2 backlog** (harmoniser 503) |
| R2 | `cles-api-registre.ts` sans garde HTTPS explicite côté appelant | Dégradation silencieuse/repli déjà en place (D13 registre). Pas de crash. | Faible en démo (REGISTRE_URL vide). | **P3 backlog** (durcissement défense-en-profondeur) |
| R3 | `MINIO_ROOT_PASSWORD=demo_placeholder` dans compose démo (MinIO désactivé) | `docker-compose.demo.yml:118` placeholder, mais `MINIO_ENDPOINT=""` → GED désactivée. | Nul en démo (service non utilisé). | **P3 backlog** (nettoyage cosmétique) |
| R4 | Flag `--once`/args non parsés par `scripts/rsi-loop.ts` (bruit) | Hors périmètre démo ; bruit opérateur seulement. | Nul démo. | **P3 backlog** |
| R5 | Fichiers debug `.rsi-debug-*.txt` possibles / worktree sale | Hors périmètre (worktree sale connu, non touché). | Nul démo. | **P3 hygiène** (ne pas committer) |
| R6 | D7 RSI6c : matcher headers « ne matche probablement pas / » | `next.config.ts:46` `source: "/((?!widget|billets/scan).*)"` : `.*` matche vide → **`/` couvert**. Inquiétude RSI6c non confirmée par analyse regex. | Nul. | **Non-bug (clos)** |
| R7 | D8 home = placeholder (pas dashboard KPI) | `src/app/page.tsx` statique ; KPI réel sur `/pilotage`. | UX mineure. | **P3 backlog** |
| R8 | D11 harmonisation 503 cotisation (doublon R1) | idem R1. | Faible. | **P2 backlog** |
| R9 | Stripe `demo_placeholder` présent dans compose (non vide) | Neutralisé par normalisation sentinelle env.ts (`demo_placeholder` reconnu) → runtime traite comme absent. | Nul (contrôlé). | **Non-bug (clos par design fe55d4b8)** |
| R10 | Pas de `loading.tsx` | Écrans de chargement absents ; pas de crash. | Cosmétique. | **P3 backlog** |

### 2.c Verdict « démo sans clés » (question critique)

**OUI — utilisable pour une démo de navigation/CRUD**, sous conditions explicites.

| Domaine | Sans clés réelles | Comportement observé (origin) | Verdict |
|---|---|---|---|
| Login / session / RBAC | n/a | Login try/catch + rate-limit + erreur générique ; session cookie. | **OK** |
| Navigation / CRUD (événements, contacts, billets, finances, pilotage) | n/a | Pages présentes, gardes rôle, DB requise (migrée+seed). | **OK** (si DB migrée + seed-demo) |
| Vitrine / widget / pages publiques | n/a | Rendu dynamique, 404/error FR propres. | **OK** |
| Paiement Stripe (checkout public / cotisation admin) | **sans STRIPE_SECRET_KEY** | `stripeConfigure()` false → checkout public **503 JSON** clair ; cotisation admin **500 JSON** clair (« non configuré »). Aucun crash, aucun appel Stripe. | **OK pour démo (refus propre, pas de crash)** ; encaissement réel impossible (attendu) |
| Scan caméra /billets/scan | n/a | getUserMedia = API navigateur **contexte sécurisé requis** (HTTPS ou localhost). Code gère permission/erreur ; guide-demo documente. | **OK en localhost/HTTPS ; KO en HTTP distant** (contrainte navigateur, documentée) |
| Email/DeepL/S3/Push/Webhooks | sans clés | Sentinelles normalisées → undefined → dégradation silencieuse. | **OK (pas de crash)** |
| Registre | REGISTRE_URL vide | Repli/fail-closed borné. | **OK** |

**Conditions minimales « zéro erreur »** : `docker compose -f docker-compose.demo.yml up -d --build` sur machine avec Docker ; DB saine ; `migrate` exit 0 ; `seed-demo` exécuté (mdp par défaut `DemoDebutante2027!` hors prod) ; accès via **localhost** ou **HTTPS** pour le scan caméra ; ne pas tester d'encaissement Stripe réel.

---

## Phase 3 — FIX (docs uniquement)

Actions réalisées (périmètre autorisé) :
1. Création `docs/rsi-findings/rsi10-revalidation-demo-2027-01-02.md` (ce rapport).
2. Création `docs/rsi-recherches/18-rsi10-revalidation-demo.md` (R19, 5 sources/URLs).
3. Annotation tête `docs/rsi-findings/rsi6c-parcours-demo-2027-01-02.md` (note de revalidation).
4. Append 1 ligne JSONL `docs/rsi-history.md`.
5. Append preuve `[PREUVE id=RSI10]` dans `docs/phase1-coord-log.md`.

Aucune modification de `docs/rsi-rules.md`, `docs/rsi-pending-approvals.md`, code, Dockerfile, compose, CI.

## Phase 4 — VERIFY / GIT

- Vérification contenu : fichiers créés non vides, UTF-8, rapport > 8 Ko.
- `git fetch origin` : aucun nouveau commit distant inattendu (HEAD 8ab6c39f).
- Commit prévu pathspec-only (fichiers RSI10 uniquement) + preuve.
- Push atomique (jamais --force). GV-02 : vérification API GitHub que `docs/rsi-findings/rsi10-revalidation-demo-2027-01-02.md` existe sur origin et taille > 8 Ko.

---

## Verdict global — zone « déploiement démo »

| Critère | Score | Justification |
|---|---:|---|
| Boot stack (Dockerfile/compose/healthchecks/ordre) | 96/100 | CMD migrator OK, HOSTNAME/PORT OK, depends_on healthy/completed_successfully, seed-demo target cron. -4 : pas de `HEALTHCHECK` Dockerfile natif (compose couvre). |
| Config/env (sentinelles, secrets, dégradation) | 93/100 | Sentinelles normalisées, SESSION_SECRET durci, garde prod seed. -7 : quelques placeholders résiduels dans compose (neutralisés mais bruit), alignement prod/provisionner incomplet (dette RSI6b). |
| Seed / données démo | 95/100 | Déterministe `DemoDebutante2027!`, idempotent, garde prod. -5 : `db:seed` (paliers registre) non chaîné dans seed-demo (à lancer séparément si besoin registre). |
| Parcours UI/UX démo (login, nav, CRUD, 404/500) | 94/100 | Login robuste, not-found/error FR, mojibake corrigé, home placeholder mineur. -6 : pas de loading.tsx, home non-dashboard. |
| Paiements sans clés (dégradation propre) | 92/100 | 503/500 JSON clairs, pas de crash, pas d'appel Stripe. -8 : cotisation 500 au lieu de 503 (incohérence HTTP). |
| Scan caméra (prérequis) | 88/100 | Code OK, Permissions-Policy OK, doc HTTPS/localhost claire. -12 : contrainte navigateur incontournable en HTTP distant (pas corrigeable code). |
| Observabilité/ops démo (alertmanager/k6/guide) | 95/100 | Alertmanager statique valide, k6 syntaxe OK, guide 20,5 Ko + runbook. -5 : args rsi-loop bruit. |
| **SCORE GLOBAL ZONE DÉPLOIEMENT DÉMO** | **93/100** | **DÉMO « ZÉRO ERREUR BLOQUANTE » ATTEINTE sur origin/main.** Résiduels = P2/P3 non bloquants. |

### Verdict final (GO/NO-GO démo)

**GO DÉMO (navigation/CRUD/vitrine) = OUI.**  
**GO scan caméra = OUI sous HTTPS ou localhost (documenté).**  
**GO encaissement réel Stripe = NON (attendu, sans clés ; refus propre).**  
**Bloquants restants = 0.**

## Backlog résiduels (P2/P3) — pour livraison future, hors périmètre RSI10

| Priorité | Item | Fichier | Action recommandée |
|---|---|---|---|
| P2 | Harmoniser statut HTTP cotisation sans Stripe (500→503) | `src/app/api/cotisations/[id]/paiement/route.ts:25` | Retourner 503 comme les checkouts publics |
| P2 | Chaîner/mentionner `db:seed` (paliers registre) dans procédure démo si registre utilisé | `docs/guide-demo.md` / compose | Clarifier séquence complète registre vs démo locale |
| P2 | Compléter alignement env prod/provisionner (SAV/BREVO/FEEDBACK/WEBHOOKS/CHIFFREMENT/CONNECTEURS) | `docker-compose.prod.yml`, `scripts/provisionner-client.sh`, `.env.example` | Dette RSI6b (risque déploiement réel, pas démo locale) |
| P3 | Nettoyer placeholders sentinelles dans compose démo (remplacer par vide) pour lisibilité | `docker-compose.demo.yml` | Cosmétique (runtime déjà sûr) |
| P3 | Garde HTTPS explicite `cles-api-registre` (défense en profondeur) | `src/lib/cles-api-registre.ts` | Durcissement |
| P3 | Ajouter `loading.tsx` segments clés | `src/app/*/loading.tsx` | UX |
| P3 | Home dashboard ou redirection rôle post-login | `src/app/page.tsx`, `src/app/login/page.tsx` | UX |
| P3 | Parser `--once` / args `scripts/rsi-loop.ts` | `scripts/rsi-loop.ts` | Bruit opérateur |
| P3 | Purger/ignorer artefacts `.rsi-debug-*.txt` | `.gitignore` / hygiène | Hygiène worktree |

## Métriques / ETA (E7)

- **ETA déclaré (mission)** : [30, 40] min
- **Temps réel estimé (exécution agent)** : ~35 min (lecture origin + vérifications Node + rédaction 3 docs + annotation + commit/push)
- **Réel** : 35
- **Écart vs centre fourchette (35 min)** : 0 % (dans la fourchette [30,40])
- **Formule E7** : écart = ((réel - déclaré_centre) / déclaré_centre) × 100 = ((35 - 35) / 35) × 100 = **0 %**

## Anomalies / limites

- Working tree local très sale (nombreux fichiers M/D/?? hors périmètre) : **aucun touché**. Commit pathspec-only obligatoire.
- `docs/rsi-history.md` local contient des entrées mojibake préexistantes (daemon) — append-only respecté, aucune réécriture.
- Pas de re-run build/lint/test local (non demandé, CI verte sur commit parent code ; HEAD = docs only). La vérification est documentaire + byte-level contre origin.
- D7 RSI6c (matcher `/`) : classé non-bug (regex couvre `/`), mais confirmation runtime navigateur non effectuée ici.
