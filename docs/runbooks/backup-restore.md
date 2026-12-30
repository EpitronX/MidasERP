# Runbook — Backup chiffré & restauration

> **Phase 7** — Sauvegardes nightly chiffrées **age** + stockage **S3**,
> test de restauration mensuel, RPO/RTO.
>
> **Public** : DevOps / DBA / COORD1. Script de référence :
> `scripts/sauvegarde-chiffree.sh` (service `sauvegarde`, chaque nuit à 02:00,
> cf. README « Sauvegardes » et `.env.example`).
> Code, commentaires et UI en français (cf. `AGENTS.md`).

## 0. En bref

| Point | Valeur |
|---|---|
| Quoi | `pg_dump --format=custom` (base) + `tar` (`public/uploads`, `stockage`, `wasm-modules`) |
| Chiffrement | **age**, clé publique côté serveur (la clé privée **ne transite jamais** dans le conteneur) |
| Où | `s3://<bucket>/<prefixe>/<nom>-<horodatage>.tar.age` (prefixe = `CLIENT_ID` ou `midaserp`) |
| Quand | Nuit 02:00 (service `sauvegarde`) |
| Rétention | Règle de cycle de vie **côté bucket** : 30 jours puis classe d'archivage (jamais de purge scriptée, cf. `AGENTS.md`) |
| RPO cible | **24 h** (perte max = écritures depuis la dernière sauvegarde réussie) |
| RTO cible | **< 60 min** (restauration base + fichiers d'une archive) ; < 20 min en urgence avec snapshot chaud §4 |
| Test restore | **mensuel obligatoire** (§5), consigné dans le tableau §6 |

## 1. Configuration (une seule fois)

```bash
# 1) Clé age : la clé privée part en coffre (jamais dans le conteneur ni dans git)
age-keygen -o cle-privee.txt
#   → ligne "# public key: age1..." à mettre dans SAUVEGARDE_AGE_CLE_PUBLIQUE

# 2) Bucket S3 + identifiants (hébergeur : OVH / Scaleway / Backblaze / AWS)
# 3) Variables dans infra/.env.registre (ou .env du client), chmod 600
```

| Variable | Portée | Rôle |
|---|---|---|
| `SAUVEGARDE_AGE_CLE_PUBLIQUE` | chaque instance | chiffrement age (obligatoire) |
| `SAUVEGARDE_S3_ENDPOINT` / `SAUVEGARDE_S3_BUCKET` / `SAUVEGARDE_S3_REGION` | chaque instance | destination (obligatoire) |
| `SAUVEGARDE_S3_ACCESS_KEY_ID` / `SAUVEGARDE_S3_SECRET_ACCESS_KEY` | chaque instance | credentials S3 |
| `CLIENT_ID` | conteneur client | préfixe de stockage distinct par client |

> **Dégradation silencieuse assumée** : si une des trois variables
> principales manque, le script sort immédiatement en `exit 0` sans rien
> faire. **Un backup « configuré mais silencieusement inactif est le premier
> risque** : vérifier §2 chaque matin.

## 2. Vérification quotidienne (2 min)

```bash
# 1) Le service tourne et a réussi hier
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  logs --since 26h sauvegarde | tail -40
#   attendu : « Sauvegarde midaserp-AAAAmmdd-HHMMSS.age terminée » (0 erreur)

# 2) L'objet est bien dans le bucket (aws cli)
aws s3 ls s3://$SAUVEGARDE_S3_BUCKET/midaserp/ --endpoint-url $SAUVEGARDE_S3_ENDPOINT | tail -5

# 3) Âge de la dernière sauvegarde < 26 h
```

- [ ] Échec → **P2** (`docs/alerting-runbook.md`) : corriger puis **relancer
      manuellement** `docker compose … run --rm sauvegarde`.
- [ ] 2 échecs consécutifs → **P1**, notification COORD1.

## 3. Ce qui n'est PAS sauvegardé

| Élément | Pourquoi | Filet |
|---|---|---|
| Clé privée age | ne doit jamais quitter le coffre | Perte = archives irrécupérables → **dupliquer la clé en 2 lieux** |
| `.env` / secrets | jamais en clair dans les dumps | Recréables : `docs/runbooks/secret-rotation.md` + `docs/runbook-deploiement-prod.md` §1.4 |
| Volumes Redis / cache | volatile par nature | Recréés au démarrage |
| Images Docker | re-buildables | `docker system df` ne doit jamais être le point de panne |
| Base du registre central | **à configurer séparément** si le script n'est lancé que côté client | Vérifier §2 sur les **deux** déploiements |

## 4. Restauration (RTO)

### 4.1 Restaurer une archive complète (base + fichiers)

```bash
# 0) Récupérer + déchiffrer (clé privée du coffre — jamais copiée dans un log)
aws s3 cp s3://<bucket>/<prefixe>/<nom>.age /tmp/ --endpoint-url <endpoint>
age -d -i cle-privee.txt -o /tmp/archive.tar /tmp/<nom>.age
tar -tf /tmp/archive.tar                 # vérifier : base.dump + fichiers.tar.gz

# 1) ARRÊTER l'app (ne jamais restaurer sous le trafic)
docker compose … stop app migrate

# 2) Restaurer la base
tar -xf /tmp/archive.tar -C /tmp base.dump
docker compose … exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists < /tmp/base.dump

# 3) Restaurer les fichiers (volumes cibles vides ou sauvegardés d'abord)
tar -xf /tmp/archive.tar -C /tmp fichiers.tar.gz
docker compose … exec -T app tar -xzf /tmp/fichiers.tar.gz -C /app   # ou montage du volume

# 4) Redémarrer + vérifier le journal de migrations (__drizzle_migrations)
docker compose … up -d
./scripts/smoke-tests.sh https://registre.<racine> --registre
```

### 4.2 Restauration ciblée (base seule, urgence < 20 min)

Voir `docs/runbooks/rollback.md` §2 (snapshot chaud + `pg_restore`).

### 4.3 Point d'attention Drizzle

- Une migration **appliquée ne se modifie jamais** : après restauration,
  `__drizzle_migrations` doit correspondre **exactement** au journal de la
  version déployée ; sinon l'app échoue au démarrage (`migrate` exit ≠ 0).
- En cas d'écart : re-déployer le tag correspondant au dump, ou générer une
  migration **additive** (`npm run db:generate`) — jamais éditer l'existant.

## 5. Test de restauration mensuel (obligatoire)

> Un backup non restauré n'est pas un backup.

1. [ ] Choisir la sauvegarde la plus ancienne **et** la plus récente du mois.
2. [ ] Déchiffrer sur un hôte hors production (jamais dans la DB de prod).
3. [ ] `pg_restore --list` : le dump est lisible, tables présentes.
4. [ ] Restauration sur une **instance éphémère** :

```bash
docker run -d --name test-restore -e POSTGRES_PASSWORD=test postgres:17-alpine
pg_restore -h localhost -p 5433 -U midaserp -d midaserp --clean --if-exists < base.dump
psql -h localhost -p 5433 -U midaserp -d midaserp -c \
  "select count(*) from __drizzle_migrations; select count(*) from clients;"
docker rm -f test-restore
```

5. [ ] Vérifications : comptes de lignes plausibles, `__drizzle_migrations`
      cohérent, 0 erreur `pg_restore` (warnings FK tolérés).
6. [ ] Consigner dans §6 ; échec → **P1**, backup déclaré non fiable jusqu'à
      preuve du contraire (§ `docs/alerting-runbook.md`).

## 6. Journal des tests de restauration

| Mois | Sauvegarde testée (horodatage) | Base OK | Fichiers OK | Restaurateur | Écart / action |
|---|---|---|---|---|---|
| AAAA-MM | | ☐ | ☐ | | |
| AAAA-MM | | ☐ | ☐ | | |
| AAAA-MM | | ☐ | ☐ | | |

## 7. RPO / RTO — suivi et incidents

| Indicateur | Cible | Mesure | Dépassement |
|---|---|---|---|
| **RPO** (perte de données) | ≤ 24 h | horodatage dernière archive S3 − heure incident | Au-delà : quantifier les écritures perdues, réconciliation manuelle (paiements, billets) + post-mortem |
| **RTO** (délai de reprise) | < 60 min | heure incident → health check vert après restauration | Au-delà : post-mortem, réduction par snapshots horodaires si justifié |

**Incident « backup en échec »** : P2 immédiat, P1 si > 48 h sans backup
valide. En cas de sinistre : déchiffrement avec la clé du coffre + support
hébergeur S3, puis `docs/postmortem-template.md` < 48 h.

## 8. Références

- `scripts/sauvegarde-chiffree.sh` — script nightly (age + S3)
- `docker-compose.yml` (service `sauvegarde`) — planification 02:00
- `.env.example` § Sauvegarde chiffrée — variables et génération `age-keygen`
- `docs/runbooks/rollback.md` §2 — restauration d'urgence < 20 min
- `docs/runbooks/secret-rotation.md` — recréation des secrets non sauvegardés
- `docs/alerting-runbook.md` — sévérité des pannes de backup
