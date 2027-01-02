# RSI 6a — Audit extra-deep : Infra de déploiement démo (erreurs potentielles)

- **Date :** 2027-01-02
- **Périmètre (lecture seule) :** `Dockerfile`, `docker-compose.demo.yml`, `docker-compose.prod.yml`, `docker-compose.yml`, `docker-compose.monitoring.yml`, `docker-compose.observabilite.yml`, `docker-compose.outils.yml`, `.dockerignore`, `monitoring/**`, `scripts/provisionner-client.sh`, `scripts/drill-restauration.mjs`, `scripts/sauvegarde-chiffree.sh`, `scripts/appliquer-migrations-autocommit.ts`, `loadtests/**`, `docs/guide-demo.md`, `docs/runbooks/{monitoring-deploiement,backup-restore,backup-restore-test,rollback,load-testing}.md`, `.github/workflows/ci.yml`.
- **Contrainte respectée :** aucune modification hors les 2 docs de livrable (`docs/rsi-findings/rsi6a-infra-deploiement-demo-2027-01-02.md`, `docs/rsi-recherches/14a-rsi6a-deploy-containers.md`). Aucune écriture dans `docs/rsi-history.md`, `docs/rsi-pending-approvals.md`, ni dans les docs 6b/6c.
- **Méthode :** revue ligne par ligne + croisement avec la recherche R19 (voir `docs/rsi-recherches/14a-rsi6a-deploy-containers.md`). Les “lignes” citées réfèrent aux fichiers lus (numérotation 1-based au moment de l'audit).

## Score global infra (déploiement démo)

| Domaine | Score | Commentaire |
|---|---:|---|
| Dockerfile (multi-stage) | 62/100 | Bon pattern standalone (static/public copiés, user non-root) mais **CMD migrator cassé** (`tsx` introuvable) et HOSTNAME manquant. |
| docker-compose.demo.yml | 45/100 | Orchestration saine (healthchecks, depends_on) mais **seed-demo inutilisable** (target `deps` sans source) et migrator hérite du CMD cassé → **démo non démarrable en l'état**. |
| docker-compose.prod.yml + base | 68/100 | Overlay Traefik cohérent ; risques : vars requises, réseau externe, `!reset` dépend de la version compose, minio/password idempotence. |
| Monitoring (compose + configs) | 40/100 | Stack complète mais **nombreux pièges de provisioning** : dashboards non chargés (mauvais chemin de montage), Alertmanager `${...}` non substitués, targets inexistantes/cross-network, Linux-only mounts. |
| Scripts (provisionner/drill/sauvegarde) | 66/100 | Sauvegarde robuste (dégradation silencieuse). Provisionner manque validations/idempotence MinIO. Drill dépend de pg_dump local. |
| k6 loadtests | 35/100 | **Erreur de syntaxe JS** dans `common.js` (double `else`) → scripts non exécutables. |
| Docs/Runbooks vs réalité | 55/100 | Guide démo promet un happy path qui échoue (seed/migrate). Runbook monitoring suppose dashboards/targets OK. Quelques artefacts d'encodage dans load-testing.md. |
| CI docker job | 70/100 | Build runner OK ; ne build pas migrator/cron/sauvegarde ni ne teste compose demo. |
| **GLOBAL (pondéré démo)** | **52/100** | **La démo `docker compose -f docker-compose.demo.yml up -d` est bloquée par au moins 2 défauts (migrator CMD, seed-demo target).** |

---

## 1) Dockerfile (par stage)

| Zone / lignes | Constats | Score |
|---|---|---:|
| Global | Multi-stage clair (deps/builder/migrator/cron/runner/sauvegarde). Node 22-alpine cohérent avec `engines >=22`. Pas de `HEALTHCHECK` Dockerfile (géré par compose, acceptable). | 70 |
| `deps` (L1-4) | `npm ci` (lockfile) OK. Installe dev+prod (nécessaire pour builder/tsx) — image plus lourde mais fonctionnelle. | 85 |
| `builder` (L6-37) | Copie `node_modules` puis `.` puis `npm run build`. Build args `NEXT_PUBLIC_*` (OpenReplay/Sentry) bien propagés en `ENV`+`ARG`. **Ne copie pas `.env`** (dockerignore) OK. | 80 |
| `migrator` (L39-47) | **CMD cassé** (voir tableau). Copie script TS + drizzle + config. Pas de `tsconfig.json` (inutile ici) ni de PATH node_modules/.bin. | 30 |
| `cron` (L49-71) | Utilise `npx tsx` (correct). Copie `tsconfig.json`+`src`+`node_modules` (ok pour alias `@`). Crontab root explicite. Dégradation silencieuse documentée. | 75 |
| `sauvegarde` (L73-84) | `apk add postgresql17-client age aws-cli` (version PG 17 alignée sur `postgres:17-alpine`) OK. Script chmod +x. Crontab 02:00. | 78 |
| `runner` (L86-105) | Copie `public`, `.next/standalone`, `.next/static` (leçon v1.0.0) OK. `mkdir` + `chown` des volumes. `USER nextjs` non-root. `EXPOSE 3000` + `CMD node server.js`. **Manque `ENV HOSTNAME=0.0.0.0` (et PORT explicite)**. | 72 |

### Erreurs potentielles — Dockerfile

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `Dockerfile:47` | **`CMD ["tsx", "scripts/appliquer-migrations-autocommit.ts"]` : binaire `tsx` non résolu** (pas dans PATH ; `node_modules/.bin` non ajouté). Le conteneur migrator échoue au démarrage (`exec: "tsx": executable file not found`). | **BLOQUANT** | Remplacer par `CMD ["npx", "--no-install", "tsx", "scripts/appliquer-migrations-autocommit.ts"]` (ou `CMD ["./node_modules/.bin/tsx","scripts/appliquer-migrations-autocommit.ts"]` ou `CMD ["node","--import","tsx","scripts/appliquer-migrations-autocommit.ts"]` selon version tsx). Aligner avec le cron qui utilise déjà `npx tsx`. |
| `Dockerfile:88-105` | **`HOSTNAME` non fixé**. Next.js standalone (`server.js`) utilise `HOSTNAME` ; en Docker le hostname par défaut = ID conteneur, donc le serveur peut n'écouter que sur l'interface hostname et non `127.0.0.1/0.0.0.0`. Les healthchecks compose (`fetch('http://127.0.0.1:3000/api/health')`) et l'accès local peuvent échouer de façon intermittente/plateforme-dépendante. | **MAJEUR** | Ajouter `ENV PORT=3000` et `ENV HOSTNAME="0.0.0.0"` avant `EXPOSE 3000` (pattern officiel Next.js/Docker). |
| `Dockerfile:6-37` | Builder fait `COPY . .` ; `.dockerignore` minimal (node_modules,.next,.git,.env,.env.local). Le contexte embarque `docs/`, `monitoring/`, `loadtests/`, `infra/`, `docker-compose*.yml`, `drill-output/`, `backups/`, artefacts, etc. | **MINEUR** (perf/surface) | Enrichir `.dockerignore` : `docs`, `monitoring`, `loadtests`, `infra`, `drill-output`, `backups`, `*.md` (sauf si requis), `.github`, `docker-compose*.yml`, `e2e`, `playwright-report`, `test-results`, `coverage`. |
| `Dockerfile:39-47` | Image migrator exécute en root, sans `NODE_ENV`, sans healthcheck inutile (normal) mais aussi sans vérification présence `drizzle/meta/_journal.json`/SQL au build. | **MINEUR** | Optionnel : `ENV NODE_ENV=production`; ajouter un `RUN test -f drizzle/meta/_journal.json` au build pour échouer tôt. |
| `Dockerfile:49-58` | Cron copie `src` complet mais pas `drizzle/` ni scripts hors `src/scripts/*`; si un cron futur importe hors `src/` il cassera. | **MINEUR** | Documenter la contrainte ou copier les dossiers nécessaires au moment d'ajout de scripts cron. |
| `Dockerfile:73-84` | Sauvegarde : `set -eu` (pas `pipefail`), dépend d'outils réseau (`apk add`) à la build ; `aws/age/pg_dump` non vérifiés au runtime. | **MINEUR** | Garder `set -eu` (sh POSIX). Ajouter `command -v pg_dump age aws >/dev/null` en garde-fou optionnelle (ou log clair). |
| `Dockerfile:1,6,39,49,86` | `node:22-alpine` non épinglé par digest (dérive). | **MINEUR** | Épingler digest SHA pour reproductibilité release (au moins sur runner/builder). |

**Constat positif (leçon v1.0.0 intégrée) :** `Dockerfile:95-97` copie bien `public`, `.next/standalone`, `.next/static` dans le runner — conforme aux recommandations officielles Next.js.

---

## 2) docker-compose.demo.yml (démo locale)

| Zone / lignes | Constats | Score |
|---|---|---:|
| Global | Stack isolée (`demo-network`), volumes `demo_*` dédiés, pas de réseau `web`. Pas de secrets réels (placeholders). | 75 |
| `db` (L12-29) | `postgres:17-alpine`, healthcheck `pg_isready` OK, volume dédié. | 90 |
| `migrate` (L31-43) | Bon enchaînement `depends_on db service_healthy`, `restart: "no"`. Mais hérite du CMD migrator cassé. | 35 |
| `app` (L45-150) | Healthcheck sur `/api/health` (node fetch) OK, depends_on migrate `service_completed_successfully` OK, stop_grace_period 15s OK, volumes montés. | 70 |
| `seed-demo` (L152-173) | **Build target `deps` seulement, sans code source** ; commande `npm run db:seed && npm run db:seed-demo` impossible. | 10 |
| `cron` (L175-192) | Build target `cron` (contient source) OK. Env minimale. | 75 |

### Erreurs potentielles — docker-compose.demo.yml

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `docker-compose.demo.yml:152-173` | **`seed-demo` build `target: deps` puis exécute `npm run db:seed && npm run db:seed-demo`**. Le stage `deps` (Dockerfile L1-4) ne contient que `package.json`, `package-lock.json` et `node_modules` — **aucun source (`src/`, `drizzle/`, `scripts/`, `tsconfig.json`)**. Les scripts seed échouent (`file not found` / tsx ne trouve rien). | **BLOQUANT** | Soit créer un stage Dockerfile `seed` (ou réutiliser `cron`/un stage dédié) qui copie `node_modules`, `package.json`, `tsconfig.json`, `src`, `drizzle`, `drizzle.config.ts`, `scripts`; soit changer le service pour `target: cron` (qui a déjà src+tsconfig+node_modules) **et** ajouter les fichiers manquants pour `db:seed` (drizzle/, scripts/seed). Alternativement builder une image "tools" dédiée. |
| `docker-compose.demo.yml:31-43` + `Dockerfile:47` | **`migrate` ne pourra jamais compléter** à cause du CMD `tsx` introuvable → `app`/`seed-demo`/`cron` restent bloqués en attente (`service_completed_successfully`). | **BLOQUANT** | Corriger le CMD migrator (voir Dockerfile). Vérifier avec `docker compose -f docker-compose.demo.yml up --build migrate` que le service sort code 0. |
| `docker-compose.demo.yml:69-70` | `DATABASE_URL`/secrets hardcodés (`demo_password`) dans le fichier — acceptable pour démo locale, mais risque de copier-coller vers prod. | **MINEUR** | Déjà signalé en en-tête ("AUCUN secret réel") ; garder. Ajouter un commentaire "NE PAS RÉUTILISER EN PROD" sur la ligne password si souhaité. |
| `docker-compose.demo.yml:47-52` | Build app ne passe que `NEXT_PUBLIC_OPENREPLAY_*` en args, pas les args `NEXT_PUBLIC_SENTRY_*` (présents dans Dockerfile/base compose). | **MINEUR** | Non bloquant (valeurs vides). Pour parité : ajouter les 4 args SENTRY ou s'appuyer sur les defaults Dockerfile. |
| `docker-compose.demo.yml:12-150` | Aucun `start_period` sur le healthcheck `db` (présent sur app=20s). db a retries 10/5s ce qui compense. | **MINEUR** | Ajouter `start_period: 5s` au healthcheck db pour lisibilité. |
| `docker-compose.demo.yml` (absence) | Pas de service `minio` alors que la base compose en a un. Cohérent (démo sans MinIO) car l'app reçoit `MINIO_ENDPOINT=""` ; mais parité incomplète si on veut tester GED. | **MINEUR** | Documenter dans guide-demo que GED/MinIO est désactivé en démo. |
| `docker-compose.demo.yml:45-150` | Nombreux secrets `demo_placeholder` (Stripe, Brevo, SAV, etc.). C'est assumé (GO REFUSÉ déploiement réel, D13) ; ne bloque pas la démo. | **MINEUR** (démo) / **INFO sécurité** | Garder placeholders, jamais de vraies clés. S'assurer que le code dégrade silencieusement (déjà le cas D13). |

---

## 3) docker-compose.yml (base) + docker-compose.prod.yml (overlay)

| Zone / lignes | Constats | Score |
|---|---|---:|
| `docker-compose.yml` | Base complète (db/migrate/minio/app/cron/sauvegarde). Healthchecks + depends_on corrects. Volumes nommés. | 72 |
| `docker-compose.prod.yml` | Overlay Traefik minimal (réseau `midaserp_web` externe, labels, reset ports). Bon usage du mode overlay. | 65 |

### Erreurs potentielles — base/prod

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `docker-compose.yml:5-7,24-26,79,143,164` | Variables **requises** (`DB_PASSWORD:?`, `SESSION_SECRET:?`, `MINIO_ROOT_PASSWORD:?`) : `docker compose up` échoue sans `.env`. Normal, mais piège de démo/manip. | **MAJEUR** (DX) | Documenter clairement la commande complète avec `.env`; fournir un `.env.demo` exemple ou s'appuyer uniquement sur `docker-compose.demo.yml` pour la démo. |
| `docker-compose.yml:39-56` | `minio` utilise `image: minio/minio:latest` (tag flottant) et healthcheck `mc ready local`. `latest` casse la reproductibilité ; certaines variantes d'image minio ont changé l'emplacement/présence de `mc`. | **MAJEUR** | Épingler une version MinIO testée (tag/date/digest) et vérifier que `mc` est présent ; sinon healthcheck via `curl -f http://localhost:9000/minio/health/ready`. |
| `docker-compose.yml:97-106` | `app` dépend de `minio: service_healthy`. Si MinIO est lent/cassé, toute l'app est bloquée (même si GED optionnelle dans le code). | **MAJEUR** | Évaluer `condition: service_started` pour minio ou rendre minio optionnel par profil/overlay ; ou garder healthy mais accepter que la GED indispo bloque le démarrage (choix à expliciter). |
| `docker-compose.prod.yml:41` | `ports: !reset []` nécessite Docker Compose v2 supportant `!reset` (v2.24+). Sur un VPS avec compose plus ancien : erreur de parsing. | **MAJEUR** | Vérifier version compose sur VPS cible (`docker compose version >= 2.24`). Fallback : `ports: []` (selon compose) ou ne pas définir ports en base et ne les ajouter qu'en dev. |
| `docker-compose.prod.yml:96-105` | `networks.web.name: midaserp_web` + `external: true` : si `infra/docker-compose.yml` (Traefik) n'a pas créé le réseau, le `up` échoue. | **MAJEUR** | Préflight dans doc/script : `docker network inspect midaserp_web >/dev/null`. |
| `docker-compose.prod.yml:89-94` | Labels Traefik référencent `certresolver=midaserp` et entrypoint `websecure` : doivent exister côté Traefik infra. | **MINEUR** | Vérifier cohérence avec `infra/docker-compose.yml` avant go-live. |
| `docker-compose.yml:164-171` | Service `sauvegarde` monte `uploads_data/documents_data/wasm_modules_data/chatter_data` en `:ro` (bien) mais pas `minio_data` (cohérent si sauvegarde dump DB + fichiers locaux). | **INFO** | Conforme au script ; pas d'action. |
| `docker-compose.yml:79` | `DATABASE_URL` reconstruit avec interpolation `${DB_PASSWORD:?}` (ok) mais mot de passe non URL-encodé. | **MINEUR** | Documenter que `DB_PASSWORD` doit être URL-safe ou encoder côté provisionnement. |
| `docker-compose.yml` / `.env.example` | `docker-compose.demo.yml` injecte des vars absentes de `docker-compose.prod.yml` (ex. `BREVO_QUOTA_CLE_INTERNE`, `SAV_S2S_CLE_INTERNE`, `WEBHOOKS_DISPATCH_SECRET` sur app — présents en base? non, base ne les passe pas à app). Incohérence base/prod/demo sur la surface d'env. | **MAJEUR** | Faire un tableau de parité env (demo/base/prod/provisionner) et ajouter les vars manquantes dans `docker-compose.prod.yml` + `docker-compose.yml` + `scripts/provisionner-client.sh` selon besoin réel. Au minimum documenter les écarts. |

---

## 4) Monitoring (`docker-compose.monitoring.yml` + `monitoring/**`)

| Zone / lignes | Constats | Score |
|---|---|---:|
| `docker-compose.monitoring.yml` | Stack riche (Prometheus/Alertmanager/Grafana/exporters/blackbox/cadvisor). Healthchecks présents. | 55 |
| Prometheus config/rules | Règles cohérentes, fichiers montés au bon endroit (`/etc/prometheus/rules/`). | 75 |
| Grafana provisioning | Datasource OK ; **dashboards mal câblés**. | 25 |
| Alertmanager config | Structure complète mais **placeholders `${...}` non substitués**. | 20 |
| Blackbox | Simple, OK. | 85 |

### Erreurs potentielles — monitoring

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `docker-compose.monitoring.yml:160-166` + `monitoring/grafana-provisioning/dashboards/dashboard-provider.yml:11-12` | **Dashboards Grafana non provisionnés (sauf root)**. Le provider lit `/var/lib/grafana/dashboards`. Le compose ne monte que `grafana-dashboards.json` vers `/var/lib/grafana/dashboards/midaserp-root.json`. Les 4 dashboards `monitoring/grafana-provisioning/dashboards/midaserp-{app,db,traefik,unleash}.json` sont montés sous `/etc/grafana/provisioning/dashboards/` (via le mount du dossier provisioning) mais **le provider ne pointe pas vers ce chemin**. | **BLOQUANT** (monitoring “zéro erreur”) | Option A : monter `./monitoring/grafana-provisioning/dashboards:/var/lib/grafana/dashboards:ro` (et garder provider path). Option B : changer provider `options.path` vers `/etc/grafana/provisioning/dashboards` et retirer le mount root redondant. Vérifier ensuite que les 5 dashboards apparaissent. |
| `monitoring/alertmanager.yml:18-103` (nombreuses lignes `${...}`) | **Alertmanager n'expanse pas les variables d'environnement** dans son fichier YAML. Les valeurs littérales `${ALERT_EMAIL_*}`, `${ALERT_WEBHOOK_URL:-...}`, `${SLACK_WEBHOOK_URL:-}`, `${PAGERDUTY_SERVICE_KEY:-}`, `${ALERTMANAGER_SMTP_USER:-}` etc. seront lues telles quelles → config invalide/envois cassés/secrets non injectés. | **BLOQUANT** | Utiliser `envsubst`/un entrypoint de rendu, ou générer le fichier de config au démarrage, ou passer par l'Alertmanager config avec fichiers secrets supportés, ou supprimer les placeholders et documenter le fichier à templater. À minima : fournir un `alertmanager.yml` valide sans `${}` et injecter secrets via mécanisme supporté. |
| `docker-compose.monitoring.yml:55-56,131-134,179-184,318-323` | `host.docker.internal` utilisé (Prometheus target app, postgres-exporter default, grafana/traefik labels). Sur Linux VPS, `host.docker.internal` n'existe pas sans `extra_hosts: ["host.docker.internal:host-gateway"]`. | **MAJEUR** | Ajouter `extra_hosts` sur les services concernés ou utiliser les noms de services/réseau Docker. Documenter la différence Windows/Linux. |
| `docker-compose.monitoring.yml:306-325` | `postgres-exporter` par défaut pointe `postgres://midaserp:password@db:5432/midaserp` (mot de passe `password`) et host `db` sur `midaserp_web` — faux pour la démo (mdp `demo_password`) et probablement faux cross-compose (nom de service projeté). | **MAJEUR** | Fournir `POSTGRES_EXPORTER_DATABASE_URL` réel via `.env.monitoring`; pour demo, prévoir une variante qui rejoint `demo-network` et vise `db`. |
| `docker-compose.monitoring.yml:362-399` | `cadvisor` (montages `/`, `/var/run`, `/sys`, `/var/lib/docker`, `/dev/kmsg`, `privileged`) et `node-exporter` (pid host, /proc,/sys) sont **Linux-only**. Sur Windows Docker Desktop : échec/metrics partielles. | **MAJEUR** (démo Windows) | Marquer comme profil Linux, ou documenter “monitoring non supporté sur Windows Desktop”. |
| `docker-compose.monitoring.yml:141-147` | Labels Traefik sur Prometheus/Alertmanager/Grafana référencent `prometheus-auth@file`, `alertmanager-auth@file`, `grafana-auth@file` (middlewares) — “à définir” selon commentaire, mais non fournis dans le repo monitoring. | **MAJEUR** | Fournir la définition middleware Traefik ou retirer les labels middleware par défaut pour éviter 404/erreur route. |
| `docker-compose.monitoring.yml:1-35` | `version: '3.8'` obsolète (Compose v2 l'ignore avec warning). | **MINEUR** | Supprimer la clé `version`. |
| `docker-compose.monitoring.yml:330-336` | `postgres-exporter` `depends_on: - prometheus` (service_started implicite) — dépendance inutile et fragile. | **MINEUR** | Retirer ce depends_on. |
| `monitoring/prometheus.yml:41-57` | Scrape job `app` cible `host.docker.internal:3000` (registre) ; `/metrics` doit exister. L'app expose-t-elle `/metrics` ? Sinon target DOWN permanente (bruit). | **MAJEUR** | Confirmer l'existence de l'endpoint `/metrics` dans l'app. Sinon retirer/conditionner la target ou exposer les métriques. |
| `monitoring/prometheus.yml:139-153` | Job `glitchtip` scrape `glitchtip-web:8000` mais commentaire indique “pas par défaut”. Target DOWN si non activée. | **MINEUR** | Mettre le job sous file_sd ou le commenter par défaut. |
| `monitoring/prometheus.yml:121-130` | Job `unleash` scrape `unleash:4242` — OK si unleash est sur `midaserp_web`, mais pas en démo. | **MINEUR** | Accepter DOWN en démo ou documenter. |
| `docker-compose.monitoring.yml:91-93` | `./monitoring/targets:/etc/prometheus/targets:ro` monté, mais le dossier ne contient qu'`clients/example-client.json` : à valider (contenu/format) pour éviter erreur file_sd. | **MINEUR** | Vérifier format JSON (`[{ "targets": [...], "labels": {...}}]`) et qu'il ne pointe pas vers un endpoint mort. |
| `monitoring/alertmanager.yml:241-263` | `continue: true` sur routes p1/p2 : les alertes matchées continuent vers les routes suivantes (risque doublons). Peut être voulu mais à valider. | **MINEUR** | Confirmer intention ; sinon retirer `continue` ou structurer les routes enfants. |

---

## 5) Scripts

### 5.1 `scripts/provisionner-client.sh`

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `scripts/provisionner-client.sh:1-33` | Bon `set -euo pipefail` et quoting des paramètres. | **INFO** | RAS. |
| `scripts/provisionner-client.sh:66-69` | **Idempotence MinIO cassée** : `MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-$(openssl rand -hex 16)}"`. À chaque relance sans variable explicite, un nouveau mot de passe est généré puis passé au compose ; si le volume `minio_data` existe déjà avec l'ancien mot de passe, MinIO/app peuvent échouer d'auth. Le commentaire affirme l'inverse. | **BLOQUANT** (reprovisionnement) | Persister le secret (fichier `.env.client-<sub>` généré au premier run, chmod 600) ou exiger le paramètre lors des relances ; ne regénérer que si volume absent. Corriger le commentaire. |
| `scripts/provisionner-client.sh:18-25` | Pas de validation du format `SOUS_DOMAINE` (caractères DNS, longueur, minuscules). Un nom invalide casse les labels Traefik / nom de projet Docker. | **MAJEUR** | Ajouter validation `[[ "$SOUS_DOMAINE" =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$ ]]`. |
| `scripts/provisionner-client.sh:74-106` | Ne vérifie pas l'existence du réseau `midaserp_web`, ni la présence de docker compose, ni la présence du fichier `.env`/prérequis. | **MAJEUR** | Préflight : `command -v docker`, `docker compose version`, `docker network inspect midaserp_web`. |
| `scripts/provisionner-client.sh:66-69` | Dépend de `openssl` sur le VPS. Si absent, échec (set -e). | **MINEUR** | Fallback `python3 -c ...` / `od -An -tx1 /dev/urandom | head -c16 | xxd -p` ou message clair. |
| `scripts/provisionner-client.sh:107-110` | Message final OK, mais ne rappelle pas la création `.env`/secrets ni le test healthcheck. | **MINEUR** | Ajouter rappel `curl -fsS https://$SOUS_DOMAINE.$DOMAINE_RACINE/api/health`. |

### 5.2 `scripts/drill-restauration.mjs`

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `scripts/drill-restauration.mjs:75-107` | Le script utilise `spawn` avec `shell: IS_WINDOWS` (true sur Windows). Pour les commandes docker/pg_dump simples c'est acceptable, mais l'interpolation d'arguments doit rester prudente. | **MINEUR** | Préférer `shell:false` quand possible (args tableau déjà utilisé). |
| `scripts/drill-restauration.mjs:397-452` | **Étape dump exécute `pg_dump` sur l'hôte** (PATH local). Sur une machine sans client PostgreSQL (cas constaté dans le runbook backup-restore-test) → échec. Le script supporte mode `--no-docker` manuel mais le mode docker suppose quand même `pg_dump` local. | **MAJEUR** | Option docker-first : `docker run --rm -e PGPASSWORD ... --network ... postgres:16 pg_dump ...` (comme le runbook le propose) au lieu de `pg_dump` hôte ; ou détecter l'absence de pg_dump et basculer. |
| `scripts/drill-restauration.mjs:501-545` | Restore utilise `pg_restore` hôte vers localhost:port mappé (ok) mais aussi dépend de binaire local. | **MAJEUR** | Même fallback docker. |
| `scripts/drill-restauration.mjs:1-4` | Shebang `#!/usr/bin/env node` OK ; ESM. | **INFO** | RAS. |
| `scripts/drill-restauration.mjs:261-307` | Mode manuel génère instructions utiles (bon comportement de secours). Exit code 3 documenté. | **INFO positif** | Bon. |

### 5.3 `scripts/sauvegarde-chiffree.sh`

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `scripts/sauvegarde-chiffree.sh:24-37` | Dégradation silencieuse si vars absentes (`exit 0`) — conforme au design, mais peut masquer une sauvegarde non configurée. | **MINEUR** (by design) | Conserver ; monitoring/alerte externe doit vérifier l'âge de la dernière sauvegarde (runbook le demande). |
| `scripts/sauvegarde-chiffree.sh:50-79` | `set -eu` sans `pipefail` (POSIX sh). Pipeline non utilisé, donc acceptable. `pg_dump`/`tar`/`age`/`aws` absents → échec (set -e) mais message peu explicite. | **MINEUR** | Ajouter `for b in pg_dump tar age aws; do command -v "$b" >/dev/null || { echo "manquant: $b"; exit 1; }; done` après les checks de vars. |
| `scripts/sauvegarde-chiffree.sh:75-79` | `${SAUVEGARDE_S3_REGION:+--region "$SAUVEGARDE_S3_REGION"}` non quoté comme token unique (word-splitting) — safe ici car expansion contrôlée, mais shellcheck warning. | **MINEUR** | Laisser ou passer par tableau args si bash. |

### 5.4 `scripts/appliquer-migrations-autocommit.ts`

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `scripts/appliquer-migrations-autocommit.ts:1-319` | Script solide (hash SHA256 du fichier brut, journal, bookkeeping drizzle, autocommit, idempotence). | **INFO positif** | RAS. |
| `scripts/appliquer-migrations-autocommit.ts:216-223` | Exige `DATABASE_URL` non vide ; message clair. | **INFO** | RAS. |
| (intégration Dockerfile) | Le script est correct mais **jamais exécuté en démo** à cause du CMD Dockerfile. | **BLOQUANT** (via Dockerfile) | Voir Dockerfile. |

---

## 6) k6 `loadtests/`

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `loadtests/common.js:108-121` | **Erreur de syntaxe JS : double `else`** (`if (...) { ... } else { ... tauxErreur.add(1) } else { tauxErreur.add(0) }`). Le module ne se parse pas → **tous les scripts k6 échouent au chargement**. | **BLOQUANT** | Supprimer le second `else` et déplacer `metriques.tauxErreur.add(0, tags);` dans la branche succès (ou restructurer en `if/else` unique). |
| `loadtests/common.js:228-233` | `import http from 'k6/http'` placé en fin de fichier (après usage dans `requete`). ESM hoist en général, mais style fragile. | **MINEUR** | Déplacer l'import `http` en tête de fichier. |
| `loadtests/api-publique.js:76-85` | Token démo statique / clé publique non configurée en démo (`API_PUBLIQUE_CLE_PUBLIQUE=demo_placeholder`) → l'API renverra 401/503 en démo. Le script le note mais le seuil “erreur < 0.5%” échouera. | **MAJEUR** (exécution démo) | Documenter comme prérequis “jeton réel signé Ed25519 + clé publique configurée” (le runbook l'indique déjà) ; prévoir mode smoke qui accepte 401/503 en démo. |
| `loadtests/login.js:163-173` | `setCookie.includes('Secure')` exigé si `NODE_ENV=production` côté k6 env ; en démo locale HTTP ce check peut être faux-positif selon contexte. | **MINEUR** | Garder la logique conditionnelle actuelle, mais la documenter. |
| `loadtests/vitrine.js:103-113` | Cible `/vitrine/billetterie` — existe-t-elle en démo ? dépend du portfolio/seed. 404 possible. | **MINEUR** | Vérifier routes réelles avant campagne ; rendre la liste d'URLs paramétrable. |
| `loadtests/package.json` | `engines.node >=22` ok ; pas de deps (k6 binaire externe) ok. | **INFO** | RAS. |

---

## 7) Documentation / Runbooks / CI

### 7.1 `docs/guide-demo.md`

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `docs/guide-demo.md:11-24` | **Le happy path “3 commandes” échoue** : `migrate` crash (CMD tsx) + `seed-demo` crash (target deps sans source). Donc pas d'app healthy, pas de comptes seed. | **BLOQUANT** (doc/demo) | Corriger les bugs infra d'abord ; ensuite valider le guide en exécution réelle. Ajouter une étape de vérification `docker compose -f docker-compose.demo.yml ps` (services healthy/exited 0). |
| `docs/guide-demo.md:125-136` | Tableau dépannage dit “Port 5432 déjà utilisé” pour `db` unhealthy — mais le compose demo **ne mappe pas** 5432 sur l'hôte (seulement app 3000:3000). Conflit 5432 improbable. Le vrai conflit probable est **3000**. | **MINEUR** | Corriger le diagnostic (conflit 3000) ; mentionner 5432 seulement si port mapping ajouté. |
| `docs/guide-demo.md:126-134` | Mentionne `NODE_ENV=production` dans seed-demo service comme cause possible, mais le service seed-demo est bien en `NODE_ENV=development` (L165) — confusion possible. | **MINEUR** | Clarifier. |

### 7.2 Runbooks

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `docs/runbooks/monitoring-deploiement.md:71-95` | Prédit “5 dashboards dans dossier MIDAS ERP…” mais le provisioning réel ne chargera que root à cause du mismatch de chemin. | **MAJEUR** | Mettre à jour après correction provisioning. |
| `docs/runbooks/monitoring-deploiement.md:19-45` | `.env.monitoring` demandé (chmod 600) — bon. Mais certaines vars ne seront pas injectées dans alertmanager.yml (pas d'envsubst). | **MAJEUR** | Aligner runbook et mécanisme réel. |
| `docs/runbooks/load-testing.md:...` (section 11) | Contenu partiellement corrompu/artefacts d'encodage visibles (`\bash`, `\u0007pp`, backticks cassés) dans la zone “Exécution VPS — pas-à-pas”. Rend le copier-coller risqué. | **MAJEUR** | Nettoyer l'encodage/markdown (blocs de code fermés, commandes lisibles). |
| `docs/runbooks/load-testing.md:43-52` | Indique `DEMO_PASSWORD=DemoPass123456` par défaut, alors que le seed-demo génère un mot de passe aléatoire sauf `DEMO_MOT_DE_PASSE`. | **MAJEUR** | Corriger la valeur par défaut/documenter la récupération du mot de passe. |
| `docs/runbooks/backup-restore.md:63-75` | Utilise `--since 26h` (GNU date style) et chemins `infra/docker-compose.yml` — à valider selon environnement réel. | **MINEUR** | OK si infra/ existe ; préciser Windows/PowerShell alternative. |
| `docs/runbooks/rollback.md:29-47` | Référence `infra/docker-compose*.yml` et `midaserp-registre` — cohérent registre, pas démo locale. | **INFO** | Séparer explicitement “runbook registre/prod” vs “demo locale”. |
| `docs/runbooks/backup-restore-test.md:433-441` | Documente déjà l'échec Docker absent (trace utile) — bon. | **INFO positif** | RAS. |

### 7.3 CI `.github/workflows/ci.yml`

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `.github/workflows/ci.yml:123-133` | Job `docker` build le contexte par défaut (`target` non spécifié) → **seule l'image runner (dernière stage) est buildée**. Les stages `migrator`, `cron`, `sauvegarde` ne sont jamais buildés en CI. | **MAJEUR** | Ajouter des builds CI par target (`target: migrator`, `cron`, `sauvegarde`) ou une matrice ; au minimum builder `migrator` (aurait détecté le CMD tsx). |
| `.github/workflows/ci.yml:123-133` | Pas de `build-args` ni test `docker compose -f docker-compose.demo.yml config/up` (smoke). | **MAJEUR** | Ajouter un job smoke compose demo (config + up db/migrate/seed/app en CI ou au moins `docker compose config`). |
| `.github/workflows/ci.yml:84-90` | CI e2e copie manuellement `.next/static` et `public` vers standalone — cohérent avec Dockerfile (bon signal). | **INFO positif** | RAS. |

---

## 8) Parité / cohérence env (constat transverse)

| Fichier:ligne | Erreur potentielle | Sévérité | Correctif recommandé (précis) |
|---|---|---|---|
| `docker-compose.yml` (app env) vs `docker-compose.demo.yml` vs `docker-compose.prod.yml` | **Surface d'env incohérente** : la démo passe beaucoup de vars (BREVO_QUOTA_CLE_INTERNE, SAV_S2S_CLE_INTERNE, CLES_API_CLE_INTERNE, STRIPE_*, WEBHOOKS_DISPATCH_SECRET, CONNECTEURS_PROSPECTION_CLE, etc.) que la base/prod ne passent pas explicitement. À l'inverse prod ajoute SENTRY/UNLEASH/CLES_API_CLE_INTERNE partiellement. | **MAJEUR** | Établir une matrice unique (source : `.env.example`) et aligner base/prod/demo/provisionner. Pour les secrets central-only, confirmer explicitement “non requis conteneur client”. |
| `.dockerignore:1-5` | `.env*` ignoré (`.env`, `.env.local`) mais pas `.env.example` / `.env.monitoring` / autres `.env.*` potentiels. Risque faible (pas copiés sauf cas). | **MINEUR** | Ajouter `.env.*` (en gardant éventuellement `!.env.example` si besoin build — pas nécessaire). |

---

## Top 5 erreurs BLOQUANTES (démo)

1. **`Dockerfile:47` — Migrator CMD invalide (`tsx` introuvable)** : `CMD ["tsx","scripts/appliquer-migrations-autocommit.ts"]` échoue au démarrage du conteneur. Conséquence : migration non appliquée, `app`/`seed-demo`/`cron` bloqués sur `depends_on: service_completed_successfully`.  
2. **`docker-compose.demo.yml:152-173` — `seed-demo` build le mauvais target (`deps` sans source)** : le stage `deps` ne contient pas `src/`, `drizzle/`, `tsconfig.json`, `scripts/` ; `npm run db:seed && npm run db:seed-demo` ne peut pas s'exécuter. Conséquence : base non seedée, aucun compte démo.  
3. **`monitoring/grafana-provisioning/dashboards/dashboard-provider.yml:11-12` + `docker-compose.monitoring.yml:160-166` — Dashboards Grafana non montés au chemin attendu** : seuls le datasource et `midaserp-root.json` sont effectivement chargés ; les dashboards app/db/traefik/unleash ne seront pas visibles. Conséquence : monitoring incomplet / trompeur.  
4. **`monitoring/alertmanager.yml:18-103` (et suivants) — Placeholders `${...}` non substitués dans Alertmanager** : Alertmanager ne fait pas d'envsubst ; emails/webhooks/tokens restent littéraux. Conséquence : alerting inopérant ou config invalide.  
5. **`loadtests/common.js:108-121` — Syntaxe JS invalide (double `else`)** : le module common ne se charge pas. Conséquence : aucun test k6 (vitrine/api/login) ne peut démarrer.

> Note : le point #1 et #2 suffisent à rendre la **démo locale non démarrable** selon le guide. Les #3/#4 bloquent la “zéro erreur” monitoring. Le #5 bloque la validation de charge.

---

## Top risques démo (synthèse exécutive)

- **Démarrage démo impossible en l'état** (migrate + seed-demo). Priorité P0.
- **Healthcheck app potentiellement fragile** si `HOSTNAME` non forcé à `0.0.0.0` dans l'image runner.
- **Provisionnement client non idempotent** (mot de passe MinIO régénéré à chaque appel) → casse une relance.
- **Monitoring “cosmétique mais cassé”** (dashboards absents, alertmanager non templated, targets Linux/cross-network).
- **CI docker ne protège pas les stages réels** (migrator/cron/sauvegarde non buildés).
- **Docs de démo/runbooks partiellement désalignées** (mot de passe seed, port 5432, markdown corrompu load-testing, dashboards attendus).

## Correctifs minimaux recommandés (ordre d'exécution)

1. Dockerfile : `CMD` migrator -> `npx --no-install tsx ...` ; ajouter `ENV HOSTNAME=0.0.0.0 PORT=3000`.
2. docker-compose.demo.yml : seed-demo sur un target qui contient source+drizzle+scripts+tsconfig (ou nouveau stage `tools`).
3. CI : builder aussi `--target migrator` (et idéalement cron/sauvegarde) + `docker compose -f docker-compose.demo.yml config`.
4. Monitoring : corriger mount/provider dashboards + templating alertmanager (ou config statique valide) + documenter Linux-only.
5. loadtests/common.js : corriger le double `else`.
6. provisionner-client.sh : persister/réutiliser `MINIO_ROOT_PASSWORD` ; valider le sous-domaine.
7. guide-demo.md / runbooks : réaligner après correctifs et test réel.

## Limites de cet audit

- Audit statique (lecture seule). Aucune exécution Docker/compose/k6 effectuée dans cette session (cohérent avec contraintes). 
- L'existence réelle de `/api/health` est supposée cohérente (référencée partout) mais non re-testée ici ; `/metrics` n'a pas été confirmée dans le code.
- Les fichiers `infra/docker-compose.yml` (Traefik/Unleash registre) référencés par runbooks/prod n'ont pas été audités (hors périmètre listé), mais la dépendance est signalée.

*Audit réalisé sans modification de code, sans exécution de tests destructifs, sans push force.*