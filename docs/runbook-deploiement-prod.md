# Runbook — Déploiement production (registre central + premier client)

## Objectif

Déployer en production, sur un VPS unique, la pile du **registre central**
(Traefik + Unleash + application MidasERP + base dédiée) puis le
**premier conteneur client**, avec smoke tests, bascule DNS, critères
Go/No-Go, rollback et communication.

> **Entrée de procédure** : `docs/phase-5-deployment-checklist.md` validée
> à **100 %** (sign-offs complets) et `docs/phase-5-go-live-plan.md`
> (planning J-7 → J+7, rôles) en cours d'exécution. Ce runbook est la
> version *opérationnelle* : les commandes exactes, dans l'ordre.

**Cible** : VPS Linux, dépôt cloné sur le serveur, exécution depuis la
racine du dépôt. Fenêtre de maintenance standard : **02:00–04:00 UTC**
(durée max 2 h, au-delà → rollback).

| Étape | Action | Livrable / critère de sortie |
|-------|--------|------------------------------|
| 1 | Déploiement registre central | `https://<registre>` en 200, health OK |
| 2 | Provisionnement 1er client | `https://<sous-domaine>.<domaine>` en 200 |
| 3 | Smoke tests (`--registre` puis `--client`) | Exit 0 des deux suites |
| 4 | Bascule DNS + monitoring 30 min | 0 erreur 5xx, P95 < 200 ms |

---

## 1. Pré-requis VPS

### 1.1 Hôte et outils

- Docker Engine + plugin **Compose v2.18 au minimum** (interpolation
  imbriquée `${A:-${B}}` utilisée par les labels Traefik de
  `infra/docker-compose.registre.yml`).
- Outils hôtes : `curl`, `jq` (exigé par `scripts/smoke-tests.sh`),
  `openssl`, `git`, **Node 22 + npm** (pour `npm run db:seed` et
  `npm run db:creer-admin`), `npm ci` une fois sur le dépôt cloné.
- Ressources minimales : 2 vCPU / 4 Go RAM / 40 Go disque (base +
  images + volumes `registre_db_data`, `registre_redis_data`).
- Pare-feu : **80/tcp et 443/tcp ouverts** (défi HTTP-01 Let's Encrypt +
  trafic), 22/tcp restreint. Aucun autre port public (Postgres n'est
  publié qu'en loopback `127.0.0.1:5432`).

### 1.2 DNS (avant toute chose)

Enregistrements vers l'IP publique du VPS, **TTL bas (300 s) avant la
bascule** :

| Enregistrement | Type | Rôle |
|----------------|------|------|
| `<domaine-racine>` | A/AAAA | racine (vitrine, smoke tests) |
| `registre.<domaine-racine>` | A/AAAA | **registre central** (règle Traefik `Host()`) |
| `unleash.<domaine-racine>` ou `flags.<domaine-racine>` | A/AAAA | admin Unleash (éditeur seul) |
| `*.<domaine-racine>` | A/AAAA | sous-domaines clients (`provisionner-client.sh`) |

Sans résolution DNS correcte **avant** le déploiement, Let's Encrypt
refuse de délivrer le certificat (défi HTTP-01) : Traefik démarre mais le
TLS échoue.

### 1.3 SSL/TLS

- Géré par Traefik, certificatresolver `midaserp` (ACME HTTP-01 sur
  l'entrypoint `web`, redirection 80 → 443, renouvellement automatique,
  stocké dans le volume `traefic_certs` / `traefik_certs`).
- Aucun certificat à fournir à la main. Vérification après déploiement :
  `curl -fsSI https://<domaine-racine>/` → `HTTP/2 200` (ou 301/302) et
  `openssl s_client -connect <registre>:443 -servername <registre>`
  → `Verify return code: 0 (ok)`.

### 1.4 Secrets

| Secret | Portée | Génération |
|--------|--------|------------|
| `DB_PASSWORD` | registre (base) | `openssl rand -hex 24` |
| `SESSION_SECRET` | registre | `openssl rand -hex 32` |
| `BREVO_QUOTA_CLE_INTERNE` | **central-only** | `openssl rand -hex 32` |
| `CLES_API_CLE_INTERNE` | registre **et** chaque client (à réutiliser à la provision) | `openssl rand -hex 32` |
| `API_PUBLIQUE_CLE_PRIVEE` | **central-only** (jamais sur un client) | paire Ed25519, cf. §2.2 |
| `API_PUBLIQUE_CLE_PUBLIQUE` | registre **et** chaque client (même valeur) | dérivée de la paire ci-dessus |
| `REGISTRE_SECRET` | registre + clients | `openssl rand -hex 32` |
| `STRIPE_WEBHOOK_SECRET` | **central-only** | secret du dashboard Stripe |
| `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN` | pile de base | générés par `deploy-registre.sh` si `-` |

Règles : aucun secret dans le code, dans les images Docker ni dans git
(`.env*` est ignoré, seuls `.env.example` sont versionnés) ; fichiers
`.env*` en `chmod 600` ; `NEXT_PUBLIC_*` jamais pour un secret.

### 1.5 Checklist d'entrée (Go/No-Go d'ouverture de fenêtre)

Avant de lancer l'étape 1 : `docs/phase-5-deployment-checklist.md` à
**100 %**, 3 cycles de migration à blanc verts
(`docs/phase-4-migration-tests.md`), UAT signée
(`docs/phase-4-uat-checklist.md`), image `v<version>-release` scannée
(CI : lint, test, build, `npm audit --audit-level=high`). Voir §6.

---

## 2. Étape 1 — Déploiement du registre central

Deux sous-étapes : la **pile de base** (Traefik + Unleash, une fois par
VPS) puis l'**application du registre** (surcouche
`infra/docker-compose.registre.yml`).

### 2.1 Pile de base — `scripts/deploy-registre.sh`

```bash
scripts/deploy-registre.sh <domaine-racine> <email-acme> - - unleash.<domaine-racine>
# ex. : scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
```

- `-` pour les deux secrets Unleash → génération openssl automatique
  **affichée une fois** : reporter `UNLEASH_API_TOKEN` dans le `.env` de
  chaque futur conteneur client.
- Le script persiste `ACME_EMAIL`, `UNLEASH_DB_PASSWORD`,
  `UNLEASH_API_TOKEN`, `UNLEASH_DOMAINE` dans `infra/.env` (chmod 600)
  pour les relances manuelles de compose, puis lance
  `docker compose -f infra/docker-compose.yml up -d --build` et attend
  la santé de Traefik (:80/:443) et d'Unleash
  (`/api/admin/health`). **Exit 0 obligatoire.**
- Ouvrir ensuite `https://unleash.<domaine-racine>` et changer
  immédiatement le mot de passe administrateur par défaut d'Unleash.

### 2.2 Environnement applicatif — `infra/.env.registre`

Complément de `infra/.env` (écrit par le script), portant les variables
de l'application registre. Généré une fois, `chmod 600` :

```bash
umask 077
DOMAINE_RACINE=<domaine-racine>
cat > infra/.env.registre <<FIN
DOMAINE_RACINE=$DOMAINE_RACINE
# REGISTRE_DOMAINE=registre.$DOMAINE_RACINE   # optionnel : défaut = registre.${DOMAINE_RACINE}
DB_PASSWORD=$(openssl rand -hex 24)
SESSION_SECRET=$(openssl rand -hex 32)
BREVO_QUOTA_CLE_INTERNE=$(openssl rand -hex 32)
CLES_API_CLE_INTERNE=$(openssl rand -hex 32)
REGISTRE_SECRET=$(openssl rand -hex 32)
STRIPE_WEBHOOK_SECRET=<secret-stripe-dashboard>
# À compléter selon les intégrations actives (optionnelles, sinon
# dégradation silencieuse) : BREVO_CLE_API_TRANSACTIONNEL,
# FEEDBACK_EMAIL_DESTINATAIRE, DEEPL_API_KEY, VAPID_*, SAUVEGARDE_*…
FIN

# Paire Ed25519 de l'API publique (clé privée : registre seul ;
# clé publique : reportée à chaque provision de client).
openssl genpkey -algorithm ed25519 -out /tmp/api-publique.pem
printf "API_PUBLIQUE_CLE_PRIVEE='%s'\n" "$(cat /tmp/api-publique.pem)" >> infra/.env.registre
printf "API_PUBLIQUE_CLE_PUBLIQUE='%s'\n" \
  "$(openssl pkey -in /tmp/api-publique.pem -pubout)" >> infra/.env.registre
chmod 600 infra/.env.registre
```

> Les PEM multi-lignes entre apostrophes sont supportés par Compose
> (env_file et interpolation). Vérifier avec
> `docker compose --env-file infra/.env.registre -f infra/docker-compose.registre.yml config` : sortie complète, aucun `${...}` non résolu.

### 2.3 Application registre — `infra/docker-compose.registre.yml`

```bash
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml up -d --build
```

Ordre garanti par les dépendances : `db` (healthy) → `migrate`
(`npm run db:migrate`, `service_completed_successfully`) → `app`
(healthcheck `/api/health`) ; `redis` démarré avant `app`. Le réseau
externe `midaserp_web` doit déjà exister (créé par l'étape 2.1).

Vérifications :

```bash
docker compose --env-file infra/.env.registre -f infra/docker-compose.registre.yml ps
docker compose --env-file infra/.env.registre -f infra/docker-compose.registre.yml logs --tail 50 app
curl -fsS https://registre.<domaine-racine>/api/health
```

Attendu : `migrate` exit 0, `app` `healthy`, `/api/health` → 200.

### 2.4 Données initiales + premier administrateur

```bash
export DATABASE_URL="postgres://midaserp:$(grep '^DB_PASSWORD=' infra/.env.registre | cut -d= -f2-)@127.0.0.1:5432/midaserp"
npm run db:seed        # grille paliers_tarifs + compte Brevo Essentiel
ADMIN_EMAIL=<email> ADMIN_MOT_DE_PASSE=<≥12 caractères> npm run db:creer-admin
```

(Le port loopback `127.0.0.1:5432` de la surcouche sert exactement à
cet usage hôte — jamais exposé publiquement. Rejouer `db:creer-admin`
met à jour le mot de passe.)

---

## 3. Étape 2 — Provisionnement du premier client

1. **DNS d'abord** : créer `*.<domaine-racine>` (ou l'enregistrement
   exact du sous-domaine) vers l'IP du VPS — sinon l'ACME échoue.
2. Créer la ligne du client dans la table `clients` du registre
   (obtenir `CLIENT_ID`) et noter `CLES_API_CLE_INTERNE` +
   `API_PUBLIQUE_CLE_PUBLIQUE` (§2.2) pour le transmettre au client.
3. Lancer le provisionnement (quota du palier en variables d'env
   optionnelles) :

```bash
REGISTRE_URL=https://registre.<domaine-racine> \
CLIENT_ID=<id-table-clients> \
CLES_API_CLE_INTERNE=<valeur-partagée> \
API_PUBLIQUE_CLE_PUBLIQUE=<cle-publique-ed25519> \
REGISTRE_SECRET=<secret-partagé> \
PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
  scripts/provisionner-client.sh <sous-domaine> "$(openssl rand -hex 24)" "$(openssl rand -hex 32)" <domaine-racine>
```

Le script construit `docker compose -p client-<sous-domaine> -f
docker-compose.yml -f docker-compose.prod.yml up -d --build` (conteneur +
Postgres dédiés, labels Traefik sur `<sous-domaine>.<domaine-racine>`).
Affiche en fin : URL du client + rappel DNS + création du premier
administrateur (`npm run db:creer-admin`, voir README).

---

## 4. Étape 3 — Smoke tests

Prérequis : `curl` + `jq` sur le poste d'exécution. Timeout 10 s,
3 tentatives avec backoff. Codes : **0** = tout vert, 1 = échec de test,
2 = usage, 3 = prérequis/URL injoignable.

```bash
# 1) Registre central
scripts/smoke-tests.sh https://registre.<domaine-racine> --registre \
  --junit /tmp/smoke-registre.xml

# 2) Conteneur client (préfixe le sous-domaine si absent de l'URL)
scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine> \
  --api-key "<jeton-api-publique-de-test>" --junit /tmp/smoke-client.xml
```

- Suite `--registre` : Traefik (racine), Unleash (`/health` ou
  `/api/admin/health`), `/api/licence/verifier` (400 sans clientId),
  `/api/modules` (401 sans session = RBAC en place), store public 200.
- Suite `--client` : `/api/health` 200 + corps `{"statut":"ok"}`,
  login bidon 401, RBAC 401, API publique (200 avec clé / 401 sans),
  store 200, webhook Stripe 400, push VAPID.
- **Les deux suites doivent ressortir exit 0** avant l'étape 4. En cas
  d'échec : corriger puis relancer la suite complète (pas de passage en
  semi-vert).

---

## 5. Étape 4 — Bascule DNS + monitoring 30 min

### Bascule

- Si le DNS du registre/cible pointait déjà vers le VPS (pré-requis
  ACME), la « bascule » = **ouverture du trafic** : retirer le mode
  maintenance (Traefik / page statique), le routage `Host()` étant actif.
- Sinon, mettre à jour l'enregistrement vers l'IP du VPS (TTL 300 s) et
  vérifier la propagation : `dig +short registre.<domaine-racine>` puis
  `curl -fsSI https://registre.<domaine-racine>/api/health`.

### Monitoring intensif — 30 minutes

Critères (relevés à T+5, T+15, T+30) :

| Indicateur | Seuil d'acceptation | Relevé |
|------------|---------------------|--------|
| Erreurs 5xx | **0** (alerte si > 1 % sur 5 min) | |
| Latence P95 | **< 200 ms** | |
| `/api/health` registre + client | 200 permanent | |
| CPU / RAM VPS | < 80 % / < 85 % | |
| Logs `app` | aucune erreur non traitée | |
| Alertes monitoring | silencieuses | |

Commandes utiles pendant la fenêtre :

```bash
# Santé répétée
while true; do date +%H:%M:%S; curl -fsS -o /dev/null -w '%{http_code}\n' \
  https://registre.<domaine-racine>/api/health || echo KO; sleep 30; done

# Ressources et erreurs récentes
docker stats --no-stream
docker compose --env-file infra/.env.registre -f infra/docker-compose.registre.yml logs --since 5m app | grep -ciE 'error|5[0-9]{2}'
```

Tout dépassement → critère de rollback §7.1. Fin de fenêtre : communication
de fin (§9), puis hypercare J+1 (`docs/phase-5-go-live-plan.md` §1).

---

## 6. Critères Go / No-Go (checklist 100 %)

**Règle** : tous les critères GO à « Oui » (100 %, sign-offs) **et**
aucun critère NO-GO. Un seul « Non » → **NO-GO**, report de fenêtre.

| # | Critère GO | Preuve | ✓ |
|---|-----------|--------|---|
| G-1 | Checklist pré-déploiement 100 % (`docs/phase-5-deployment-checklist.md`) | Sign-offs | ☐ |
| G-2 | 3 cycles migration à blanc réussis | `scripts/test-migration.ts` | ☐ |
| G-3 | Tests d'intégration verts sur staging | `scripts/test-integration.ts` | ☐ |
| G-4 | Tests performance cibles atteintes (P95 < 200 ms) | `scripts/test-performance.ts` | ☐ |
| G-5 | UAT finale signée | `docs/phase-4-uat-checklist.md` | ☐ |
| G-6 | Image `v<version>-release` buildée, scannée, pushée (< 500 Mo) | CI (lint, test, build, audit) | ☐ |
| G-7 | Rollback testé < 5 min sur staging | Chronométré, §7 | ☐ |
| G-8 | Secrets injectés, SSL valide, DNS propagé | §1.2–1.4 | ☐ |
| G-9 | Équipe on-call briefée, runbooks accessibles | Checklist briefing | ☐ |
| G-10 | Communication clients envoyée (J-1) | Copie email/Slack | ☐ |

**NO-GO** (un seul suffit) : item de checklist en « Non » (NG-1),
échec d'un des 3 cycles de migration (NG-2), test intégration/performance
rouge (NG-3), anomalie bloquante UAT (NG-4), image non conforme (NG-5),
rollback > 5 min ou échoué (NG-6), secrets manquants / SSL invalide /
DNS non propagé (NG-7), rôle critique indisponible (NG-8), incident
majeur en cours (NG-9). Décision consignée par COORD1 + Tech Lead dans
le canal go-live + email.

---

## 7. Rollback

### 7.1 Déclenchement (décision COORD1 + Tech Lead, < 5 min après détection)

| # | Critère | Seuil |
|---|---------|-------|
| R-1 | Taux 5xx | > 1 % sur 5 min |
| R-2 | Latence P95 | > 500 ms sur 5 min |
| R-3 | `/api/health` | 3 échecs consécutifs (30 s) |
| R-4 | Migration échouée ou partielle | `__drizzle_migrations` ≠ journal |
| R-5 | Fonctionnalité critique cassée | connexion, catalogue, commande, API publique |
| R-6 | Perte / corruption de données | toute anomalie DB |
| R-7 | Sécurité | brèche, secret exposé, CVE critique exploitée |

### 7.2 Rollback infrastructure — cible **< 5 min** (sans toucher à la DB)

Préparation J-1 (une fois) : `docker tag midaserp-registre:latest midaserp-registre:v<prec>-rollback`.

```bash
# 1. Remettre l'image précédente (taguée J-1, présente localement :
#    Compose n rebuild pas une image existante)
REGISTRE_TAG=v<prec>-rollback docker compose \
  --env-file infra/.env.registre -f infra/docker-compose.registre.yml up -d app

# 2. Santé
curl -fsS https://registre.<domaine-racine>/api/health

# 3. Smoke tests critiques
scripts/smoke-tests.sh https://registre.<domaine-racine> --registre
scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine>

# 4. Communication : canal go-live + statuspage + email clients (§9)
```

Arrêt complet si besoin : `docker compose --env-file infra/.env.registre
-f infra/docker-compose.registre.yml down` (les volumes `registre_db_data`
et `registre_redis_data` sont préservés).

### 7.3 Rollback **avec DB** — cible **< 20 min**

Seulement pour R-4/R-6, **décision conjointe COORD1 + DBA** : les
données écrites depuis le snapshot sont perdues.

```bash
# Snapshot pris au début de la fenêtre (étape « snapshot DB » du plan) :
docker compose --env-file infra/.env.registre -f infra/docker-compose.registre.yml \
  exec -T db pg_dump -U midaserp -Fc midaserp \
  > /var/backups/registre-pre-go-live-<timestamp>.dump

# Restauration (après rollback d'image §7.2) :
docker compose --env-file infra/.env.registre -f infra/docker-compose.registre.yml \
  exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists \
  < /var/backups/registre-pre-go-live-<timestamp>.dump

# Vérification intégrité + journal des migrations
docker compose --env-file infra/.env.registre -f infra/docker-compose.registre.yml \
  exec db psql -U midaserp -d midaserp -c 'select count(*) from __drizzle_migrations;'
```

Budget temps (cf. `docs/phase-5-go-live-plan.md` §5.3) : détection →
décision 5 min ; exécution infra 3 min ; rollback DB 10 min ;
**total < 10 min sans DB, < 20 min avec DB**. Communication clients en
cas de restauration : « Maintenance prolongée, retour version
précédente, données depuis 02:00 restaurées. »

### 7.4 Post-rollback

1. RCA (cause racine) dans les **24 h**, blameless.
2. Correction + nouveau cycle complet (checklist, tests, UAT si
   régression métier) sur staging.
3. Reprogrammation du go-live : **au minimum J+2** après correction
   déployée sur staging.
4. Communication clients : nouvel créneau, excuse, transparence.

---

## 8. Contacts d'urgence

Canal : `#go-live-<version>` (Slack/Teams) + appel vidéo permanent
pendant la fenêtre. À remplir avant J-1 (référence :
`docs/phase-5-go-live-plan.md` §7) :

| Rôle | Nom | Téléphone | Email | Disponibilité |
|------|-----|-----------|-------|---------------|
| COORD1 (décision Go/No-Go, escalade) | | | | J-1 à J+1 H24 |
| Tech Lead | | | | J 01:30–04:30 |
| DevOps / Infra | | | | J 01:30–04:30 |
| DBA | | | | J 01:30–04:30 |
| QA (smoke tests) | | | | J 01:30–04:30 |
| Support L1 (triage incidents) | | | | J+1 08:00–20:00 |
| Direction | | | | Sur escalade |

---

## 9. Communication (pendant et après)

Détail complet : `docs/phase-5-go-live-plan.md` §4. Résumé :

| Moment | Canal | Contenu | Resp. |
|--------|-------|---------|-------|
| J-7 | Email + Slack | Planning maintenance 02:00–04:00, impact (~2 h), contacts | COORD1 |
| J-1 | Email + Slack | Rappel, confirmation fenêtre, lien statuspage | COORD1 |
| J 02:00 | Slack + Statuspage | **DÉBUT**, mode maintenance activé | DevOps |
| J 02:30 | Slack | Migrations OK, app démarrée, smoke tests en cours | Tech Lead |
| J 03:00 | Slack + Statuspage | **OUVERTURE** trafic / go-live validé (ou rollback) | COORD1 |
| J 04:00 | Email + Slack + Statuspage | **FIN**, résumé, prochaines étapes, support | COORD1 |
| J+3 | Email + réunion | Rex post-go-live, actions, planning vNext | COORD1 |

Statuspage publique (ex. `status.midaserp.io`) mise à jour en temps réel.

---

## 10. Post-mortem

- **< 24 h** après incident ou fin de fenêtre : analyse de cause racine
  (RCA), **blameless**, écrite dans le canal go-live.
- **J+3** : revue post-go-live (rex) — métriques (disponibilité, latence,
  incidents), décisions, plan d'améliorations
  (`docs/phase-5-go-live-plan.md` §1).
- **J+7** : clôture officielle — documentation et runbooks mis à jour,
  anomalies non bloquantes clôturées, prochaine release planifiée.
- Toute action corrective est revalidée (lint → tests → build, puis
  smoke tests sur staging) avant la prochaine mise en production.

---

## 11. Références

- `docs/phase-5-go-live-plan.md` — planning J-7→J+7, rôles, Go/No-Go,
  communication, rollback (référence produit de ce runbook)
- `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement
  (porte d'entrée à 100 %)
- `docs/phase-5-formation-go-live.md` — formation des utilisateurs clés
- `docs/phase-4-migration-tests.md` — 3 cycles de migration à blanc
- `infra/docker-compose.yml` + `infra/README.md` — pile de base VPS
  (Traefik, Unleash, réseau `midaserp_web`)
- `infra/docker-compose.registre.yml` — surcouche application registre
  (app, db, redis, migrate)
- `scripts/deploy-registre.sh`, `scripts/provisionner-client.sh`,
  `scripts/smoke-tests.sh`, `scripts/sauvegarde-chiffree.sh`
- `docker-compose.yml` / `docker-compose.prod.yml` — conteneurs clients
- `README.md` (D12–D25, quotas par palier) et `AGENTS.md`
  (conventions, commandes)
