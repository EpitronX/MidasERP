# Runbook — Déploiement production (registre central + premier client)

## Objet & périmètre

Procédure opérationnelle, pas à pas, pour mettre MidasERP en production sur le
VPS : d'abord le **registre central** (Traefik + Unleash + application
registre), puis le **premier conteneur client**. Elle exécute concrètement le
plan de Go-Live (`docs/phase-5-go-live-plan.md`) à l'aide des scripts du
dépôt ; elle ne s'y substitue pas : les critères Go/No-Go, les rôles et les
seuils de rollback font foi dans ce plan.

> **Prérequis de phase** : `docs/phase-5-deployment-checklist.md` validée à
> 100 % et sign-offs complets avant toute exécution en fenêtre de maintenance.

**Séquence résumée** (durées cibles, fenêtre standard 02:00–04:00 UTC) :

| # | Étape | Outil / commande | Durée cible | Critère de sortie |
|---|-------|------------------|-------------|-------------------|
| 0 | Pré-requis VPS (Docker, DNS, SSL, secrets) | manuel | J-7 | §1 tout vert |
| 1 | Déploiement registre central | `scripts/deploy-registre.sh` + surcouche `infra/docker-compose.registre.yml` | 20 min | exit 0 + health checks |
| 2 | Provisionnement premier client | `scripts/provisionner-client.sh` | 15 min | exit 0 + `https://<sous>.<racine>` joignable |
| 3 | Smoke tests (`--registre` puis `--client`) | `scripts/smoke-tests.sh` | 5 min | exit 0 des deux runs |
| 4 | Bascule DNS + monitoring 30 min | manuel | 45 min | 0 erreur 5xx, P95 < 200 ms |
| 5 | Décision Go/No-Go + communication | réunion + canal `#go-live-<version>` | — | G-1…G-10 à 100 % |

---

## 1. Pré-requis VPS

### 1.1 Système & Docker

- VPS Linux x86_64, **≥ 2 vCPU / 4 Go RAM** (8 Go recommandés : build
  Docker + Postgres + Redis + Unleash cohabitent), disque **≥ 40 Go SSD**.
- Accès sudo, horloge NTP synchronisée (sessions HMAC 12 h et certificats
  TLS en dépendent).
- Docker ≥ 24 + **plugin Compose v2** :

```bash
docker --version
docker compose version
```

- Outils hôtes : `curl`, `jq` (indispensables à `scripts/smoke-tests.sh`),
  `openssl`, `git`, `dig` (ou `nslookup`).
- Pare-feu : **80/tcp et 443/tcp ouverts** (défi HTTP-01 Let's Encrypt +
  trafic), tout le reste fermé (Postgres 5432 et Redis 6379 ne sont jamais
  publiés : réseau Docker interne uniquement).

### 1.2 DNS

Enregistrements créés **au plus tard à J-7** (la propagation et le TTL sont
le chemin critique) :

| Enregistrement | Type | Cible | Pour |
|----------------|------|-------|------|
| `<domaine-racine>` (ex. `midaserp.com`) | A / AAAA | IP publique du VPS | vitrine, domaine racine |
| `registre.<domaine-racine>` | A / AAAA | IP publique du VPS | registre central (étape 1) |
| `unleash.<domaine-racine>` | A / AAAA | IP publique du VPS | feature flags |
| `<sous-domaine>.<domaine-racine>` | A / AAAA | IP publique du VPS | **chaque** client (étape 2, **avant** le provisionnement) |

- Baisser le **TTL à 300 s** sur les enregistrements concernés à J-7, le
  remonter à J+3 après la bascule stabilisée.
- Rechercher `dig +short registre.<domaine-racine>` avant chaque étape : sans
  résolution correcte, Let's Encrypt refuse le certificat (HTTP-01).

### 1.3 SSL / TLS

- Géré par Traefik, resolver ACME **`midaserp`** (HTTP-01 sur l'entrypoint
  `web`, redirection 80 → 443), stockage `/letsencrypt/acme.json`
  (volume `traefik_certs`, permissions 600).
- `ACME_EMAIL` valide obligatoire (contact Let's Encrypt), défini au §1.5.
- Renouvellement automatique : vérifier après déploiement que
  `https://registre.<domaine-racine>` présente un certificat valide
  (`openssl s_client -connect … -servername … | openssl x509 -noout -dates`).

### 1.4 Secrets — règles

- **Jamais** dans git, jamais dans une image Docker ; `NEXT_PUBLIC_*` est
  public par construction (bundle client) : jamais un secret.
- Secrets **central-only** : `BREVO_QUOTA_CLE_INTERNE`,
  `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` — présents uniquement
  sur le registre, jamais dans un conteneur client.
- `API_PUBLIQUE_CLE_PUBLIQUE` : présente sur le registre **et** chaque
  conteneur client.
- Génération : `openssl rand -hex 24` (≥ 12 caractères, le minimum imposé
  par `scripts/deploy-registre.sh`).
- Rotation : consigner chaque valeur + date dans le gestionnaire de secrets
  de l'équipe ; rotation trimestrielle ou à chaque départ d'équipe.

### 1.5 Modèle `infra/.env.registre`

`infra/.env.registre` est le fichier d'environnement du déploiement complet
du registre (socle + application) : il sert à la fois d'`--env-file`
(interpolation de `infra/docker-compose.yml` **et**
`infra/docker-compose.registre.yml`) et d'`env_file` du service `app`
(injection dans le conteneur). Il est **généré par
`scripts/deploy-registre.sh`** (les secrets socle y sont persistés) ; si
votre version du script n'écrit que `infra/.env`, assemblez-le ainsi :

```bash
# infra/.env.registre = configuration socle (déjà écrite par deploy-registre.sh)
#                     + configuration applicative registre
cp infra/.env infra/.env.registre
cat >> infra/.env.registre <<'EOF'

# ── Application registre central (générer chaque secret : openssl rand -hex 24) ──
DB_PASSWORD=<openssl rand -hex 24>
SESSION_SECRET=<openssl rand -hex 24>
REGISTRE_DOMAINE=registre.midaserp.com
BREVO_QUOTA_CLE_INTERNE=<secret>
API_PUBLIQUE_CLE_PRIVEE=<clé Ed25519 privée>
API_PUBLIQUE_CLE_PUBLIQUE=<clé Ed25519 publique>
STRIPE_WEBHOOK_SECRET=<secret>
EOF
chmod 600 infra/.env.registre
```

Clés obligatoires pour l'étape 1 : `ACME_EMAIL`, `UNLEASH_DB_PASSWORD`,
`UNLEASH_API_TOKEN`, `UNLEASH_DOMAINE` (socle) ; `DB_PASSWORD`,
`SESSION_SECRET` (application). Toutes les autres intégrations (Brevo,
Stripe, DeepL, VAPID, Sentry, OpenReplay) sont **optionnelles** : dégradation
silencieuse si absentes (cf. `.env.example`, commentaire par clé).

---

## 2. Étape 1 — Déploiement du registre central

> Responsable : DevOps. Fenêtre cible : J 02:00–02:30.

### 1er temps — socle (Traefik + Unleash), script dédié

```bash
cd <racine du dépôt>
scripts/deploy-registre.sh <domaine-racine> <email-acme> - - unleash.<domaine-racine>
# ex. : scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
```

- Les arguments `-` déclenchent la génération openssl des secrets Unleash
  (affichés une seule fois : les reporter dans le gestionnaire de secrets et
  dans l'`.env` de chaque futur conteneur client).
- Le script persiste `ACME_EMAIL`, `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN`,
  `UNLEASH_DOMAINE` dans `infra/.env`, lance
  `docker compose -f infra/docker-compose.yml up -d --build` puis vérifie :
  Traefik `:80` (redirection HTTPS), Traefik `:443`, puis
  `https://unleash.<racine>/api/admin/health` → **200**.
- Codes de sortie : `0` = OK, `1` = échec docker/santé, `2` = usage ou
  prérequis invalide. **Tout ≠ 0 = stop, ne pas passer à la suite.**
- Immédiatement après : ouvrir `https://unleash.<racine>` et changer le mot
  de passe administrateur par défaut d'Unleash.

### 2e temps — application registre (surcouche)

```bash
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  --env-file infra/.env.registre up -d --build
```

La surcouche `infra/docker-compose.registre.yml` ajoute au socle :
`app` (image Next.js standalone, cible `runner`), `db` (Postgres 17 dédié),
`redis`, et `migrate` (applique `npm run db:migrate` au démarrage, `app`
attend sa réussite). Le routeur Traefik `registre` est découvert par labels
sur `Host(${REGISTRE_DOMAINE:-registre.<domaine-racine>})`, entrypoint
`websecure`, TLS resolver `midaserp`.

### Vérifications (toutes obligatoires)

```bash
# État des conteneurs : db, redis, migrate (exited 0), app (healthy)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  --env-file infra/.env.registre ps

# Migrations : journal drizzle == fichiers appliqués, 0 erreur
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  --env-file infra/.env.registre logs migrate

# Santé applicative
curl -fsS https://registre.<domaine-racine>/api/licence/verifier   # 400 attendu (route vivante, valide son entrée)
curl -fsS https://registre.<domaine-racine>/api/store/modules      # 200, catalogue public
```

- **0 erreur** dans `logs migrate` ; `restart: "no"` sur `migrate` = il ne
  doit **pas** boucler.
- Créer le premier administrateur du registre : `npm run db:creer-admin`
  (voir README « Bootstrap », mot de passe ≥ 12 caractères).
- **Critère de sortie** : les trois curl ci-dessus + health checks du script
  en `exit 0`.

---

## 3. Étape 2 — Provisionnement du premier client

> Responsable : DevOps. Fenêtre cible : J 02:30–02:45.
> **DNS d'abord** : l'enregistrement `<sous-domaine>.<domaine-racine>` doit
> déjà pointer vers le VPS (§1.2), sinon Let's Encrypt échoue au
> provisionnement.

```bash
scripts/provisionner-client.sh <sous-domaine> <db-password> <session-secret> <domaine-racine>
# ex. : scripts/provisionner-client.sh association-x "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" midaserp.com
```

- Lance `docker compose -p client-<sous-domaine> -f docker-compose.yml -f
  docker-compose.prod.yml up -d --build` : conteneur + base Postgres
  dédiés, routeur Traefik `Host(<sous-domaine>.<racine>)`, volumes
  persistants, réseau externe `midaserp_web`.
- Variables à exporter **avant l'appel** selon le cas : plafonds de palier
  (`PLAFOND_CONTACTS_EMAIL`, `PLAFOND_PAGES_PUBLIQUES`, …), rattachement au
  registre (`REGISTRE_URL=https://registre.<racine>`, `CLIENT_ID`,
  `CLES_API_CLE_INTERNE`, `API_PUBLIQUE_CLE_PUBLIQUE`), intégrations
  optionnelles (Stripe, DeepL, Sentry…). Liste complète : en-tête de
  `scripts/provisionner-client.sh` et `.env.example`.

### Vérifications

```bash
docker compose -p client-<sous-domaine> ps                 # app healthy, db healthy
curl -fsS https://<sous-domaine>.<domaine-racine>/api/health   # 200 {"statut":"ok"}
```

- Créer l'administrateur du client : `npm run db:creer-admin` (voir README).
- **Critère de sortie** : health 200 + page `/login` atteignable.

---

## 4. Étape 3 — Smoke tests (`--registre` puis `--client`)

> Responsable : QA. Fenêtre cible : J 02:45–03:00.
> Prérequis : `curl` **et** `jq` (sinon `exit 3`). Codes : `0` OK ·
> `1` échec de test · `2` usage · `3` prérequis/URL injoignable.

```bash
# 1) Registre central (traefik, unleash, licence/verifier, RBAC modules, store)
scripts/smoke-tests.sh https://registre.<domaine-racine> --registre \
  --junit smoke-registre.xml

# 2) Conteneur client (health, auth, RBAC, API publique, store, webhook Stripe, push VAPID)
scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine> \
  --api-key "<clé-publique-api-publique>" --junit smoke-client.xml
```

- Sans `--api-key`, le test API publique ne vérifie que le refus 401 sans
  jeton ; avec la clé, il vérifie un `200` réel — **exécuter les deux formes**
  si la clé est disponible.
- Les deux runs doivent sortir `exit 0` et le résumé
  `Tous les tests passent`. Un test `skipped` (ex. clé VAPID non
  configurée) n'est pas un échec : le consigner comme réserve au PV.
- Conserver les rapports JUnit comme preuve (critère G-checklist).

---

## 5. Étape 4 — Bascule DNS + monitoring 30 minutes

> Responsable : DevOps + Tech Lead. Fenêtre cible : J 03:00–04:00.

### Bascule (J 03:00)

1. Confirmer en interne (`#go-live-<version>` + statuspage) : « ouverture du
   trafic ».
2. Si l'instance précédente est encore en place (blue/green) : basculer les
   enregistrements A/AAAA vers la nouvelle instance ; sinon : le DNS pointe
   déjà vers le VPS, il suffit de désactiver le mode maintenance (retirer la
   middleware/limiter Traefik).
3. Vérifier la propagation : `dig +short <domaine>` = nouvelle IP, puis
   curl depuis l'extérieur (réseau 4G/dns public) : `/api/health` → 200.

### Monitoring intensif — 30 minutes (J 03:15–03:45)

```bash
# Conteneurs : CPU/RAM, état healthy
docker stats --no-stream
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  --env-file infra/.env.registre ps
docker compose -p client-<sous-domaine> ps

# Erreurs applicatives (0 ligne attendue)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  --env-file infra/.env.registre logs --since 5m app 2>&1 | grep -Ei 'error|5[0-9][0-9]'

# Re-passer les smoke tests en fin de fenêtre
scripts/smoke-tests.sh https://registre.<domaine-racine> --registre
scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine>
```

**Seuils d'arrêt (rollout → rollback immédiat, cf. R-1…R-7 du plan Go-Live)** :

| # | Indicateur | Seuil |
|---|------------|-------|
| R-1 | Taux d'erreur 5xx | > 1 % sur 5 min |
| R-2 | Latence P95 | > 500 ms sur 5 min (cible normale < 200 ms) |
| R-3 | `/api/health` | 3 échecs consécutifs (30 s) |
| R-4 | Journal des migrations | `__drizzle_migrations` ≠ fichiers `drizzle/` |
| R-5 | Fonctionnalité critique | connexion, catalogue, commande, API publique cassées |
| R-6 | Données | toute anomalie DB détectée (DBA) |
| R-7 | Sécurité | brèche, secret exposé, CVE critique exploité |

À J 03:45 : si tous les indicateurs sont verts → communication « go-live
validé » (COORD1) ; sinon → §7 (rollback).

---

## 6. Critères Go / No-Go

**Décision = GO uniquement si les 10 critères sont à 100 %** (copie
conforme de `docs/phase-5-go-live-plan.md` §3, signée COORD1 + Tech Lead) :

| # | Critère GO | Preuve |
|---|-----------|--------|
| G-1 | Checklist pré-déploiement 100 % (`docs/phase-5-deployment-checklist.md`) | sign-offs complets |
| G-2 | 3 cycles de migration à blanc réussis sur clone | rapports `scripts/test-migration.ts` |
| G-3 | Tests d'intégration verts sur staging | `scripts/test-integration.ts` |
| G-4 | Tests performance cibles atteintes (P95 < 200 ms) | rapport `scripts/test-performance.ts` |
| G-5 | UAT finale signée | `docs/phase-4-uat-checklist.md` |
| G-6 | Image `v<version>-release` buildée, scannée, pushée | artefacts CI |
| G-7 | Rollback testé < 5 min sur staging | chronométré, documenté |
| G-8 | Secrets injectés, SSL valides, DNS propagé | vérification manuelle + monitoring |
| G-9 | Équipe on-call briefée, runbooks accessibles | checklist briefing |
| G-10 | Communication clients envoyée (J-1) | copie email/notification |

**NO-GO** : un seul critère NG suffit (NG-1…NG-9, plan Go-Live §3) — item
checklist bloquant, migration échouée, test rouge, anomalie UAT bloquante,
image non conforme, rollback > 5 min, secrets/SSL/DNS manquants, équipe
critique indisponible, incident majeur en cours. Action : **report du
go-live**, correction, reprogrammation (au minimum J+2 après correction
déployée sur staging).

---

## 7. Procédure de rollback

### 7.1 Rollback infrastructure — cible **< 5 min** (sans migration)

Déclenchement : un seuil R-1…R-5 est franchi. Décision **COORD1 + Tech
Lead**, exécution DevOps, chronomètre démarré à la détection.

```bash
# 1) Retour au code de la version précédente (tag préparé au J-1 : v<version-1>-rollback)
git checkout "v<version-1>"

# 2) Redéploiement du registre sur l'image précédente (socle + app + migrations réappliquées si compatibles)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  --env-file infra/.env.registre up -d --build

# 3) Si la bascule DNS a eu lieu : revenir à l'ancienne IP/valeur (TTL 300 s, propagation ~5 min)

# 4) Health checks + smoke tests critiques
curl -fsS https://registre.<domaine-racine>/api/licence/verifier    # 400 attendu
scripts/smoke-tests.sh https://registre.<domaine-racine> --registre
scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine>
```

- **Conteneur client seul concerné** : `scripts/arreter-client.sh
  <sous-domaine>` puis relancer `scripts/provisionner-client.sh` sur la
  version précédente (les volumes sont conservés, aucune donnée perdue).
- Cible : **≤ 3 min** d'exécution + health checks → **< 5 min** au total.

### 7.2 Rollback avec base de données — cible **< 20 min**

Déclenchement : R-4 (migration échouée/partielle) ou R-6 (données).
**Décision COORD1 + DBA exclusivement** : toute restauration **efface les
données écrites depuis le snapshot**.

```bash
# 0) Snapshot PRÉ-fenêtre (étape obligatoire à J 02:02, avant toute migration)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  --env-file infra/.env.registre exec -T db \
  pg_dump -U midaserp -d midaserp -Fc > /backups/pre-go-live-$(date +%Y%m%d-%H%M%S).dump

# 1) Toutes les étapes du §7.1 (retour version précédente)

# 2) Restauration du snapshot (le fichier doit être monté/copié dans le conteneur db)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  --env-file infra/.env.registre exec -T db \
  pg_restore -U midaserp -d midaserp --clean --if-exists < /backups/pre-go-live-<timestamp>.dump

# 3) Vérification intégrité (DBA) : comptages métier, audit_log, __drizzle_migrations == journal
# 4) Health checks + smoke tests (§7.1, étapes 4)
```

- Budget : décision ≤ 5 min, infra ≤ 3 min, DB ≤ 10 min, vérifications
  ≤ 2 min → **< 20 min** au total.
- Communication obligatoire : « Maintenance prolongée, retour version
  précédente, données depuis 02:00 restaurées. » (statuspage + email).

### 7.3 Après rollback

1. **RCA sous 24 h** — post-mortem blameless (§10).
2. Correction + cycle de validation complet (checklist, tests, UAT si
   régression métier).
3. Reprogrammation du go-live : **J+2 minimum** après correction sur staging.
4. Communication clients : nouvel créneau, excuse, transparence.

---

## 8. Contacts d'urgence

À remplir avant J-1 et afficher dans le canal `#go-live-<version>` :

| Rôle | Nom | Téléphone | Email | Disponibilité go-live |
|------|-----|-----------|-------|----------------------|
| COORD1 (décision finale, Go/No-Go, rollback) | | | | J-1 à J+1 H24 |
| Tech Lead (arbitrage technique) | | | | J 01:30–04:30 |
| DevOps (déploiement, DNS/SSL, rollback) | | | | J 01:30–04:30 |
| DBA (migrations, snapshot, restauration) | | | | J 01:30–04:30 |
| QA (smoke tests) | | | | J 01:30–04:30 |
| Support L1 (triage incidents) | | | | J+1 08:00–20:00 |
| Direction (escalade) | | | | Sur escalade |

**Escalade** : incident bloquant → Support L1 (triage 5 min) → Tech Lead +
DevOps → COORD1 (décision rollback) → Direction. Aucun déclenchement de
rollback sans COORD1 + Tech Lead (DBA en plus si restauration).

---

## 9. Communication

Canal : `#go-live-<version>` (Slack/Teams) + appel vidéo permanent pendant
la fenêtre + statuspage publique (ex. `status.midaserp.io`).

| Moment | Canal | Destinataires | Contenu | Responsable |
|--------|-------|---------------|---------|-------------|
| J-7 | Email + Slack | clients, support, direction | maintenance J 02:00–04:00, impact (~2 h), contacts urgence | COORD1 |
| J-1 | Email + Slack | clients, support | rappel, confirmation fenêtre, lien statuspage | COORD1 |
| J 02:00 | Slack + Statuspage | interne | **DÉBUT** fenêtre, mode maintenance activé | DevOps |
| J 02:30 | Slack | interne | migrations OK, app démarrée, smoke tests en cours | Tech Lead |
| J 03:00 | Slack + Statuspage | interne + clients | **OUVERTURE** trafic, go-live validé (ou rollback déclenché) | COORD1 |
| J 04:00 | Email + Slack + Statuspage | clients, support, direction | **FIN** go-live, résumé, contact support | COORD1 |
| J+1 | Slack | interne | bilan hypercare, incidents, métriques | Tech Lead |
| J+3 | Email + réunion | stakeholders | rex post-go-live, actions, planning vNext | COORD1 |

**Hypercare J+1 à J+3** : surveillance accrue (§5 monitoring quotidiennement),
traitement prioritaire des incidents, rétroaction utilisateurs collectée.

---

## 10. Post-mortem

- **Sous 24 h** après tout incident (y compris rollback) : réunion
  **blameless** — chronologie, cause racine (5 pourquoi), impact, ce qui a
  bien marché, actions correctives avec responsable + échéance.
- Livrable : note `docs/post-mortem-<version>.md` (modèle : chronologie /
  causes / actions / leçons apprises), diffusée à l'équipe et à la direction.
- **J+3** : rex post-go-live (plan Go-Live §6) — métriques, incidents,
  clôture des anomalies non bloquantes, planning vNext.
- **J+7** : clôture officielle — runbooks mis à jour (y compris celui-ci,
  si une étape a dévié), documentation à jour, prochaine release planifiée.

---

## 11. Références

- `docs/phase-5-go-live-plan.md` — planning, rôles, Go/No-Go, rollback, communication (source des critères §6–§9)
- `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement (porte d'entrée, 100 % exigé)
- `docs/phase-6-deploiement-production.md` — livrables et garde-fous de phase
- `docs/architecture-registre-client.md` — topologie registre / conteneurs clients
- `scripts/deploy-registre.sh` — déploiement socle (Traefik + Unleash)
- `scripts/provisionner-client.sh` — provisionnement conteneur client
- `scripts/arreter-client.sh` — arrêt client (volumes conservés, rollback client)
- `scripts/smoke-tests.sh` — smoke tests registre / client
- `infra/docker-compose.yml` — socle VPS (Traefik, Unleash)
- `infra/docker-compose.registre.yml` — surcouche application registre (app, db, redis, migrate)
- `docker-compose.yml` / `docker-compose.prod.yml` — conteneur client
- `README.md` — décisions D12–D25, quotas par palier, bootstrap admin
- `AGENTS.md` — conventions, commandes, architecture
