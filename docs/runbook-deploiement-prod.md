# Runbook — Déploiement production (registre central + premier client)

> **Phase 6 — Mise en production.** Ce runbook est la procédure d'exécution
> du jour J. Il découle de `docs/phase-5-go-live-plan.md` (planning,
> Go/No-Go, rollback, communication), `docs/phase-5-deployment-checklist.md`
> (porte d'entrée : checklist pré-déploiement à 100 %) et des scripts
> existants (`scripts/deploy-registre.sh`, `scripts/provisionner-client.sh`,
> `scripts/smoke-tests.sh`).
>
> **Périmètre** : un VPS unique hébergeant le **registre central**
> (`infra/docker-compose.yml` + `infra/docker-compose.registre.yml`) et les
> **conteneurs clients** (racine `docker-compose.yml` + `docker-compose.prod.yml`).
>
> **Convention** : toute commande s'exécute depuis la racine du dépôt sauf
> mention contraire. Les variables `$DOMAINE_RACINE`, `$REGISTRE_DOMAINE`,
> `$SOUS_DOMAINE`, `$VPS_IP` sont à remplacer.

---

## 0. Vue d'ensemble

| Étape | Action | Script / commande | Durée cible | Prérequis |
|-------|--------|-------------------|-------------|-----------|
| 0 | Pré-requis VPS (Docker, DNS, SSL, secrets) | checklist § 1 | J-7 → J-1 | — |
| 1 | Déploiement registre central | `scripts/deploy-registre.sh` + surcouche registre | 20 min | § 1 validé à 100 % |
| 2 | Provisionnement premier client | `scripts/provisionner-client.sh` | 15 min | Étape 1 verte, DNS client créé |
| 3 | Smoke tests (`--registre` puis `--client`) | `scripts/smoke-tests.sh` | 5 min | Étapes 1–2 vertes |
| 4 | Bascule DNS + monitoring 30 min | DNS + surveillance | 45 min | Étape 3 verte, décision GO |
| — | **Go/No-Go** | checklist § 6 | J-2 (décision) | Checklist phase 5 à 100 % |
| — | Rollback si besoin | § 7 | **< 5 min** (infra) / **< 20 min** (avec DB) | Snapshot fait à l'étape 1 |

**Ordre strict** : ne jamais enchaîner une étape tant que la précédente n'est
pas verte. Un échec = arrêt, analyse, décision COORD1 + Tech Lead (reprise ou
rollback), jamais d'« enchaînement au jugé ».

---

## 1. Pré-requis VPS

### 1.1 Système & Docker

| Élément | Exigence | Vérification |
|---------|----------|--------------|
| OS | Linux x86_64, 2 vCPU / 4 Go RAM min (8 Go recommandés) | `uname -m && free -h` |
| Docker | ≥ 24 avec le plugin Compose v2 | `docker --version && docker compose version` |
| Outils | `curl`, `jq`, `openssl`, `git` | `command -v curl jq openssl git` |
| Espace disque | ≥ 20 Go libres (images + volumes + backups) | `df -h /` |
| Pare-feu | 80/tcp + 443/tcp ouverts (règles Traefik), SSH restreint | `ss -lntp \| grep -E ':80\|:443'` |

### 1.2 DNS

À créer **avant** tout déploiement (sans résolution DNS, Let's Encrypt refuse
de délivrer le certificat — défi HTTP-01, cf. `infra/README.md`) :

| Enregistrement | Type | Cible | Usage |
|----------------|------|-------|-------|
| `$DOMAINE_RACINE` | A | `$VPS_IP` | Racine / redirection |
| `registre.$DOMAINE_RACINE` | A ou CNAME | `$VPS_IP` | Registre central (`REGISTRE_DOMAINE`) |
| `unleash.$DOMAINE_RACINE` | A ou CNAME | `$VPS_IP` | Feature flags (éditeur seul) |
| `*.$DOMAINE_RACINE` | A | `$VPS_IP` | Conteneurs clients (si wildcard), sinon un enregistrement par sous-domaine |

- **TTL bas (60 s)** sur les enregistrements qui seront basculés le jour J,
  afin de limiter la fenêtre de propagation.
- Vérification : `dig +short registre.$DOMAINE_RACINE` → `$VPS_IP`.

### 1.3 SSL / TLS

- Délivrance automatique par Traefik via **Let's Encrypt** (résolveur
  `midaserp`, défi HTTP-01 sur l'entrypoint `web`, redirection 80 → 443).
- Prérequis : `ACME_EMAIL` valide (contact de renouvellement) et ports 80/443
  joignables depuis Internet.
- Vérification après déploiement :
  `curl -sI https://registre.$DOMAINE_RACINE | head -n1` → `HTTP/2 200`
  et `echo | openssl s_client -connect registre.$DOMAINE_RACINE:443 -servername registre.$DOMAINE_RACINE | openssl x509 -noout -dates`.

### 1.4 Secrets

| Secret | Portée | Génération | Rangement |
|--------|--------|------------|-----------|
| `DB_PASSWORD`, `SESSION_SECRET` | registre + chaque client | `openssl rand -hex 32` | `infra/.env.registre` / `.env` client (chmod 600) |
| `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN` | registre (générés par le script si `-`) | automatique via `deploy-registre.sh` | `infra/.env` |
| `BREVO_QUOTA_CLE_INTERNE` | **central uniquement** | `openssl rand -hex 32` | `infra/.env.registre` |
| `API_PUBLIQUE_CLE_PRIVEE` (Ed25519 PEM) | **central uniquement** | `openssl genpkey -algorithm ed25519` + `openssl pkey -pubout` | `infra/.env.registre` |
| `STRIPE_WEBHOOK_SECRET` | **central uniquement** | tableau de bord Stripe | `infra/.env.registre` |
| `API_PUBLIQUE_CLE_PUBLIQUE`, `CLES_API_CLE_INTERNE`, `REGISTRE_SECRET` | central **et** chaque client (mêmes valeurs) | dérivés / partagés | chaque `.env` |
| Clés SAV, Brevo, DeepL, VAPID | selon besoin | fournisseur | chaque `.env` |

Règles : jamais committés (`.env*` ignorés par git), `chmod 600`, rotation
documentée dans le post-mortem si une fuite est détectée (critère **R-7**).

### 1.5 Checklist pré-requis (100 % avant l'étape 1)

- [ ] Docker + Compose v2 opérationnels, `docker info` sans erreur
- [ ] Enregistrements DNS en place et résolus (`dig` OK)
- [ ] `ACME_EMAIL` valide, ports 80/443 ouverts
- [ ] Tous les secrets du § 1.4 générés et rangés (chmod 600)
- [ ] `.env.registre` constitué (cf. § 2.1) et relu à deux mains
- [ ] Backup/monitoring/alertes configurés (checklist phase 5 I-10 à I-15)
- [ ] `docs/phase-5-deployment-checklist.md` **validée à 100 %** + sign-offs
- [ ] Image précédente taguée pour rollback (§ 7.2) si mise à jour
- [ ] Équipe on-call briefée, canal `#go-live-<version>` ouvert (§ 9)
- [ ] Fenêtre de maintenance communiquée aux clients (J-1, § 9)

---

## 2. Étape 1 — Déploiement du registre central

### 2.1 Constituer `infra/.env.registre`

`scripts/deploy-registre.sh` écrit `infra/.env` (ACME + Unleash). L'applicatif
registre a besoin de variables supplémentaires : constituez le fichier
d'environnement de la surcouche à partir de ces valeurs.

```bash
cd infra
cp .env .env.registre            # reprend ACME_EMAIL, UNLEASH_*
# Ajouter (valeurs du § 1.4), au minimum :
#   DB_PASSWORD=...              SESSION_SECRET=...
#   REGISTRE_DOMAINE=registre.$DOMAINE_RACINE
#   BREVO_QUOTA_CLE_INTERNE=...  API_PUBLIQUE_CLE_PRIVEE=...
#   API_PUBLIQUE_CLE_PUBLIQUE=... CLES_API_CLE_INTERNE=...
#   REGISTRE_SECRET=...          STRIPE_WEBHOOK_SECRET=...
#   BREVO_CLE_API_TRANSACTIONNEL=... FEEDBACK_EMAIL_DESTINATAIRE=...
#   ADMIN_EMAIL / ADMIN_MOT_DE_PASSE (bootstrap § 2.5)
chmod 600 .env.registre
```

> Référence complète des variables : `.env.example` (les clés `central-only`
> y sont explicitement signalées). Toute variable optionnelle absente =
> dégradation silencieuse, jamais une erreur au démarrage (D13).

### 2.2 Taguer l'image courante (rollback immédiat)

*Premier déploiement : sans objet. Mise à jour d'une instance existante :*

```bash
docker tag midaserp-registre:latest "midaserp-registre:rollback-$(date +%Y%m%d-%H%M)"
```

### 2.3 Déployer l'infrastructure partagée (Traefik + Unleash)

```bash
scripts/deploy-registre.sh "$DOMAINE_RACINE" "admin@$DOMAINE_RACINE" - - "unleash.$DOMAINE_RACINE"
```

- Arguments `- -` : génération openssl automatique des secrets Unleash
  (affichés une fois : à reporter dans les `.env` clients).
- Le script exporte `ACME_EMAIL`, `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN`,
  `UNLEASH_DOMAINE`, persiste `infra/.env`, lance
  `docker compose -f infra/docker-compose.yml up -d --build` puis attend les
  health checks Traefik (`:80`, `:443`) et Unleash
  (`https://unleash.<racine>/api/admin/health`).
- **Codes de sortie** : `0` = OK · `1` = échec docker ou health check ·
  `2` = usage/prérequis invalide. Un `1` ou `2` = **stop**, ne pas enchaîner.
- Au premier passage, changer immédiatement le mot de passe administrateur
  par défaut d'Unleash (`infra/README.md`).

### 2.4 Déployer l'application registre (surcouche)

```bash
cd infra
docker compose --env-file .env.registre \
  -f docker-compose.yml -f docker-compose.registre.yml up -d --build
```

Services démarrés : `db` (postgres:17, volume `registre_db_data`) →
`migrate` (`npm run db:migrate`) → `redis` + `app` (Next.js standalone,
routé Traefik sur `Host($REGISTRE_DOMAINE)`, entrypoint `websecure`,
certificat résolveur `midaserp`).

Vérifications :

```bash
docker compose --env-file .env.registre -f docker-compose.yml -f docker-compose.registre.yml ps
docker compose --env-file .env.registre -f docker-compose.yml -f docker-compose.registre.yml logs --tail=50 app migrate
```

- [ ] Tous les services `running`/`exited (0)` (migrate = `exited (0)`)
- [ ] Aucune erreur dans les logs de `migrate` (journal `__drizzle_migrations` à jour)
- [ ] `curl -fsS https://$REGISTRE_DOMAINE/api/health` → 200
- [ ] Certificat TLS valide (§ 1.3)

### 2.5 Premier administrateur du registre

```bash
ADMIN_EMAIL="admin@$DOMAINE_RACINE" ADMIN_MOT_DE_PASSE="<≥12 caractères>" \
DATABASE_URL="postgres://midaserp:${DB_PASSWORD}@127.0.0.1:${REGISTRE_DB_PORT:-5432}/midaserp" \
npm run db:creer-admin
```

Le port Postgres du registre n'est lié qu'en boucle locale
(`127.0.0.1`, cf. `infra/docker-compose.registre.yml`) : exécuter depuis le
VPS, ou en local via un tunnel SSH. Rejouer la commande met à jour le mot de
passe. Puis `npm run db:seed` si la grille de paliers n'est pas encore peuplée.

---

## 3. Étape 2 — Provisionnement du premier client

1. **DNS d'abord** : créer `https://$SOUS_DOMAINE.$DOMAINE_RACINE` →
   `$VPS_IP` (TTL 60 s). Sans lui, l'ACME du client échoue.
2. **Secrets** : `DB_PASSWORD` et `SESSION_SECRET` du client :
   `openssl rand -hex 32` (distincts de ceux du registre).
3. **Provisionnement** :

```bash
DB_PASSWORD=... SESSION_SECRET=... \
REGISTRE_URL="https://$REGISTRE_DOMAINE" \
CLIENT_ID="<id ligne table clients>" \
REGISTRE_SECRET=... CLES_API_CLE_INTERNE=... API_PUBLIQUE_CLE_PUBLIQUE=... \
scripts/provisionner-client.sh "$SOUS_DOMAINE" "$DB_PASSWORD" "$SESSION_SECRET" "$DOMAINE_RACINE"
```

- Variables optionnelles : plafonds du palier
  (`PLAFOND_CONTACTS_EMAIL`, `PLAFOND_PAGES_PUBLIQUES`…), Stripe, DeepL,
  Sentry (`SENTRY_DSN`), cf. l'en-tête du script et `.env.example`.
- Le script lance `docker compose -p client-$SOUS_DOMAINE -f docker-compose.yml
  -f docker-compose.prod.yml up -d --build` et rappelle les deux dernières
  étapes manuelles.
4. **Premier administrateur client** : `npm run db:creer-admin` (voir README),
   `ADMIN_EMAIL`, `ADMIN_MOT_DE_PASSE ≥ 12 caractères`.
5. **Vérifications** :
   - [ ] `curl -fsS https://$SOUS_DOMAINE.$DOMAINE_RACINE/api/health` → 200 `{"statut":"ok"}`
   - [ ] Connexion de l'admin testée dans le navigateur (cookie `session` Secure)
   - [ ] `docker compose -p client-$SOUS_DOMAINE ps` : tous services sains
   - [ ] Le client rejoint bien le registre : appel licence non bloquant
         (D13) — un registre joignable renvoie 200/404, jamais un blocage.

---

## 4. Étape 3 — Smoke tests

Prérequis : `curl` + `jq` (sinon exit 3). Timeout 10 s, 3 tentatives avec
backoff. **Codes de sortie** : `0` tous OK · `1` au moins un test en échec ·
`2` usage · `3` prérequis/URL injoignable.

```bash
# 3a. Registre central (traefik, unleash, licence/verifier, RBAC, store public)
scripts/smoke-tests.sh "https://$DOMAINE_RACINE" --registre --junit smoke-registre.xml

# 3b. Conteneur client (health, auth 401, RBAC, API publique, store,
#     webhook Stripe, push VAPID) — --api-key optionnel pour tester l'API
#     avec un jeton réel ; sans clé, on valide le refus 401
scripts/smoke-tests.sh "https://$DOMAINE_RACINE" --client "$SOUS_DOMAINE" \
  --junit smoke-client.xml
```

- Un exit `3` = URL injoignable (DNS/Traefik/app en panne) : **stop**, revenir
  à l'étape correspondante ; ce n'est pas un résultat de test.
- Un exit `1` = ouvrir le rapport JUnit, corriger ou déclencher la décision
  Go/No-Go (§ 6). **Aucun test en échec n'est négociable le jour J.**
- Exigence : les deux commandes en `0` avant l'étape 4.

---

## 5. Étape 4 — Bascule DNS + monitoring 30 min

### 5.1 Bascule

1. Annoncer le début d'ouverture (canal + statuspage, § 9).
2. Si l'instance est neuve : les enregistrements DNS créés au § 1.2/§ 3 pointent
   déjà vers `$VPS_IP` — la « bascule » est la levée éventuelle du mode
   maintenance Traefik et la vérification de propagation.
   Si migration depuis une ancienne instance : repointer `registre.` et le
   sous-domaine client vers `$VPS_IP` (ou changer l'entrée de l'ancien hôte).
3. Vérifier la propagation depuis plusieurs résolveurs :

```bash
dig +short @1.1.1.1 registre.$DOMAINE_RACINE
dig +short @8.8.8.8 registre.$DOMAINE_RACINE
curl -fsS -o /dev/null -w '%{http_code}\n' https://registre.$DOMAINE_RACINE/api/health
```

### 5.2 Monitoring intensif (30 min, minuterie obligatoire)

| Contrôle | Commande / source | Seuil acceptable |
|----------|-------------------|------------------|
| Santé applicative | `curl -fsS .../api/health` (boucle 30 s) | 200 en continu, 0 échec |
| Erreurs 5xx | `docker compose ... logs app \| grep -cE '"(5[0-9]{2})'` + monitoring | **0** (rollback si > 1 % / 5 min) |
| Latence P95 | Prometheus/Grafana (ou `curl -w '%{time_total}'` échantillonné) | **< 200 ms** (rollback si > 500 ms / 5 min) |
| Ressources | `docker stats --no-stream` | CPU < 80 %, RAM < 85 %, disque < 80 % |
| Base | `docker compose ... exec db pg_isready -U midaserp -d midaserp` | `accepting connections` |
| Migrations | `SELECT * FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 5;` | journal complet, 0 erreur |
| Conteneur client | `scripts/smoke-tests.sh ... --client $SOUS_DOMAINE` (à t+10 min, t+30 min) | exit 0 |
| Alertes | Prometheus / statuspage / emails | **silencieuses** |

- Consigner chaque contrôle (heure réelle + valeur) dans la checklist jour J
  (`docs/phase-5-go-live-plan.md` § 6).
- À t+30 min sans anomalie : **go-live validé**, annoncer la fin (§ 9) et
  passer en hypercare J+1.
- La moindre anomalie sur un critère R-1 à R-7 → § 7 (rollback).

---

## 6. Critères Go / No-Go (checklist 100 %)

Décision **J-2** (revue go-live), consignée par écrit (canal + email), signée
COORD1 + Tech Lead. **GO uniquement si tous les critères GO sont satisfaits ;
un seul critère NO-GO suffit à reporter.**

### GO (tous obligatoires)

| # | Critère | Preuve |
|---|---------|--------|
| G-1 | `docs/phase-5-deployment-checklist.md` **100 %** validée | Sign-offs complets |
| G-2 | 3 cycles de migration à blanc réussis sur clone staging | Rapports `scripts/test-migration.ts` |
| G-3 | Tests d'intégration verts sur staging | `scripts/test-integration.ts` |
| G-4 | Tests performance cibles atteintes (P95 < 200 ms) | `scripts/test-performance.ts` |
| G-5 | UAT finale signée (PV de recette) | `docs/phase-4-uat-checklist.md` |
| G-6 | Image Docker buildée, scannée (0 high/critical), taguée `v<version>-release` + tag rollback | Artefacts CI |
| G-7 | Rollback **testé < 5 min** sur staging | Chronométré, documenté |
| G-8 | Secrets injectés, SSL/TLS valide, DNS propagé | Vérifications § 1.2–1.4 |
| G-9 | Équipe on-call briefée, runbooks accessibles | Checklist briefing |
| G-10 | Communication clients envoyée (J-1) | Copie email/notification |
| G-11 | Smoke tests `--registre` **et** `--client` en exit 0 sur staging | Rapports JUnit |

### NO-GO (un seul suffit)

| # | Critère | Action |
|---|---------|--------|
| NG-1 | Item bloquant de la checklist non résolu | Corriger, reprogrammer |
| NG-2 | Échec d'1 des 3 cycles de migration | Analyser, corriger, recommencer |
| NG-3 | Test intégration/performance rouge | Fix + re-validation complète |
| NG-4 | Anomalie bloquante UAT non corrigée | Retour dev, nouveau cycle UAT |
| NG-5 | Image non conforme (vulnérabilité, taille, build) | Rebuild + re-scan |
| NG-6 | Rollback > 5 min ou échec sur staging | Revoir procédure/infra |
| NG-7 | Secret manquant, SSL invalide, DNS non propagé | Infra, reprogrammer |
| NG-8 | Indisponibilité d'un rôle critique non remplaçable | Reprogrammer |
| NG-9 | Incident majeur en cours sur la prod existante | Résoudre d'abord |

---

## 7. Procédure de rollback

### 7.1 Déclenchement (décision < 5 min après détection)

| # | Critère | Seuil |
|---|---------|-------|
| R-1 | Taux d'erreur 5xx | > 1 % sur 5 min |
| R-2 | Latence P95 | > 500 ms sur 5 min |
| R-3 | Health check `/api/health` | 3 échecs consécutifs (30 s) |
| R-4 | Migration échouée ou partielle | `__drizzle_migrations` ≠ journal |
| R-5 | Fonctionnalité critique cassée | connexion, catalogue, commande, API publique |
| R-6 | Perte / corruption de données | toute anomalie DB détectée |
| R-7 | Sécurité | brèche, secret exposé, CVE critique |

Décision : **COORD1 + Tech Lead conjointement, < 5 min**. Exécution chronométrée.

### 7.2 Rollback infrastructure — cible **< 5 min** (sans toucher à la base)

```bash
# T+0 min — décision, annonce canal #go-live
cd infra

# T+1 min — restaurer l'image précédente taguée (§ 2.2)
docker tag midaserp-registre:rollback-<date> midaserp-registre:latest

# T+2 min — redémarrer sur cette image (migrations NON rejouées : la base
# de l'image précédente est compatible, aucune migration n'est réversible
# automatiquement — cf. D-04)
docker compose --env-file .env.registre \
  -f docker-compose.yml -f docker-compose.registre.yml up -d --no-build

# T+3 min — health check
curl -fsS https://$REGISTRE_DOMAINE/api/health

# T+4 min — smoke tests registre puis client
scripts/smoke-tests.sh "https://$DOMAINE_RACINE" --registre
scripts/smoke-tests.sh "https://$DOMAINE_RACINE" --client "$SOUS_DOMAINE"

# T+5 min — décision rollback DB nécessaire ? (critère R-4 ou R-6 uniquement)
```

Conteneur client concerné (même logique, projet dédié) :

```bash
docker compose -p client-$SOUS_DOMAINE down          # ou up -d --no-build sur l'image précédente
```

### 7 rollback DB — cible **< 20 min** (au-delà : rollback DB annulé, incident déclaré)

À n'utiliser que sur décision **COORD1 + DBA** : **les données écrites depuis
le snapshot sont perdues**.

```bash
# T+0 min — arrêt de l'écriture : app en maintenance / arrêt
docker compose --env-file .env.registre -f docker-compose.yml -f docker-compose.registre.yml stop app

# T+1 min — snapshot fait avant le déploiement (§ 2, obligation jour J) :
ls -l /backups/pre-go-live-<timestamp>.dump

# T+2 min — restauration (dump custom format)
gunzip -c /backups/pre-go-live-<timestamp>.dump | \
  docker compose --env-file .env.registre -f docker-compose.yml -f docker-compose.registre.yml \
  exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists --no-owner

# T+10 min — vérification : journal des migrations = état du snapshot
docker compose --env-file .env.registre -f docker-compose.yml -f docker-compose.registre.yml \
  exec -T db psql -U midaserp -d midaserp -c "SELECT count(*) FROM __drizzle_migrations;"

# T+12 min — image précédente (§ 7.2) + redémarrage complet
docker compose --env-file .env.registre -f docker-compose.yml -f docker-compose.registre.yml up -d --no-build

# T+15 min — health checks + smoke tests (registre puis client)
# T+18 min — communication « maintenance prolongée, retour version
#            précédente, données depuis 02:00 restaurées » (§ 9)
```

### 7.3 Après rollback

1. Annonce immédiate : canal `#go-live` + statuspage + email clients (§ 9).
2. **RCA sous 24 h**, post-mortem blameless (§ 10).
3. Correction + nouveau cycle complet (checklist, tests, UAT si régression).
4. Reprogrammation : minimum **J+2** après correction validée sur staging.
5. Communication clients : nouvel créneau, excuse, transparence.

---

## 8. Contacts d'urgence

| Rôle | Nom | Téléphone | Email | Disponibilité go-live |
|------|-----|-----------|-------|----------------------|
| COORD1 (décision finale) | | | | J-1 à J+1 H24 |
| Tech Lead / Architecte | | | | J 01:30–04:30 |
| DevOps / Infra | | | | J 01:30–04:30 |
| DBA | | | | J 01:30–04:30 |
| QA (smoke tests) | | | | J 01:30–04:30 |
| Support L1 | | | | J+1 08:00–20:00 |
| Responsable Sécurité | | | | Sur escalade |
| Direction | | | | Sur escalade |

**Escalade** : L1 (triage 5 min) → Tech Lead + DevOps (technique) →
COORD1 (décision go/rollback) → Direction (crise > 30 min ou incident
sécurité = R-7 immédiatement).

Canal : `#go-live-<version>` (Slack/Teams) + appel vidéo permanent pendant la
fenêtre. Aucune décision critique par message asynchrone non confirmé.

---

## 9. Communication

| Moment | Canal | Destinataires | Contenu | Resp. |
|--------|-------|---------------|---------|-------|
| J-7 | Email + Slack | Clients, support, direction | Planning fenêtre 02:00–04:00 UTC, impact (~2 h), contacts urgence | COORD1 |
| J-1 | Email + Slack | Clients, support | Rappel, confirmation créneau, lien statuspage | COORD1 |
| J 02:00 | `#go-live` + Statuspage | Interne | **DÉBUT** fenêtre, mode maintenance activé | DevOps |
| J 02:30 | `#go-live` | Interne | Migrations OK, app démarrée, smoke tests en cours | Tech Lead |
| J 03:00 | `#go-live` + Statuspage | Interne + clients | **OUVERTURE** trafic, go-live validé (ou rollback déclenché) | COORD1 |
| J 04:00 | Email + Slack + Statuspage | Clients, support, direction | **FIN** go-live, résumé, prochaines étapes, contact support | COORD1 |
| J+1 | `#go-live` | Interne | Bilan hypercare, incidents, métriques | Tech Lead |
| J+3 | Email + réunion | Tous stakeholders | Rex post-go-live, actions, planning vNext | COORD1 |
| Rollback | `#go-live` + Statuspage + email | Tous | Cause, impact, données restaurées, nouveau créneau | COORD1 |

Statuspage publique (ex. `status.midaserp.io`) mise à jour en temps réel à
chaque changement d'état.

---

## 10. Post-mortem & clôture

| Échéance | Livrable | Responsable |
|----------|----------|-------------|
| **< 24 h** après incident/rollback | RCA blameless : chronologie, cause racine, impact (durée, données, clients), ce qui a marché (détection, communication) | Tech Lead |
| J+1 | Hypercare : surveillance accrue, incidents prioritaires, rétroaction utilisateurs | Équipe + Support |
| J+3 | Réunion Rex : métriques (MTTD/MTTR, 5xx, P95), actions d'amélioration avec owner + échéance, anomalies non bloquantes arbitrées | COORD1 + tous |
| J+7 | Clôture : runbooks mis à jour (dont ce fichier), documentation à jour, prochaine release planifiée | COORD1 |

Modèle de sections du post-mortem : **Résumé · Chronologie · Cause racine ·
Impact · Ce qui a marché · Ce qui a échoué · Actions (owner, échéance) ·
Leçons apprises**. Aucun nom individuel dans les causes : on corrige des
systèmes, pas des personnes.

---

## 11. Références

- `docs/phase-5-go-live-plan.md` — planning J-7 → J+7, rôles, checklist jour J
- `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement (porte d'entrée)
- `docs/phase-4-uat-checklist.md`, `docs/phase-4-migration-tests.md` — UAT, 3 cycles à blanc
- `scripts/deploy-registre.sh` — déploiement infra partagée (Traefik + Unleash)
- `scripts/provisionner-client.sh` — provisionnement conteneur client
- `scripts/smoke-tests.sh` — smoke tests registre / client
- `infra/docker-compose.yml` + `infra/docker-compose.registre.yml` — surcouche registre
- `docker-compose.yml` + `docker-compose.prod.yml` — conteneur client
- `README.md` (D12–D25, quotas), `AGENTS.md` (conventions), `.env.example` (variables)
