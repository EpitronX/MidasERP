# Rapport de Reconnaissance — Demo & Ops Readiness

**Date** : 2027-01-01  
**Agent** : explore (Nemotron 3 Ultra)  
**Mode** : LECTURE SEULE — Aucune modification

---

## 1. Docker Compose Existants

### Fichiers trouvés (7 fichiers)

| Fichier | Rôle | Points clés |
|---------|------|-------------|
| `docker-compose.yml` | **Base client** (racine) | Services : `db`, `migrate`, `minio`, `app`, `cron`, `sauvegarde`. Volumes persistants : `db_data`, `uploads_data`, `wasm_modules_data`, `documents_data`, `chatter_data`, `minio_data`. Healthchecks sur tous les services. `app` dépend de `migrate` + `minio`. |
| `docker-compose.prod.yml` | **Surcouche production client** | Retire les ports (`ports: !reset []`), ajoute labels Traefik (routage `sous-domaine.domaine`), réseau externe `midaserp_web`, variables de quota par palier, secrets Stripe, registre, API publique, Sentry, Unleash. Usage : `docker compose -p client-<sub> -f docker-compose.yml -f docker-compose.prod.yml up -d` |
| `docker-compose.observabilite.yml` | **GlitchTip auto-hébergé** | Instance centrale unique (un projet par client). Services : `glitchtip-db`, `glitchtip-redis`, `glitchtip-migrate`, `glitchtip-web`, `glitchtip-worker`. Réseau `web` externe. **Pas de Prometheus/Grafana/Alertmanager** dans ce compose. |
| `docker-compose.outils.yml` | **Outils optionnels (profil `outils`)** | `redis`, `mailpit`, `gotenberg`, `metabase`, `uptime-kuma`, `ollama` — **non branchés à l'app** (ADR 0003, KISS/YAGNI). Ports sur loopback uniquement. |
| `infra/docker-compose.yml` | **Infrastructure partagée VPS** (déployée 1×/serveur) | `traefik` (ports 80/443, ACME Let's Encrypt, réseau `web`), `unleash-db`, `unleash` (feature flags partagés). Volumes : `traefik_certs`, `unleash_db_data`. |
| `infra/docker-compose.registre.yml` | **Registre central** (surcouche sur `infra/`) | Projet distinct `-p registre`. Services : `db` (port loopback 5433), `redis`, `migrate`, `app`. Volumes préfixés `registre_*`. Rejoint réseau `midaserp_web` (externe). Labels Traefik pour `REGISTRE_DOMAINE`. |
| `infra/openreplay/docker-compose.yml` | **OpenReplay** (analyse UX) | Existe (référencé dans les commentaires) — non lu dans cette passe. |

### **MANQUANT** : `docker-compose.demo.yml`
- Aucun fichier dédié à un environnement de démonstration.
- Le seed demo (`npm run db:seed-demo`) s'exécute sur une base existante (dev ou client), pas via un compose isolé.

---

## 2. Seed Demo Existant

### Fichiers

| Fichier | Description |
|---------|-------------|
| `src/db/seed-demo.ts` | Script principal (246 lignes). Crée 5 comptes (administrateur, gestionnaire, mc, artiste, pilotage) + données représentatives (lieu, artiste, événement, contact, adhérent, cotisation, billet, paiement, mouvement). **Rejouable sans doublon** (upsert). |
| `src/db/seed-demo.test.ts` | 15 tests Vitest : garde `verifierAutorisationSeedDemo` (prod = refusé sauf `DEMO_AUTORISER_PRODUCTION=true`), génération mot de passe. |
| `src/lib/donnees-demo.ts` | Logique pure (testable sans DB) : `PROFILS_DEMO`, `construireJeuDemo()`, `verifierAutorisationSeedDemo()`, `genererMotDePasseDemo()`. |
| `package.json` | Script `db:seed-demo` : `tsx src/db/seed-demo.ts`. |

### Variables d'env (`.env.example` lignes 283-299)
- `DEMO_AUTORISER_PRODUCTION=false` (défaut) — **garde obligatoire** : refuse en production sauf `true` explicite.
- `DEMO_MOT_DE_PASSE` — optionnel ; absent = génération aléatoire ≥16 chars (affiché **une fois**).

### Comportement
- **Développement/test** : autorisé automatiquement.
- **Production** : **bloqué** sauf `DEMO_AUTORISER_PRODUCTION=true` (ne jamais activer hors démo contrôlée).
- Mot de passe unique pour les 5 comptes (généré ou fourni).

### Points d'attention
- Pas d'isolation réseau/conteneur pour la démo : s'exécute sur la DB du conteneur ciblé.
- Pas de nettoyage automatique (données persistent).
- Pas de script de provisionnement complet "démo clé en main" (conteneur + DB + seed + smoke tests).

---

## 3. Monitoring Configs

### `monitoring/alerting-rules.yml` (314 lignes)
**7 groupes de règles Prometheus** — seuils alignés sur runbooks :

| Groupe | Règles clés | Sévérité |
|--------|-------------|----------|
| `disponibilite` | `HealthCheckHorsLigne` (2m), `ConteneurAppRedemarre`, `TauxErreur5xxEleve` (>1% 5m / >3% 2m) | P1 |
| `latence` | `LatenceP95Elevee` (>200ms 5m / >1s 2m) | P2 / P1 |
| `ressources-hote` | `DisquePresquePlein` (>80% 10m), `DisqueCritique` (>90% 2m), `MemoireSaturee` (>85% 10m), `CpuSature` (>90% 15m) | P2 / P1 |
| `base-de-donnees` | `ConnexionsDbProcheLimite` (>80%), `ConnexionsDbBloquees`, `BddIndisponible`, `TailleBaseEnCroissance` (+20Go/24h) | P1 / P2 / P3 |
| `sauvegarde-et-cron` | `SauvegardeEchouee` (36h), `SauvegardeJamaisExecutee` (24h), `CronJobEchoue`, `WebhooksEnRetard` (>100 15m) | P1 / P2 |
| `tls-traefik` | `CertificatPretExpire` (<15j), `CertificatACMEEchoue` | P2 |
| `dependances-optionnelles` | `RegistreInjoignable` (>20 échecs/1h, repli D13), `UnleashHorsService` | P3 |

**Prérequis métriques** (non obligatoires au démarrage) : `node_exporter` (job="node"), `postgres_exporter` (job="postgres"), Traefik natif (job="traefik"), `blackbox_exporter` (job="blackbox"), gauges applicatives `midaserp_sauvegarde_*`, `midaserp_cron_*`, `midaserp_webhooks_*`.

### `monitoring/grafana-dashboards.json` (658 lignes)
**4 dashboards provisionnables** (variable `${DS_PROMETHEUS}`) :

| Dashboard | UID | Panneaux clés |
|-----------|-----|---------------|
| Traefik | `midaserp-traefik` | req/s, taux 5xx (seuils 1%/3%), P95 (seuils 200ms/1s), routers actifs, débit par code, latence p50/p95/p99, débit par service, certificats TLS |
| Application | `midaserp-app` | Health check, taux erreur, sauvegarde dernière OK, auth connexions, store commandes/revenus, webhooks en attente/échecs, erreurs applicatives (GlitchTip + table) |
| Base de données | `midaserp-db` | Connexions/%max, transactions actives, taille totale, débit txn/blks, deadlocks/conflits, taille par base |
| Unleash | `midaserp-unleash` | Joignable, flags créés, appels API/s, évaluations par client, flags activés/désactivés, erreurs API |

**Liens croisés** vers runbooks (`alerting-runbook.md`, `on-call.md`, `scaling.md`, `backup-restore.md`).

### **MANQUANT** (dans `monitoring/`)
- `prometheus.yml` — pas de fichier de configuration Prometheus (règles seules).
- `alertmanager.yml` — pas de config de routage/notification.
- Exporters (`node_exporter`, `postgres_exporter`, `blackbox_exporter`) — **non définis** dans les compose (commentés dans `alerting-rules.yml` : "montage dans docker-compose.observabilite.yml" mais ce fichier ne les contient pas).
- `docker-compose.monitoring.yml` ou équivalent pour stack Prometheus/Grafana/Alertmanager.

---

## 4. Runbooks Existants (`docs/runbooks/`)

| Fichier | Contenu | Qualité |
|---------|---------|---------|
| `secret-rotation.md` (268 lignes) | Inventaire 18 secrets, fréquences (90j/1an/2an), procédures par secret (SESSION_SECRET, DB_PASSWORD, Ed25519, clés internes, Stripe, Brevo, DeepL, VAPID, age/S3), calendrier, check-lists avant/après/urgence. **Très complet.** | ✅ Excellent |
| `scaling.md` (115 lignes) | Provisionnement client (`scripts/provisionner-client.sh`), signaux d'alerte (CPU/RAM/Disque/DB/P95), paliers VPS (S/M/L), disque prioritaire, auto-découverte Traefik, scaling applicatif (1 conteneur/client, pas de réplication). | ✅ Complet |
| `rollback.md` (122 lignes) | Rollback infra <5min (sans migration), rollback DB <20min (avec snapshot `pg_dump`), décision COORD1+DBA, chronométrage, communication, post-mortem <48h. | ✅ Complet |
| `backup-restore.md` (161 lignes) | Backup nightly `age`+S3 (RPO 24h, RTO <60min), config, vérif quotidienne, ce qui n'est PAS sauvegardé, restauration complète/ciblée, test mensuel obligatoire avec journal, RPO/RTO suivi. | ✅ Complet |

### Runbooks référencés mais **non trouvés** dans `docs/runbooks/`
- `docs/runbook-deploiement-prod.md` (existe à la racine `docs/`)
- `docs/upgrade-process.md` (existe à la racine `docs/`)
- `docs/postmortem-template.md` (existe à la racine `docs/`)
- `docs/webhooks-idempotence.md` (existe à la racine `docs/`)
- `docs/on-call.md` (existe à la racine `docs/`)

---

## 5. Loadtests

**AUCUN** — dossier `loadtests/` inexistant (glob `loadtests/**` → 0 résultat).

---

## 6. Scripts Existants (`scripts/` — 36 fichiers)

### Provisionnement & Cycle de vie client
| Script | Rôle |
|--------|------|
| `provisionner-client.sh` | Crée/déploie un client (compose `-p client-<sub>`, build, up). Gère tous les quotas, secrets, observabilité. Génère `MINIO_ROOT_PASSWORD` auto si absent. |
| `arreter-client.sh` | `docker compose down` (volumes conservés). |
| `purger-client.sh` | `docker compose down -v` (confirmation interactive) — RGPD suppression définitive. |
| `deploy-registre.sh` | Déploie infra partagée (Traefik+Unleash) + registre central. Génère secrets Unleash, health checks Traefik/Unleash. |

### Tests & Validation
| Script | Rôle |
|--------|------|
| `smoke-tests.sh` (525 lignes) | **Complet** : modes `--registre` (Traefik, Unleash, licence, modules, store public) et `--client <sub>` (health, auth 401, RBAC 401, API publique ±jeton, store, webhook Stripe 400/500, push VAPID). Timeout 10s, 3 retries backoff. Rapport JUnit XML optionnel. Codes sortie 0/1/2/3. |
| `test-performance.ts` | Existe (non lu). |
| `test-integration.ts` | Existe (non lu). |

### Sauvegarde & Maintenance
| Script | Rôle |
|--------|------|
| `sauvegarde-chiffree.sh` | `pg_dump` custom + tar fichiers (uploads, stockage, wasm) → `age` chiffrement → `aws s3 cp`. Sort silencieusement si variables manquantes (dégradation silencieuse). |
| `nettoyer-horodatages-non-utc.ts` | Hygiène. |
| `purger-donnees-temporaires.ts` | Exports/orphelins/logs (cron dimanche 4h). |

### Coordination & QA (Phase 7 / COORD1)
| Script | Rôle |
|--------|------|
| `run-qa.mjs` | `lint → check:env → typecheck → test → build` + intégrité fichiers. |
| `check-env-alignment.mjs` | Alignement `.env.example` vs compose. |
| `check-migrations-journal.mjs` | Journal migrations vs fichiers. |
| `check-api-protection.mjs` | Vérif MATRICE autorisation. |
| `check-routes-zod.mjs` | Routes + validation zod. |
| `check-schema-migrations.mjs` | Schéma vs migrations. |
| `check-docker-env.mjs` | Variables Docker. |
| `check-adr-index.mjs` | Index ADR. |
| `rsi-loop.ts` | Boucle RSI formelle (OBSERVE/ANALYZE/FIX/VERIFY) — cron 1h. |
| `coord-polling.ts` | Polling bus tâches/locks — cron 30s. |
| `coord-automation.ts` | Daemon automation (cron 1h RSI + intégrité). |
| `coord-ack.ts`, `coord-doctor.ts`, `coord-git.ts`, `coord-status.ts`, `coord-responder.ts`, `coord-io.ts` | Coordination COORD1. |
| `rotate-coord-log.ts` | Rotation logs coordination. |
| `fix-bus.mjs`, `clean-locks.ts`, `clean-timestamps.ts` | Maintenance bus. |
| `saga-coordinator.ts`, `policy-engine.ts`, `circuit-breaker.ts`, `dlq.ts` | Patterns résilients. |
| `test-migration.ts` | Test migrations. |
| `health-endpoint.ts` | Health check. |

---

## 7. Synthèse : Ce qui Existe vs Ce qui Manque

### ✅ **EXISTE** (Solide, prêt production)

| Domaine | Éléments |
|---------|----------|
| **Docker** | Compose client (base + prod), infra partagée, registre, observabilité (GlitchTip), outils optionnels. Multi-target Dockerfile (migrator, cron, runner, sauvegarde). |
| **Seed Demo** | Script complet, testé, gardé (prod), rejouable, mot de passe unique affiché une fois. |
| **Monitoring (règles + dashboards)** | Alerting-rules Prometheus (7 groupes, seuils alignés runbooks), 4 dashboards Grafana provisionnables avec liens runbooks. |
| **Runbooks** | 4 runbooks core (secrets, scaling, rollback, backup-restore) — **très complets**, décision COORD1+DBA tracée, chronométrage, communication, post-mortem. |
| **Scripts Ops** | Provisionnement/arrêt/purge client, déploiement registre, smoke tests complets (JUnit), backup chiffré age+S3, coordination COORD1, QA automatisée. |
| **Variables** | `.env.example` exhaustif (299 lignes), portées documentées (registre seul / client / partagé), génération openssl documentée. |

### ❌ **MANQUE** (Gaps identifiés pour Demo & Ops Readiness)

| Domaine | Manquant | Impact |
|---------|----------|--------|
| **Docker Demo** | `docker-compose.demo.yml` — environnement démo isolé (conteneur + DB + seed + nettoyage) | Impossible de lancer une démo "clé en main" sans toucher à un client existant. |
| **Monitoring Stack** | `prometheus.yml`, `alertmanager.yml`, exporters (node, postgres, blackbox), `docker-compose.monitoring.yml` | Règles et dashboards existent mais **aucune stack Prometheus/Grafana/Alertmanager déployable** — monitoring inopérant. |
| **Load Tests** | Dossier `loadtests/` (k6, artillery, ou equivalent) | Pas de validation de charge avant go-live / scaling. |
| **Runbook Déploiement Prod** | Existe à `docs/runbook-deploiement-prod.md` (non dans `docs/runbooks/`) — à vérifier si complet. | Référencé par rollback/scaling mais hors dossier runbooks. |
| **Démo Automatisée** | Script `demo:up` / `demo:down` / `demo:reset` (provision + seed + smoke + nettoyage) | Opérations manuelles multiples pour une démo. |
| **Alertmanager Config** | Routage notifications (Slack, email, PagerDuty), inhibition, groupement. | Alertes Prometheus sans destination = silencieuses. |
| **Blackbox Exporter Config** | Fichier `blackbox.yml` pour probes `/api/health` (registre + clients). | Règle `HealthCheckHorsLigne` inopérante sans probes configurés. |

---

## 8. Points d'Attention Majeurs

1. **Monitoring inopérant sans stack Prometheus** : Les règles et dashboards sont **prêts** mais il n'y a **aucun compose** qui déploie Prometheus + Alertmanager + Grafana + exporters. C'est le gap #1 pour "Ops Readiness".

2. **Pas d'environnement démo isolé** : Le seed demo s'exécute sur une DB existante. Pour une vraie démo (salons, prospects), il faut un `docker-compose.demo.yml` qui monte un conteneur + DB éphémères, seed, smoke tests, et s'auto-nettoie.

3. **Variables critiques non injectées par compose** : README note que `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` ne sont **pas tous déclarés** dans les docker-compose*.yml — à vérifier et corriger.

4. **Sauvegarde registre central** : `backup-restore.md` §1 note "Base du registre central : **à configurer séparément** si le script n'est lancé que côté client" — point de vigilance.

5. **Load tests absents** : Requis pour valider les paliers VPS (scaling.md) et les seuils d'alerte (P95, 5xx).

6. **OpenReplay compose non lu** : `infra/openreplay/docker-compose.yml` existe — à intégrer dans la stack observabilité si utilisé.

---

## 9. Recommandations Priorisées (pour l'agent coordinateur)

| Priorité | Action | Fichiers cibles |
|----------|--------|-----------------|
| **P0** | Créer `docker-compose.monitoring.yml` (Prometheus, Alertmanager, Grafana, node_exporter, postgres_exporter, blackbox_exporter) + `prometheus.yml` + `alertmanager.yml` + `blackbox.yml` | `monitoring/` |
| **P0** | Créer `docker-compose.demo.yml` (service `demo-db`, `demo-app`, `demo-seed`, `demo-smoke`, `demo-cleanup`) + script `demo:up`/`demo:down` | Racine, `scripts/` |
| **P1** | Ajouter `loadtests/` (k6 recommandé : script fumée + charge progressive + paliers) | `loadtests/` |
| **P1** | Vérifier/injecter les 3 secrets "central-only" dans les compose concernés (registre + clients) | `docker-compose.yml`, `docker-compose.prod.yml`, `infra/docker-compose.registre.yml` |
| **P2** | Déplacer `runbook-deploiement-prod.md`, `upgrade-process.md`, `postmortem-template.md` vers `docs/runbooks/` ou créer index | `docs/runbooks/` |
| **P2** | Documenter la config OpenReplay dans `monitoring/` ou `infra/` | `infra/openreplay/` |

---

*Rapport généré en lecture seule — aucune modification apportée au codebase.*