# RSI 6b — Audit extra-deep Config/Env + Seed + Migrations (déploiement démo)

**Date :** 2027-01-02  
**Périmètre :** `.env.example`, `docker-compose.yml`, `docker-compose.demo.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`, `scripts/check-env-alignment.mjs`, `scripts/check-migrations-journal.mjs`, `scripts/check-api-protection.mjs`, `scripts/appliquer-migrations-autocommit.ts`, `src/db/seed.ts`, `src/db/seed-demo.ts`, `src/db/creer-administrateur.ts`, `src/db/creer-editeur.ts`, `src/lib/env.ts`, `src/instrumentation.ts`, `src/lib/donnees-demo.ts`, `Dockerfile`, `drizzle/*` (journal + SQL), `package.json` (scripts), usages `process.env.*` dans `src/` et `scripts/` (hors tests).  
**Mode :** LECTURE SEULE code/config ; écriture uniquement ce rapport + `docs/rsi-recherches/14b-rsi6b-config-seed.md`.  
**R19 :** `docs/rsi-recherches/14b-rsi6b-config-seed.md` (3 axes, 5 sources/axe).

---

## Synthèse exécutive

| Zone | Score | Verdict |
|---|---:|---|
| 1. Cohérence env (contrat + runtime + compose/demo/prod/provision) | **38/100** | Contrat env fragmenté : check align incomplet (sens unique, ignore demo, ne fail pas) ; plusieurs vars requises/prod manquantes des overlays ; **placeholders démo invalides au boot prod**. |
| 2. Chaîne migrations (fresh DB, journal, runner, lancement Docker) | **62/100** | Journal/SQL cohérents (41/41, pas de BOM, pas d'orphelin) et runner idempotent ; **mais la commande migrator Docker est très probablement cassée (`tsx` hors PATH)** et pas de verrou advisory. |
| 3. Seed démo / bootstrap admin | **45/100** | `db:seed` idempotent ; `seed-demo` idempotent avec garde prod + génération mdp ; **le service demo `seed-demo` ne peut pas s'exécuter (image `deps` sans source)**. |
| 4. Données/runtime (volumes, uploads, wasm, cron, boot logs) | **78/100** | Volumes/chemins OK, cron dégrade silencieusement sans DeepL, wasm hors `public/` ; risques résiduels sur validation env au boot et images sans binaire `tsx`. |
| 5. Scripts check:env / check:migrations / check:api | **40/100** | Utiles mais non bloquants/incomplets : ne couvrent pas la démo, pas le sens inverse, pas le contenu/format, et `check:api`/`check:env` sortent 0 même en écart. |
| **GLOBAL config/seed/migrations (démo « zéro erreur »)** | **52/100** | **NON PRÊT « zéro erreur »** : 3 bloqueurs de déploiement démo probables + 1 bloqueur d'alignement prod. |

**Preuves clés (exécutées en lecture) :**
- `drizzle/*.sql` : 41 fichiers, **0 BOM** (scan EF BB BF). Journal `_journal.json` : 41 entrées, `idx 0..40`, dernier `idx=40 -> 0041_webhooks_stripe_traites`, pas de `0033`, `0034` présent.
- `node scripts/check-migrations-journal.mjs` → `Toutes les entrées du journal ont un fichier SQL correspondant et vice-versa.` (exit 0).
- `npm run check:migrations` (package.json) pointe `scripts/check-migrations-journal.mjs` (cohérence nom). `check:env` pointe `scripts/check-env-alignment.mjs`. `check:api` pointe `scripts/check-api-protection.mjs`.

---

## Zone 1 — Cohérence env (score 38/100)

### 1.1 Contrat & surfaces comparées

| Surface | Rôle | Observations |
|---|---|---|
| `.env.example` | Contrat documentaire | Couvre une grande partie des vars, **mais mojibake/encodage corrompu** visible et **variables manquantes** (voir matrice). |
| `docker-compose.yml` (base) | dev/standalone + base prod overlay | Définit DB/SESSION requis, app+minio+cron+sauvegarde. `MINIO_ENDPOINT` par défaut `minio` (`docker-compose.yml:79`). App dépend de `migrate` + `minio` healthy. |
| `docker-compose.demo.yml` | démo isolée | Complet côté vars (nombreuses), mais **placeholders invalides pour la validation runtime** et service `seed-demo` non exécutable. |
| `docker-compose.prod.yml` | overlay prod (Traefik) | Ne porte qu'un sous-ensemble (quotas/pages/stripe/registre/cles-api/unleash/sentry). **Oublis majeurs** vs base/.env.example. |
| `scripts/provisionner-client.sh` | provisionnement client | Exporte/passe un sous-ensemble (pas de SAV/BREVO/FEEDBACK/WEBHOOKS/SAUVEGARDE/WHATSAPP/UNIVERSIGN/VAPID/PURGE/DEMO/...). |
| `scripts/check-env-alignment.mjs` | garde-fou | Compare **uniquement** `.env.example` → (`docker-compose.yml` ∪ `docker-compose.prod.yml` ∪ `provisionner-client.sh`). Ignore `docker-compose.demo.yml`, ignore le code, ignore le sens inverse, **exit 0 même en écart** (`scripts/check-env-alignment.mjs:65`). |
| `src/lib/env.ts` | validation boot (Node runtime) | Valide le format ; **rejette les secrets contenant `changez-moi/votre_secret/changeme/example/secret` ou <16 chars** (`src/lib/env.ts:47-64`). En prod : throw si invalide / manquant `DATABASE_URL`/`SESSION_SECRET` (`src/lib/env.ts:207-239`). En dev : warning non bloquant. |

### 1.2 Matrice env (variables significatives)

Légende : **Req** = requis pour démarrer sans erreur ; **Opt** = optionnel (dégradation silencieuse attendue) ; **Dégrad. vérifiée** = le code gère l'absence sans crash (constat lecture). `?` = non prouvé exhaustivement.

| Variable | Req/Opt | `.env.example` | base compose | demo compose | prod compose | provisionner | `env.ts` | Dégrad. vérifiée | Note |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|---|
| `DATABASE_URL` | Req | ✅ | ✅ | ✅ | (hérite base) | (hérite base) | ✅ format | n/a | Base/ demo OK. |
| `SESSION_SECRET` | Req | ✅ | ✅ requis | ✅ **MAIS invalide** | (hérite base) | ✅ passé | ✅ secret min16+anti-placeholder | n/a | **Démo : contient `secret` → rejeté au boot prod**. |
| `DB_PASSWORD` | Req (compose/db) | ✅ | ✅ requis | ✅ (db) | (hérite) | ✅ arg | ✅ secret | n/a | Demo `demo_password` = 13 chars (invalide selon schéma, mais var non injectée à l'app). |
| `CLIENT_ID` | Opt (contexte client) | ✅ | ❌ | ✅ vide | ✅ | ✅ | ✅ texte | ✅ (registre-cache/modules-client renvoient indisponible) | |
| `REGISTRE_URL` | Opt | ✅ | ❌ | ✅ vide | ✅ | ✅ | ✅ urlHttp | ✅ repli D13 | |
| `REGISTRE_SECRET` | Opt (S2S store) | ✅ | ❌ | ✅ placeholder | ❌ | ❌ | ✅ secret | ⚠️ routes store exigent secret si configuré ; placeholder passe schéma mais n'a pas de sens métier | Manque prod/provisionner. |
| `CLES_API_CLE_INTERNE` | Opt (registre+client) | ✅ | ❌ | ✅ placeholder | ✅ | ✅ | ✅ secret | ✅ (refus 503/401 côté registre, repli côté client) | |
| `SAV_S2S_CLE_INTERNE` | Opt | ✅ | ❌ | ✅ placeholder | ❌ | ❌ | ❌ absent schéma | ✅ (routes 503 / repli D13) | **Absent prod/provisionner/env.ts**. |
| `BREVO_QUOTA_CLE_INTERNE` | Opt (registre only) | ✅ | ❌ | ✅ placeholder | ❌ | ❌ | ✅ secret | ✅ attendu repli | Manque prod/provisionner (registre). |
| `BREVO_CLE_API_TRANSACTIONNEL` | Opt | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ texte | ✅ (`notification-feedback.ts` teste présence) | Manque partout sauf .env.example. |
| `FEEDBACK_EMAIL_DESTINATAIRE/EXPEDITEUR` | Opt | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ texte | ✅ | |
| `STRIPE_SECRET_KEY` | Opt | ✅ | ❌ | ✅ `demo_placeholder` | ✅ | ✅ | ✅ texte | ⚠️ `stripe.ts` considère configuré si non vide (`Boolean`) | **Placeholder non vide = "configuré" → appels Stripe voués à l'échec si utilisés**. |
| `STRIPE_WEBHOOK_SECRET` | Opt | ✅ | ❌ | ✅ `demo_placeholder` | ✅ | ✅ | ✅ texte | ⚠️ webhook vérifiera signature avec mauvaise clé | Démo : webhook Stripe cassé si appelé. |
| `WEBHOOKS_DISPATCH_SECRET` | Opt | ✅ | ✅ base/cron | ✅ placeholder | ❌ | ❌ | ✅ texte | ✅ (503 si absent) | Manque prod/provisionner. |
| `DEEPL_API_KEY` | Opt | ✅ | ✅ cron | ✅ vide | ❌ | ✅ | ✅ texte | ✅ (`traduire-vitrine.ts` sort proprement) | |
| `VITRINE_LANGUES_CIBLES` | Opt | ✅ | ✅ cron | ✅ `en` | ❌ | ✅ | ✅ texte | ✅ | |
| `VAPID_*` | Opt | ✅ | ❌ | ✅ vide/pub/subject | ❌ | ❌ | ✅ | ✅ (`push.ts` retourne si incomplet) | `VAPID_SUBJECT` défini en demo (mailto) mais clés vides → désactivé (OK). |
| `UNIVERSIGN_*` | Opt | ✅ | ❌ | ✅ vide | ❌ | ❌ | ✅ | ✅ (`universign.ts` teste clé) | |
| `WHATSAPP_*` | Opt | ✅ | ❌ | ✅ vide | ❌ | ❌ | ✅ | ✅ (`whatsapp.ts` teste token+phone) | |
| `SENTRY_*` / `NEXT_PUBLIC_SENTRY_*` | Opt | ✅ | ✅ build args | ✅ vides | ✅ DSN only | ✅ DSN only | ✅ | ✅ | DSN vide = no-op. |
| `OPENREPLAY NEXT_PUBLIC_*` | Opt | ✅ | ✅ build args | ✅ vides | ❌ | ✅ | ✅ | ✅ | |
| `MINIO_*` | Opt (GED) | ✅ | ✅ défauts | ✅ vides/endpoint vide | ❌ | partiel (password) | ✅ | ✅ (`documents-stockage.ts` désactivé sans endpoint) | Base force `MINIO_ENDPOINT=minio` par défaut → attend minio. Demo met endpoint vide → GED locale. |
| `PLAFOND_DOCUMENTS_*` | Opt | ✅ | ✅ | ✅ vide | ✅ | ✅ | ✅ entier | ✅ | |
| `PURGE_*_HEURES` | Opt | ✅ | ❌ | ✅ | ❌ | ❌ | ✅ entier | ? (script cron lit env) | Non injecté base/prod/provisionner. |
| `SAUVEGARDE_*` | Opt | ✅ | ✅ service sauvegarde | ✅ vides | ❌ | ❌ | ✅ | ✅ (script sort si incomplet, à confirmer) | |
| `PAGES_PUBLIQUES_*` / `PLAFOND_*` | Opt | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | |
| `MASQUER_BADGE_MIDASERP` | Opt | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ bool | ✅ | |
| `VITRINE_PORTFOLIO_ACTIVE` | Opt | ✅ | ❌ | ✅ false | ✅ | ✅ | ✅ bool | ✅ (repli env var, borné T-030) | |
| `UNLEASH_*` | Opt | ✅ | ✅ base | ✅ vide | ✅ (URL par défaut + token) | ❌ | ✅ | ✅ (client null si URL absente) | Prod met `UNLEASH_URL` par défaut `http://unleash:4242/api/` (`docker-compose.prod.yml:45`) : en prod sans Unleash réel, appel réseau échouera mais code repli (à confirmer). |
| `DEMO_MODE` / `DEMO_AUTORISER_PRODUCTION` / `NEXT_PUBLIC_DEMO` | Opt (démo) | ❌ **absent** | ❌ | ✅ | ❌ | ❌ | ❌ absents schéma | n/a | **Variables démo non documentées dans `.env.example` ni validées par `env.ts`.** |
| `DB_POOL_MAX` / `DB_IDLE_TIMEOUT` | Opt | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (`Number(...)` avec défaut) | Non documentées. |
| `NEXT_PUBLIC_DEMO` | Opt | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | n/a | Build-arg non prévu Dockerfile (contrairement SENTRY/OPENREPLAY). |
| `SAV_RESET_CLIENT_ID`, `TEST_*`, `RSI_JSON_OUTPUT`, `VITEST` | Interne/test | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | n/a | Hors contrat déploiement (normal), mais polluent l'inventaire env. |
| `SENTRY_RELEASE/ENVIRONMENT` (server) build/runtime | Opt | ✅ | ❌ runtime (args build seulement) | ✅ vides | ❌ | ❌ | ✅ | ✅ | |
| `CONNECTEURS_PROSPECTION_CLE` | Opt | ✅ (dans code/env?) | ✅ base/cron | ✅ placeholder | ❌ | ❌ | ✅ | ✅ (garde sur secret) | Présent .env.example ? **non trouvé dans `.env.example`** (mais utilisé code/compose). |
| `CHIFFREMENT_CLE` | Opt/sensible | ❌ absent .env.example | ❌ | ❌ | ❌ | ❌ | ❌ absent schéma | ⚠️ (`chiffrement.ts` lit la clé ; comportement si absent à confirmer) | Variable sensible utilisée en code, non contractualisée. |
| `API_PUBLIQUE_CLE_PRIVEE` | Opt (registre) | ✅ | ❌ | ✅ placeholder | ❌ | ❌ | ✅ texte | ✅ (jeton-api-publique gère absence) | Placeholder invalide comme vraie clé. |
| `API_PUBLIQUE_CLE_PUBLIQUE` | Opt | ✅ | ❌ | ✅ placeholder | ✅ | ✅ | ✅ texte | ✅ | |
| `CLIENT_NOM`/`CLIENT_CONTACT_RGPD`/`EDITEUR_*`/`HEBERGEUR_*`/`ASSOCIATION_SIREN` | Opt (mentions) | partiel | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ (fallbacks dans pages) | Non contractualisées dans check. |

**Constat synthétique matrice :** le « contrat » est dispersé. `check-env-alignment` ne voit pas ~beaucoup de variables réellement consommées par le code/compose demo (DEMO_*, SAV_*, BREVO_CLE_API_TRANSACTIONNEL, CONNECTEURS_PROSPECTION_CLE, CHIFFREMENT_CLE, DB_POOL_MAX, NEXT_PUBLIC_DEMO, etc.). `docker-compose.prod.yml`/`provisionner-client.sh` omettent plusieurs variables opérationnelles présentes en base/demo.

---

## Zone 2 — Chaîne de migrations (score 62/100)

### 2.1 Cohérence journal / fichiers SQL

| Contrôle | Résultat | Preuve |
|---|---|---|
| Nombre de fichiers `drizzle/*.sql` | **41** | `Get-ChildItem drizzle -Filter '*.sql'` |
| Nombre d'entrées journal | **41** (`idx 0..40`) | `drizzle/meta/_journal.json` |
| Tag↔fichier SQL cohérents | **PASS** | `node scripts/check-migrations-journal.mjs` exit 0 |
| Orphelins SQL / entrées sans fichier | **Aucun** | script + contrôle manuel |
| Gap `0033` | **Absent (réconcilié)**, `idx 33 -> 0034_add_fk_cles_api_brevo_quota` | journal |
| BOM UTF-8 (EF BB BF) sur tous les SQL | **0 / 41** | scan bytes PowerShell |
| Continuité des `idx` | **0..40 continu** (pas de 41) | journal |
| Snapshots meta | Présents jusqu'à `0041_snapshot.json` (0033 absent, 0034 présent) | `drizzle/meta/` |

### 2.2 Runner `scripts/appliquer-migrations-autocommit.ts`

Points positifs :
- Hash SHA-256 du contenu SQL **brut complet** (compatible drizzle-kit) (`computeDrizzleHash`).
- Bookkeeping `drizzle.__drizzle_migrations` (`id serial, hash text, created_at bigint`) — compatible drizzle-kit.
- Idempotence : skip si hash déjà présent **ou** `created_at/when` déjà présent.
- Exécution **autocommit** statement par statement (split sur `--> statement-breakpoint`) — compatible `ALTER TYPE ... ADD VALUE`.
- Échec bruyant : log erreur + `process.exitCode=1`.
- `max:1` connexion.

Risques / limites :
- **Pas de verrou advisory Postgres** : deux runners concurrents peuvent appliquer en double / se courir après (risque théorique en déploiement multi-instance ou relance manuelle). Mitigé par dépendance compose one-shot, mais pas sûr.
- Pas de `lock_timeout`/`statement_timeout` explicite.
- `main()` fait `process.exitCode=1` mais ne force pas `process.exit(1)` ; en cas de handles pendants (peu probable, `sql.end()` est en finally) le process pourrait ne pas sortir. Risque faible.
- Utilise `tsx` (TypeScript direct) — impose que `tsx` soit exécutable dans l'image.

### 2.3 Lancement réel en déploiement

| Déploiement | Qui lance les migrations ? | Comment | Évaluation |
|---|---|---|---|
| `docker-compose.yml` | service `migrate` (one-shot) | `target: migrator`, `CMD ["tsx","scripts/appliquer-migrations-autocommit.ts"]` (`Dockerfile:32-39`), `depends_on db healthy`, `restart: "no"` (`docker-compose.yml:14-25`). App dépend `migrate condition: service_completed_successfully` (`docker-compose.yml:125-129`). | **Schéma correct** (step one-shot avant app). **Exécution fragile**. |
| `docker-compose.demo.yml` | service `migrate` (one-shot) | idem, `depends_on db healthy`; app attend migrate OK (`docker-compose.demo.yml:28-39,157-165`). | Idem. |
| `docker-compose.prod.yml` | overlay de base | n'ajoute pas de migrate ; hérite du service base. | OK si base utilisée. |
| Hors Docker local | manuel | `npm run db:migrate` = `drizzle-kit migrate` (package.json) ; README indique `npm run db:migrate` à la main. | **Deux runners différents** : Docker/CI-cible utilisent `appliquer-migrations-autocommit.ts` (autocommit), local `drizzle-kit migrate` (transactionnel). Risque de divergence de comportement sur migrations sensibles. |

**Constat « échoue silencieusement / double » :** le service migrate est `restart: "no"` + `service_completed_successfully` → un échec sera **bruyant** (conteneur en erreur, app ne démarre pas). Le doublon est limité par l'idempotence hash/when, pas par lock.

---

## Zone 3 — Seed démo / bootstrap admin (score 45/100)

### 3.1 `db:seed` (`src/db/seed.ts`)

- Contenu : insère paliers `GRILLE_PALIERS` manquants (`filtrerPaliersManquants`) + crée/réutilise compte Brevo Essentiel + met à jour paliers `essentiel` avec plafond.
- **Idempotence : OUI.** Paliers : insert seulement les manquants (clé logique palier+typeStructure). Compte Brevo : recherche par nom, réutilise si existant. Mise à jour paliers essentiels : update déterministe.
- Garde d'exécution : `if (import.meta.main && !process.env.VITEST)` (ligne 75). `process.exit(0/1)`.
- Risque : dépend de la DB et du schéma migré ; pas de transaction globale (mais opérations idempotentes). Pas de garde `NODE_ENV production` (seed de référence, pas démo).

### 3.2 `db:seed-demo` (`src/db/seed-demo.ts` + `src/lib/donnees-demo.ts`)

- Garde prod : `verifierAutorisationSeedDemo()` refuse en `NODE_ENV=production` sauf `DEMO_AUTORISER_PRODUCTION=true` (`src/lib/donnees-demo.ts:47-66`). **Correct.**
- Mot de passe : `DEMO_MOT_DE_PASSE` sinon génération aléatoire forte (24 octets base64url, >=16 chars). Validation min 12.
- Idempotence : **majoritairement oui**.
  - Comptes utilisateurs (5 profils, clé = email) : update si existant, insert sinon. **Mais réapplique le hash du mot de passe du run** → rejouer sans `DEMO_MOT_DE_PASSE` **change les mots de passe** (rotation implicite). Comportement à connaître.
  - Lieu/artiste/événement/contact/adherent : recherche par clé naturelle, réutilise si existant.
  - Cotisation : existence par (adherentId, année). Billet : (evenementId, contactId). Paiement : (evenementId, artisteId, role). Mouvement : par `poste` (clé naturelle faible, mais stable pour la démo).
- Données créées : 5 comptes (admin/gestionnaire/mc/artiste/pilotage), lieu, artiste, événement, contact, billet, adhérent, cotisation, paiement, mouvement. Couvre les rôles utiles à la démo.
- Sortie : affiche le mot de passe généré une seule fois en log (`console.log` final).

### 3.3 `db:creer-admin` (`src/db/creer-administrateur.ts`)

- Requis : `ADMIN_EMAIL`, `ADMIN_MOT_DE_PASSE` (min 12). `ADMIN_NOM` optionnel. Rejouable : met à jour le hash/nom/rôle/actif si existant.
- **Idempotent/réjouable : OUI.**

### 3.4 Séquence démo recommandée (vérifiée)

| Étape | Commande / service | Prérequis | Idempotent | Statut démo |
|---:|---|---|:---:|---|
| 1 | `docker compose -f docker-compose.demo.yml up -d` (db) | Docker | n/a | OK (postgres:17-alpine, healthcheck). |
| 2 | service `migrate` (auto) | DB healthy | Oui (hash/when) | **RISQUE BLOQUANT** : CMD `tsx` possiblement introuvable dans image migrator. |
| 3 | service `seed-demo` (auto, après migrate OK) | migrate OK, schema en place | Oui (avec rotation mdp si non fixé) | **BLOQUANT** : image `deps` ne contient pas `src/` ni `tsconfig.json` → `npm run db:seed` échoue (`src/db/seed.ts` absent). |
| 4 | service `app` (auto, après migrate OK) | migrate OK | n/a | **BLOQUANT** : `SESSION_SECRET` demo rejeté par `verifierEnvAuDemarrage()` en `NODE_ENV=production`. |
| 5 | (optionnel) `db:creer-admin` manuel | DB migrée | Oui | Non prévu par compose demo ; seed-demo crée déjà un admin. |
| 6 | service `cron` | migrate OK | n/a | Démarre, mais scripts tsx via `npx` (OK) ; DeepL absent => no-op. |

**Séquence recommandée (cible) :** `migrate` → `db:seed` (référence) → `db:seed-demo` (données démo + comptes) → `app`. C'est bien l'intention du compose démo (`docker-compose.demo.yml:171-188`), mais l'implémentation Docker est cassée (étapes 2-4).

---

## Zone 4 — Données / runtime (score 78/100)

- **Uploads** : volume `uploads_data:/app/public/uploads` (demo: `demo_uploads_data`) ; Dockerfile crée `public/uploads` et `chown nextjs:nodejs` (`Dockerfile:95-96`). Écriture au premier upload : OK si volume monté avec bons droits (Linux ok ; Desktop généralement ok). Pas d'upload dans le chemin de boot.
- **WASM modules** : volume `wasm_modules_data:/app/wasm-modules`, hors `public/` (`Dockerfile:95-96`, compose). Jamais servis statiques par Next (pas sous `public/`). OK.
- **Documents/chatter** : volumes dédiés, dossiers créés dans image (`stockage/documents`, `stockage/chatter`). MinIO optionnel ; demo met `MINIO_ENDPOINT=""` => stockage local selon code (dégradation prévue).
- **Cron `traduire-vitrine.ts`** : sort proprement si `DEEPL_API_KEY` absent (`"DEEPL_API_KEY non défini : rien à traduire."`) ou si `VITRINE_LANGUES_CIBLES` vide. **Dégradation silencieuse/propre OK.** Planifié 3h (`Dockerfile:53`).
- **Autres crons** : utilisent `npx tsx` (résolution locale npm) — cohérent. Tous après migrate dans compose.
- **Boot app** : `instrumentation.ts` appelle `verifierEnvAuDemarrage()` en runtime nodejs (`src/instrumentation.ts:10-15`). En prod, variables invalides/manquantes critiques => throw => crash au boot (voulu pour la sûreté, mais fatal en démo avec placeholder actuel).
- **Healthcheck** : `/api/health` utilisé par compose (base + demo). Dépend de l'app démarrée.
- **Réseau démo** : isolé `midaserp_demo_network` (bridge) — OK.

---

## Zone 5 — Scripts `check:*` (score 40/100)

| Script | Ce qu'il valide réellement | Ce qu'il ne valide pas | Couvre la démo ? |
|---|---|---|---|
| `scripts/check-env-alignment.mjs` (`npm run check:env`) | Chaque variable présente dans `.env.example` est référencée dans `docker-compose.yml` OU `docker-compose.prod.yml` OU `scripts/provisionner-client.sh` (regex `KEY:` / assignation). | Sens inverse (var dans compose/code absente de `.env.example`) ; `docker-compose.demo.yml` ; valeurs/placeholders ; présence effective dans `environment:` des services ; cohérence avec `process.env.*` du code ; n'échoue pas (`process.exit(0)` même en écart, ligne 65). | **Non** |
| `scripts/check-migrations-journal.mjs` (`npm run check:migrations`) | Bijection entre tags du journal et fichiers `drizzle/*.sql`. | Continuité idx, doublons idx/when, hash, BOM, SQL exécutable, snapshots meta, présence de `drizzle-kit migrate` vs runner autocommit, verrou. | Partiel (structure, pas exécution) |
| `scripts/check-api-protection.mjs` (`npm run check:api`) | Rapport routes `route.ts` contenant au moins un identifiant de vérificateur connu. | Routes réellement protégées (peut faux positif sur chaîne présente), routes publiques intentionnelles, authz correcte, sensibilité. **Exit 0 toujours** (ligne 63) même si non protégées. | Non (pas lié démo) |

---

## Tableau des erreurs potentielles (déploiement démo)

| Fichier:ligne | Variable / étape | Erreur au déploiement | Sévérité | Correctif |
|---|---|---|---|---|
| `Dockerfile:39` | Étape migrations (service `migrate`) | `CMD ["tsx", "scripts/appliquer-migrations-autocommit.ts"]` : `tsx` n'est pas sur le PATH (devDependency, pas binaire global) → **container migrate échoue au démarrage** (`executable file not found`), donc app/cron/seed-demo bloqués par `service_completed_successfully`. | **BLOQUANT** | Utiliser `CMD ["npx","tsx","scripts/appliquer-migrations-autocommit.ts"]` ou `["node_modules/.bin/tsx", ...]` ou `node --import tsx ...` ; aligner avec le cron qui utilise `npx tsx`. |
| `docker-compose.demo.yml:171-176` | Étape seed démo (`seed-demo`) | Service build `target: deps` puis exécute `npm run db:seed && npm run db:seed-demo` ; l'image `deps` ne contient que `package*.json` + `node_modules` (pas `src/`, pas `tsconfig.json`, pas `drizzle/`). **Fichiers seed introuvables → échec immédiat.** | **BLOQUANT** | Créer une cible image dédiée (copiant `src/`, `tsconfig.json`, `drizzle.config.ts` si besoin, scripts) ou réutiliser `builder`/image adaptée ; ou monter le code en dev. Vérifier aussi la résolution `tsx` via npm script (OK) mais présence sources obligatoire. |
| `docker-compose.demo.yml:51` + `src/lib/env.ts:47-64,207-239` + `src/instrumentation.ts:13` | `SESSION_SECRET=demo_session_secret_changez_moi_en_production` | `env.ts` rejette tout secret contenant le token `secret` (et autres placeholders) ; en `NODE_ENV=production` (`demo.yml:53`) `verifierEnvAuDemarrage()` throw → **app crash au boot** avant healthcheck. | **BLOQUANT** | Mettre un secret démo long aléatoire sans token interdit (>=16 chars, sans `secret/changez-moi/changeme/example/votre_secret`) ; ou adapter explicitement la politique demo (moins sûr). Idem vérifier `DB_PASSWORD` si jamais injecté à l'app. |
| `docker-compose.demo.yml:58-75` | `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `REGISTRE_SECRET` / `CLES_API_CLE_INTERNE` / `SAV_S2S_CLE_INTERNE` / `API_PUBLIQUE_CLE_*` / `WEBHOOKS_DISPATCH_SECRET` = `demo_placeholder` | Valeurs non vides : passent `env.ts` (16 chars, pas de token interdit) mais font croire à certains modules qu'ils sont configurés (`Boolean(env)` = true). **Stripe/dispatch/webhook peuvent tenter des appels/validations avec de faux secrets** (erreur runtime à l'usage, pas boot). | **MAJEUR** | Pour une démo sans intégration, préférer chaîne vide `""` (désactivation) plutôt que placeholder ; réserver placeholders aux seuls cas où le code distingue placeholder/invalide. Documenter. |
| `docker-compose.prod.yml` (ensemble) | Variables absentes du overlay prod | `WEBHOOKS_DISPATCH_SECRET`, `SAV_S2S_CLE_INTERNE`, `BREVO_QUOTA_CLE_INTERNE` (registre), `VAPID_*`, `UNIVERSIGN_*`, `WHATSAPP_*`, `DEEPL_*`, `PURGE_*`, `SAUVEGARDE_*`, `FEEDBACK_*`, `CHIFFREMENT_CLE`, `CONNECTEURS_PROSPECTION_CLE`, `REGISTRE_SECRET` non mappés. Un client provisionné peut démarrer mais perdre des fonctions/ protections attendues. | **MAJEUR** | Aligner prod overlay + provisionner sur le contrat (ou documenter explicitement les vars registry-only / non supportées). Étendre `check-env-alignment`. |
| `scripts/provisionner-client.sh:1-119` | Idem côté provisionnement | Le script n'exporte/passe pas `SAV_S2S_CLE_INTERNE`, `BREVO_*`, `FEEDBACK_*`, `WEBHOOKS_DISPATCH_SECRET`, `REGISTRE_SECRET`, `VAPID_*`, `UNIVERSIGN_*`, `WHATSAPP_*`, `PURGE_*`, `SAUVEGARDE_*`, `CONNECTEURS_PROSPECTION_CLE`, `CHIFFREMENT_CLE`, `UNLEASH_API_TOKEN`. | **MAJEUR** | Ajouter les exports + passage docker compose (avec défauts sûrs) pour les variables réellement supportées en conteneur client. |
| `.env.example` | `DEMO_MODE`, `DEMO_AUTORISER_PRODUCTION`, `NEXT_PUBLIC_DEMO` absents | Variables utilisées par démo/seed non contractuelles ; opérateur ne sait pas les configurer/éviter. | **MAJEUR** | Ajouter la section « Démo (local uniquement) » dans `.env.example` + `env.ts` (optionnel). |
| `.env.example` | `CONNECTEURS_PROSPECTION_CLE`, `CHIFFREMENT_CLE`, `DB_POOL_MAX`, `DB_IDLE_TIMEOUT` absents | Variables lues par le code non documentées (config/secret/chiffrement). | **MAJEUR** | Documenter dans `.env.example` + intégrer au check d'alignement. |
| `scripts/check-env-alignment.mjs:47-66` | Garde-fou env | Ne contrôle pas demo compose, ni le sens inverse, ni le code ; `process.exit(0)` même quand il manque des vars → **faux sentiment de conformité**. | **MAJEUR** | Ajouter scan demo, scan code `process.env.*`, sens inverse, et exit 1 sur écart. |
| `scripts/check-migrations-journal.mjs:18-53` | Garde-fou migrations | Ne vérifie pas continuité idx/when, doublons, BOM, hash SQL, snapshot meta, runner utilisé réellement. | **MINEUR** | Étendre les contrôles (BOM, idx séquentiel, snapshot terminal présent). |
| `scripts/check-api-protection.mjs:51-64` | Garde-fou API | Sort 0 même avec routes non protégées (`process.exit(0)`). | **MINEUR** | Exit 1 si `unprotectedCount > 0` (ou liste blanche explicite). |
| `docker-compose.demo.yml:53-56` | `NODE_ENV=production` + `DEMO_AUTORISER_PRODUCTION=false` dans app | Cohérent pour bloquer seed-demo en prod, mais seed-demo service a `NODE_ENV=development` (ok). Attention : l'app est en `production` donc validation env stricte (cf. bloqueur SESSION_SECRET). | **MINEUR** | Conserver, mais aligner les secrets démo sur les règles prod-like ou basculer en mode démo explicite documenté. |
| `Dockerfile:39` vs `package.json` (`tsx` en devDependency) | Build image migrator | `npm ci` installe devDependencies par défaut (OK), mais binaire non exposé sur PATH. Même risque si NODE_ENV=production était fixé. | **MAJEUR** | Voir bloqueur CMD ; ou installer tsx en dep prod / `npx --no-install`. |
| `src/db/seed-demo.ts:43-47` | `DEMO_MOT_DE_PASSE` absent | Rejouer le seed regénère un mot de passe aléatoire et **réécrit tous les hashes** des comptes démo. Surprise opérateur (connexion impossible avec ancien mdp). | **MINEUR** | Documenter dans la séquence démo ; conseiller de fixer `DEMO_MOT_DE_PASSE` en environnement de démo persistant. |
| `docker-compose.yml:80-90` | `MINIO_*` / défaut `MINIO_ENDPOINT=minio` | Base compose force MinIO par défaut et `app` dépend de `minio healthy`. Déploiement sans MinIO explicite impossible via base seule. (Démo évite cela.) | **MINEUR** | Documenter ; garder la démo sans minio. |
| `docker-compose.prod.yml:45-46` | `UNLEASH_URL` par défaut `http://unleash:4242/api/` | Active les appels Unleash même sans token/config réelle ; échec réseau attendu (bruit logs) mais code repli. | **MINEUR** | Défaut vide ou garder repli confirmé. |
| `src/lib/registre-cache.ts:159-176` | `REGISTRE_URL` non https | URL `http://` refusée (bon pour sécu) mais en dev/demo local peut bloquer la vérif licence. | **MINEUR** | Comportement voulu (sécurité) ; documenter. |
| `package.json` scripts (`db:migrate`) | Double runner (`drizzle-kit migrate` vs `appliquer-migrations-autocommit.ts`) | Local/CI peuvent diverger du runtime Docker. | **MINEUR** | Documenter quel runner est canonique pour Docker/prod. |

---

## Top 5 BLOQUANTS (démo)

1. **`Dockerfile:39` — migrator CMD `tsx` introuvable** : le service `migrate` ne démarre pas → aucun service dépendant (app, seed-demo, cron) ne s'exécute.
2. **`docker-compose.demo.yml:171-176` — service `seed-demo` basé sur `target: deps` sans code source** : `db:seed`/`db:seed-demo` introuvables dans l'image → pas de données ni de comptes démo.
3. **`docker-compose.demo.yml:51` + `src/lib/env.ts:47-64` — `SESSION_SECRET` démo invalide (contient `secret`)** : rejeté par la validation boot en `NODE_ENV=production` → app crash avant healthcheck.
4. **`docker-compose.demo.yml:58-75` (+ pattern) — placeholders non vides pour intégrations optionnelles** : modules (Stripe/webhooks/registre) détectent une config « présente » et peuvent échouer à l'usage (paiement/webhook) au lieu de se désactiver proprement.
5. **`docker-compose.prod.yml` / `scripts/provisionner-client.sh` — dérive de contrat env (SAV/BREVO/FEEDBACK/WEBHOOKS/CHIFFREMENT/CONNECTEURS/etc.)** : pas un crash boot garanti, mais déploiement client réel incomplet/silencieusement dégradé sur fonctions attendues (bloquant « zéro erreur fonctionnelle »).

> Note : les BLOQUANTS #1-#3 empêchent une démo fraîche de devenir opérationnelle. #4-#5 sont des bloqueurs de confiance « zéro erreur / config complète ».

---

## Vérifications demandées (résumé)

- **Migrations fraîches 0000→0041 :** journal 41 entrées, 41 SQL, mapping OK, gap 0033 réconcilié (idx 33 → 0034), pas d'orphelin, pas de BOM. `check:migrations` PASS.
- **Qui lance les migrations en démo :** service Docker `migrate` (one-shot, `service_completed_successfully`) avant app/cron/seed-demo. Pas d'entrypoint app. Échec non silencieux (compose stoppe la chaîne) mais commande probablement cassée.
- **Seed démo :** idempotent fonctionnellement (clés naturelles) ; rejouable oui ; rotation mdp si non fixé. **Démo sans compte admin utilisable si seed-demo échoue** (et il échoue dans l'état actuel de l'image).
- **Cron 3h DeepL :** no-op propre si clé absente (`src/scripts/traduire-vitrine.ts:58-67`).
- **Uploads/WASM :** volumes + dossiers présents ; wasm hors `public/`.

## Recommandations minimales (ordre de priorité)

1. Corriger `Dockerfile` migrator CMD (`npx tsx ...`) **et** l'image/commande `seed-demo` (cible contenant `src/`+`tsconfig`).
2. Remplacer `SESSION_SECRET` démo par une valeur aléatoire valide (sans token interdit) ; préférer `""` pour intégrations optionnelles non actives.
3. Étendre `check-env-alignment.mjs` : inclure demo compose, sens inverse, scan `process.env` code, exit non-zéro sur écart.
4. Aligner prod/provisionner/env.example sur les variables réellement utilisées (SAV/BREVO/WEBHOOKS/CHIFFREMENT/CONNECTEURS/DEMO).
5. Ajouter verrou advisory (ou garde explicite) au runner migrations ; documenter le runner canonique.

*Rapport généré en lecture seule. Aucune modification de code/config.*
