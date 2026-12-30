# Runbook — Déploiement production (registre central + premier client)

## Objectif

Déployer sur le VPS de production, dans l'ordre, l'infrastructure partagée
(Traefik + Unleash), l'application du **registre central**, puis le
**premier conteneur client**, vérifier l'ensemble par smoke tests, basculer
le trafic et surveiller 30 minutes — avec des critères Go/No-Go, un plan de
rollback chronométré et une communication prédéfinies.

> **Porte d'entrée obligatoire** : checklist pré-déploiement
> (`docs/phase-5-deployment-checklist.md`) validée à **100 %** + sign-offs
> (section 5 ci-dessous). Fenêtre standard : **02:00–04:00 UTC**, durée
> max 2 h (au-delà → rollback automatique).

**Références de timing et de rôles** : `docs/phase-5-go-live-plan.md`
(planning J-7 à J+7, rôles, communication).

---

## 0. Pré-requis VPS

### 0.1 Serveur & outils

| # | Pré-requis | Vérification |
|---|-----------|--------------|
| P-1 | Linux x86_64, ≥ 2 vCPU / 4 Go RAM, disque ≥ 40 Go (marges pour images Docker + volumes) | `df -h`, `free -m` |
| P-2 | Docker Engine + plugin **Compose v2** | `docker compose version` |
| P-3 | `curl`, `jq` (smoke tests), `openssl` (génération secrets), `git` | `command -v curl jq openssl git` |
| P-4 | Dépôt cloné sur le VPS, branche taggée `v<version>-release` (gel de code J-1) | `git describe --tags` |
| P-5 | Ports **80/443** ouverts vers l'hôte (redirections Traefik + défi HTTP-01 ACME) | `ss -lntp | grep -E ':80|:443'` |
| P-6 | Horloge synchronisée (NTP) — certificats TLS et sessions HMAC | `timedatectl` |

### 0.2 DNS (à créer **avant** tout déploiement, cf. `infra/README.md`)

| Enregistrement | Type | Cible | Usage |
|---|---|---|---|
| `@` (apex) | A/AAAA | IP du VPS | Site racine |
| `registre.<domaine-racine>` | A/AAAA | IP du VPS | Registre central (`REGISTRE_DOMAINE`) |
| `unleash.<domaine-racine>` (ou `flags.`) | A/AAAA | IP du VPS | Admin Unleash (`UNLEASH_DOMAINE`) |
| `*.<domaine-racine>` | A/AAAA | IP du VPS | Sous-domaines clients (`<sub>.<domaine-racine>`) |
| `status.<domaine-racine>` | A/AAAA | page de statut | Statuspage |

> Sans résolution DNS correcte, Let's Encrypt refuse de délivrer le
> certificat (défi HTTP-01) : le déploiement échoue au health check TLS.

### 0.3 SSL/TLS

- Géré par **Traefik** (`infra/docker-compose.yml`) : resolver ACME
  `midaserp`, redirection :80 → :443, renouvellement automatique.
- Vérifier après déploiement : `curl -sI https://<domaine> | head -1` →
  `HTTP/2 200` (ou 301), et `echo | openssl s_client -connect <domaine>:443`
  → `Verify return code: 0`.

### 0.4 Secrets (jamais commités — `infra/.env*` et `.env*` ignorés par git)

| Variable | Portée | Génération |
|---|---|---|
| `ACME_EMAIL` | Traefik (registre) | adresse de contact Let's Encrypt |
| `DB_PASSWORD` | base du registre (et `DATABASE_URL`) | `openssl rand -hex 24` |
| `SESSION_SECRET` | session HMAC du registre | `openssl rand -hex 32` |
| `BREVO_QUOTA_CLE_INTERNE` | **central-only** | `openssl rand -hex 24` |
| `API_PUBLIQUE_CLE_PRIVEE` | **central-only** (paire Ed25519 PEM) | `openssl genpkey -algorithm ed25519` |
| `STRIPE_WEBHOOK_SECRET` | **central-only** | fourni par Stripe |
| `CLES_API_CLE_INTERNE` | registre **et** chaque client (mêmes valeurs) | `openssl rand -hex 24` |
| `API_PUBLIQUE_CLE_PUBLIQUE` | registre **et** chaque client (mêmes valeurs) | dérivée de la paire Ed25519 |
| `REGISTRE_SECRET` | partagé registre ↔ clients (store modules) | `openssl rand -hex 24` |
| `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN`, `UNLEASH_DOMAINE` | Unleash (registre) | générés par `scripts/deploy-registre.sh` si `-` passé |
| `DB_PASSWORD`, `SESSION_SECRET` **client** | propres à chaque client, **distinctes** du registre | `openssl rand -hex 24` / `-hex 32` |

- Chaque fichier `.env` : `chmod 600`, propriétaire = utilisateur qui lance
  Docker, jamais dans le dépôt (`.gitignore`).
- Les secrets **central-only** ne doivent **jamais** être injectés dans un
  conteneur client (cf. `AGENTS.md`, checklist item I-06).

### 0.5 Monitoring, logs, sauvegardes

- Scraping `/api/health` (registre + client), alertes actives : CPU > 80 %
  5 min, RAM > 85 %, disque > 80 %, 5xx > 1 % (checklist I-10 à I-12).
- Logs conteneurs collectés (`docker logs` + collecteur centralisé), rotation OK.
- Sauvegarde DB quotidienne chiffrée configurée et **test de restauration
  < 30 jours** (B-05) ; snapshot manuel pré-go-live réalisé en Étape 4.

### 0.6 Sign-offs

Checklist `docs/phase-5-deployment-checklist.md` à **100 %** (items « Oui »
ou « N/A justifié »), signée Tech Lead, Sécurité, Ops/Infra, PO, COORD1.
Tout « Non » bloquant = **NO-GO** (section 5).

---

## 1. Étape 1 — Déploiement du registre central

### 1.1 Infrastructure partagée (Traefik + Unleash)

```bash
# Depuis la racine du dépôt, sur le VPS.
# "-" = génération openssl automatique des secrets Unleash (affichés une fois).
scripts/deploy-registre.sh <domaine-racine> <email-acme> - - unleash.<domaine-racine>

# Exemple :
scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
```

- Le script lance `docker compose -f infra/docker-compose.yml up -d --build`
  puis health-checke Traefik :80/:443 et
  `https://<unleash>/api/admin/health` (3 essais max).
- Codes de sortie : **0** OK · **1** échec docker/santé · **2** usage ou
  prérequis invalide. En 1/2 : corriger (DNS, ports, `ACME_EMAIL`) puis
  relancer — le script est idempotent (conserve les clés existantes de
  `infra/.env`).
- **Reporter immédiatement** les secrets générés (affichés en clair une
  seule fois) dans le coffre, puis dans `infra/.env.registre` (1.2).
- Après déploiement : changer le mot de passe admin par défaut d'Unleash.

### 1.2 Fichier `infra/.env.registre`

Compléter à partir de `infra/.env` (écrit par le script) + `.env.example`
(section registre). Modèle :

```bash
# --- Report de infra/.env (généré par scripts/deploy-registre.sh) ---
ACME_EMAIL=admin@midaserp.com
UNLEASH_DB_PASSWORD=<valeur openssl affichée>
UNLEASH_API_TOKEN=default:production.<valeur openssl affichée>
UNLEASH_DOMAINE=unleash.midaserp.com

# --- Base & session du registre ---
DB_PASSWORD=<openssl rand -hex 24>
SESSION_SECRET=<openssl rand -hex 32>

# --- Routage Traefik ---
REGISTRE_DOMAINE=registre.midaserp.com

# --- Central-only (jamais sur un conteneur client) ---
BREVO_QUOTA_CLE_INTERNE=<openssl rand -hex 24>
API_PUBLIQUE_CLE_PRIVEE=<PEM ed25519 complet>
STRIPE_WEBHOOK_SECRET=<secret Stripe>

# --- Partagé registre ↔ clients (mêmes valeurs partout) ---
CLES_API_CLE_INTERNE=<openssl rand -hex 24>
API_PUBLIQUE_CLE_PUBLIQUE=<clé publique ed25519>
REGISTRE_SECRET=<openssl rand -hex 24>

# --- Optionnels (dégradation silencieuse si absents, D13) ---
UNLEASH_URL=http://unleash:4242/api/
BREVO_CLE_API_TRANSACTIONNEL=
FEEDBACK_EMAIL_DESTINATAIRE=
SENTRY_DSN=
NEXT_PUBLIC_SENTRY_DSN=
```

```bash
chmod 600 infra/.env.registre
```

### 1.3 Application du registre (surcouche `infra/docker-compose.registre.yml`)

```bash
# 1) Build de l'image applicative (contexte = racine du dépôt, Dockerfile racine)
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  build app

# 2) Démarrage : db (healthcheck) → migrate (`npm run db:migrate`) → app
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  up -d
```

- **Vérifier la migration** (le service `migrate` tourne une fois puis
  s'arrête ; `app` ne démarre que si elle réussit) :

  ```bash
  docker compose --env-file infra/.env.registre \
    -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
    logs migrate
  ```

  0 erreur, `__drizzle_migrations` à jour. *Point de vigilance : si
  `drizzle-kit` est absent de l'image standalone, basculer le service
  `migrate` sur la cible `migrator` du Dockerfile racine (voir commentaire
  dans `infra/docker-compose.registre.yml`).*
- **Health checks** :

  ```bash
  curl -fsS https://registre.<domaine-racine>/api/health
  curl -s -o /dev/null -w '%{http_code}\n' https://registre.<domaine-racine>/api/licence/verifier   # 400 attendu
  docker compose --env-file infra/.env.registre \
    -f infra/docker-compose.yml -f infra/docker-compose.registre.yml ps   # tous "Up" / "healthy"
  ```
- **Seed + premier administrateur** (une fois après les migrations,
  cf. README « Premier compte administrateur ») :

  ```bash
  npm run db:seed   # grille paliers_tarifs (registre uniquement)

  ADMIN_EMAIL=... ADMIN_MOT_DE_PASSE="mot de passe long (>= 12 car.)" \
  DATABASE_URL=postgres://midaserp:<DB_PASSWORD>@db:5432/midaserp \
    docker compose --env-file infra/.env.registre \
      -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
      run --rm app npm run db:creer-admin
  ```

  Rejouer la commande avec le même email met à jour le mot de passe.
  Aucune inscription publique n'existe : sans ce compte, personne ne peut
  se connecter.

---

## 2. Étape 2 — Provisionnement du premier client

### 2.1 DNS **avant** le script

Créer `<sous-domaine>.<domaine-racine>` (A/AAAA → IP du VPS) : sans lui,
Let's Encrypt échoue pour ce client (`infra/README.md`).

### 2.2 Provisionnement

```bash
# Exemple : client "association-x", palier Essentiel (plafonds 150/3/1/1).
PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
PAGES_PUBLIQUES_MAX_PHOTOS=1 PAGES_PUBLIQUES_MAX_MO=1 \
REGISTRE_URL=https://registre.<domaine-racine> \
CLIENT_ID=<id du client dans la table clients> \
CLES_API_CLE_INTERNE=<valeur partagée> \
API_PUBLIQUE_CLE_PUBLIQUE=<valeur partagée> \
scripts/provisionner-client.sh association-x \
  <db-password-client> <session-secret-client> <domaine-racine>
```

- `DB_PASSWORD` / `SESSION_SECRET` du client : **distincts** de ceux du
  registre (isolation par infrastructure — ne jamais partager).
- Autres variables optionnelles passées de la même façon (Stripe, DeepL,
  SENTRY_DSN, quotas, …) : voir l'en-tête de
  `scripts/provisionner-client.sh` et `.env.example`.
- Le script lance `docker compose -p client-<sous-domaine> -f
  docker-compose.yml -f docker-compose.prod.yml up -d --build` : base
  dédiée, volumes dédiés, routage Traefik par labels, réseau `midaserp_web`.
- Créer ensuite le **premier administrateur** du client
  (`npm run db:creer-admin`, cf. README) et `CLIENT_ID` cohérent avec la
  table `clients` du registre.

---

## 3. Étape 3 — Smoke tests

Prérequis : `curl` + `jq` (sinon exit 3). Timeout 10 s, 3 tentatives.
Codes : **0** tous OK · **1** ≥ 1 échec · **2** usage · **3** prérequis ou
URL injoignable.

```bash
# 3.1 Registre central (traefik, unleash, licence/verifier, RBAC, store public)
./scripts/smoke-tests.sh https://registre.<domaine-racine> --registre \
  --junit smoke-registre.xml

# 3.2 Premier conteneur client (health, auth 401, RBAC, API publique, store,
#     webhook Stripe, push VAPID)
./scripts/smoke-tests.sh https://<sous-domaine>.<domaine-racine> \
  --client <sous-domaine> --api-key "<jeton API public de test>" \
  --junit smoke-client-<sous-domaine>.xml
```

- **Seuil d'entrée en production : exit 0 sur les deux runs** (les tests
  « skipped » — ex. clé VAPID absente — sont acceptés et documentés).
- Un exit 3 = URL injoignable → corriger DNS/TLS/Traefik avant tout ;
  un exit 1 = réparer le test en échec puis **relancer la suite complète**.
- Rapports JUnit conservés comme preuve (critère G du go-live).

---

## 4. Étape 4 — Basculement DNS + monitoring 30 min

1. **Snapshot DB** juste avant l'ouverture (registre + client) :

   ```bash
   docker compose --env-file infra/.env.registre \
     -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
     exec db pg_dump -U midaserp -Fc midaserp > /backups/pre-go-live-$(date +%Y%m%d-%H%M).dump
   ```
2. **Bascule DNS** (si l'IP ou l'instance a changé ; sinon les enregistrements
   de 0.2 suffisent) : réduire le TTL à la veille, puis repointer l'apex et
   le wildcard vers le VPS ; valider la propagation
   (`dig +short <domaine>` = IP du VPS).
3. **Ouverture du trafic / fin du mode maintenance** + communication
   (Slack `#go-live-<version>` + Statuspage).
4. **Monitoring intensif 30 min** :

| Contrôle | Seuil attendu | Détection |
|---|---|---|
| Erreurs 5xx | **0** (alerte si > 1 % sur 5 min) | logs Traefik / Grafana |
| Latence P95 | **< 200 ms** (alerte > 500 ms) | metrics |
| `/api/health` registre + client | 200 permanent | uptime check |
| CPU / RAM / disque | CPU < 80 %, RAM < 85 %, disque < 80 % | `docker stats`, Node Exporter |
| Alertes | toutes silencieuses | Grafana / Statuspage |
| Smoke tests (bonus relance) | exit 0 | `scripts/smoke-tests.sh` |

- **Tout critère de rollback (section 6) déclenché pendant les 30 min →
  décision COORD1 + Tech Lead en < 5 min.**
- Fin de fenêtre (04:00) : communication « go-live validé » ou « rollback
  effectué » (email + Slack + Statuspage).

---

## 5. Critères Go / No-Go — checklist 100 %

### GO (tous obligatoires, résumé de `docs/phase-5-go-live-plan.md` §3)

| # | Critère | Preuve |
|---|---------|--------|
| G-1 | Checklist pré-déploiement **100 %** + sign-offs | `docs/phase-5-deployment-checklist.md` |
| G-2 | 3 cycles de migration à blanc OK sur clone | `scripts/test-migration.ts` |
| G-3 | Tests d'intégration verts sur staging | `scripts/test-integration.ts` |
| G-4 | Perf cibles atteintes (P95 < 200 ms) | `scripts/test-performance.ts` |
| G-5 | UAT finale signée | `docs/phase-4-uat-checklist.md` |
| G-6 | Image `v<version>-release` buildée, scannée, < 500 Mo | CI |
| G-7 | Rollback testé **< 5 min** sur staging | chronomètre |
| G-8 | Secrets injectés, TLS valides, DNS propagé | vérif manuelle |
| G-9 | Équipe on-call briefée, runbooks accessibles | briefing |
| G-10 | Communication clients J-1 envoyée | copie email |

### NO-GO (un seul suffit)

NG-1 item checklist bloquant · NG-2 échec migration clone · NG-3 test
intégration/perf rouge · NG-4 anomalie UAT bloquante · NG-5 image non
conforme (CVE high, build fail) · NG-6 rollback > 5 min ou échoue ·
NG-7 secrets manquants / TLS invalide / DNS non propagé · NG-8 acteur
critique indisponible · NG-9 incident majeur en cours sur la prod existante.

**Décision** : consignée par écrit (canal `#go-live-<version>` + email),
signée **COORD1 + Tech Lead**. Exécuter ce runbook uniquement sur **GO**.

---

## 6. Procédure de rollback

### 6.1 Critères de déclenchement (R-1 à R-7)

5xx > 1 % sur 5 min · P95 > 500 ms sur 5 min · `/api/health` en échec
3 fois consécutives · migration échouée ou partielle · fonctionnalité
critique cassée (connexion, catalogue, commande, API publique) · perte ou
corruption de données · incident sécurité (secret exposé, CVE critique).

→ Décision **COORD1 + Tech Lead conjointement, < 5 min** après détection.

### 6.2 Rollback infra — cible **< 5 min** (aucune migration ni donnée touchées)

```bash
# 1) Arrêt des conteneurs de la version défaillante (< 1 min)
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  down

# 2) Retour à l'image précédente taggée v<version-1>-rollback (J-1) (< 2 min)
docker tag midaserp-registre:v<version-1>-rollback midaserp-registre:latest
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  up -d

# 3) Bascule DNS/Traefik vers l'instance précédente si blue/green (< 1 min)

# 4) Vérification (< 1 min)
curl -f https://registre.<domaine-racine>/api/health
./scripts/smoke-tests.sh https://registre.<domaine-racine> --registre
```

**Total cible < 5 min** (détecter → décider < 5 min en plus → global
< 10 min sans rollback DB). Puis communication rollback (section 8).

### 6.3 Rollback avec DB — cible **< 20 min** (uniquement si une migration
a été appliquée, R-4/R-6)

```bash
# 1) Stopper l'écriture : mode maintenance / down de l'app (< 2 min)
# 2) Restaurer le snapshot pré-go-live (10 min max)
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists \
  < /backups/pre-go-live-<timestamp>.dump

# 3) Image précédente (étape 2 ci-dessus) puis health + smoke tests
# 4) Communication obligatoire :
#    « Maintenance prolongée, retour version précédente,
#      données restaurées depuis <heure du snapshot>. »
```

> **ATTENTION** : restauration DB = **perte de toutes les écritures depuis
> le snapshot**. Décision **COORD1 + DBA uniquement**, jamais automatique.

### 6.4 Après rollback

1. RCA (cause racine) **dans les 24 h**, blameless.
2. Correction + re-validation complète (checklist, tests, UAT si régression).
3. Reprogrammation du go-live (minimum **J+2** après correction sur staging).
4. Communication clients : nouvelle date, excuses, transparence.

---

## 7. Contacts d'urgence

| Rôle | Nom | Téléphone | Email | Disponibilité go-live |
|------|-----|-----------|-------|----------------------|
| COORD1 (pilotage) | | | | J-1 à J+1 H24 |
| Tech Lead / Architecte | | | | J 01:30–04:30 |
| DevOps / Infra | | | | J 01:30–04:30 |
| DBA | | | | J 01:30–04:30 |
| QA / Tests | | | | J 01:30–04:30 |
| Support L1 | | | | J+1 08:00–20:00 |
| Direction | | | | Sur escalade |

- **Canal permanent pendant la fenêtre** : Slack/Teams
  `#go-live-<version>` + appel vidéo.
- **Escalade** : incident non résolu en 10 min → Tech Lead ; 20 min →
  COORD1 + Direction ; tout incident sécurité → Responsable Sécurité
  immédiatement (R-7).

---

## 8. Communication

| Moment | Canal | Destinataires | Message |
|--------|-------|---------------|---------|
| J-7 | Email + Slack | Clients, support, direction | Planning maintenance J 02:00–04:00 UTC, impact ~2 h, contacts urgence |
| J-1 | Email + Slack | Clients, support | Rappel + confirmation fenêtre + lien statuspage |
| J 02:00 | Slack + Statuspage | Interne | **DÉBUT** fenêtre, mode maintenance activé |
| J 02:30 | Slack | Interne | Migrations OK, app démarrée, smoke tests en cours |
| J 03:00 | Slack + Statuspage | Interne + clients | **OUVERTURE** trafic (ou rollback déclenché) |
| J 04:00 | Email + Slack + Statuspage | Clients, support, direction | **FIN** go-live : résumé, prochaines étapes, support |
| J+1 | Slack | Interne | Bilan hypercare : incidents, métriques |
| J+3 | Email + réunion | Stakeholders | Rex post-go-live, actions, planning vNext |

Statuspage publique (ex. `status.<domaine-racine>`) mise à jour en temps
réel à chaque message clé.

---

## 9. Hypercare & post-mortem

- **J+1 (hypercare)** : surveillance accrue (relances smoke tests matin +
  soir), traitement prioritaire des incidents, rétroaction utilisateurs.
- **J+3 (rex)** : bilan chiffré (métriques 30 min de monitoring, incidents,
  MTTR), actions d'amélioration, clôture des anomalies non bloquantes.
- **J+7** : clôture officielle — runbooks mis à jour (y compris ce
  document), documentation à jour, prochaine release planifiée.
- **Post-mortem** : template blameless prêt, publié **< 48 h** après tout
  incident majeur (B-10) : chronologie, cause racine, impact, actions avec
  responsables et échéances.

---

## Références

- `docs/phase-5-go-live-plan.md` — planning J-7 à J+7, rôles, communication, rollback
- `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement (100 % obligatoire)
- `docs/phase-5-formation-go-live.md` — formation des utilisateurs
- `scripts/deploy-registre.sh` — déploiement infra partagée (Traefik + Unleash)
- `scripts/provisionner-client.sh` — provisionnement d'un conteneur client
- `scripts/smoke-tests.sh` — smoke tests registre / client (exit 0/1/2/3)
- `infra/docker-compose.yml` + `infra/docker-compose.registre.yml` — topologie registre
- `docker-compose.yml` + `docker-compose.prod.yml` — topologie client
- `infra/README.md` — installation une fois par VPS, DNS avant provisioning
- `README.md` — décisions D12–D25, quotas par palier, bootstrap admin
- `AGENTS.md` — conventions, commandes, architecture
