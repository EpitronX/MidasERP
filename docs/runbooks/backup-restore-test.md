# Runbook — Drill de restauration backup (mensuel obligatoire)

> **Doctrine** : « Un backup jamais restauré ne compte pas. »
> Ce drill valide que les archives `pg_dump --format=custom` produites par `scripts/sauvegarde-chiffree.sh` sont **lisibles, complètes et restaurables** en < 20 min sur une instance éphémère.
> Référence : `docs/runbooks/backup-restore.md` §5 (test mensuel) et §4.2 (urgence < 20 min).

---

## 0. Objectif & cibles

| Cible | Valeur | Commentaire |
|---|---|---|
| **Format dump** | `custom` (`-Fc`) | Compatible `pg_restore` parallèle (`-j`) |
| **Durée totale visée** | **< 20 min** | Chronométrage bout-en-bout (dump → vérifs) |
| **Environnement** | Container Postgres jetable (`--rm`) | Jamais sur la DB de prod |
| **Tables critiques vérifiées** | `__drizzle_migrations`, `clients`, `utilisateurs`, `evenements`, `billets`, `paiements`, `paliers_tarifs`, `cles_api` | Schéma registre + métier |
| **Critères de réussite** | 0 erreur `pg_restore`, counts plausibles, FK/index OK, `__drizzle_migrations` cohérent | Warnings FK tolérés (ordre de restore) |

---

## 1. Prérequis

| Outil | Version minimale | Installation |
|---|---|---|
| **Docker** | 24.x | `docker --version` |
| **pg_dump / pg_restore** | 16 (client) | Soit hôte : `postgresql-client-16`, soit via container `postgres:16` |
| **Accès lecture DB prod** | `DATABASE_URL` ou `PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE` | Variables d'env ou `.env` (jamais commit) |
| **Espace disque** | ≥ 3× taille dump estimée | `/tmp` ou dossier de travail dédié |

> **Windows** : Utiliser `docker run --rm postgres:16 pg_dump …` pour éviter d'installer les tools natifs.

---

## 2. Procédure EXÉCUTABLE (étapes numérotées)

> ⚠️ **Ne jamais exécuter sur la base de production.** L'étape 2 crée un container **jetable** (`--rm`) dédié au drill.

### Étape 1 — Dump de la base source (`pg_dump -Fc`)

```bash
# Variables (adapter selon environnement)
export PGHOST=<host-prod>        # ex: db.registre.midaserp.local
export PGPORT=5432
export PGUSER=<user-lecture>     # rôle avec SELECT sur tout le schéma
export PGPASSWORD=<mdp>
export PGDATABASE=midaserp       # ou nom de la base cible

# Dossier de travail (horodaté pour éviter collisions)
DRILL_DIR="/tmp/drill-restore-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DRILL_DIR"
cd "$DRILL_DIR"

# 1a. Dump format custom (compressé, parallèle possible à la restauration)
pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" \
  -Fc -f backup.dump \
  --no-owner --no-privileges

# 1b. Vérification rapide : liste du contenu
pg_restore --list backup.dump | head -30
# → Doit afficher : TABLE DATA, INDEX, CONSTRAINT, etc.
```

> **Note** : Si `pg_dump` n'est pas dispo en local, remplacer par :
> ```bash
> docker run --rm -e PGPASSWORD="$PGPASSWORD" postgres:16 \
>   pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -Fc -f /backup/backup.dump \
>   --no-owner --no-privileges
> ```
> avec `-v "$DRILL_DIR:/backup"`.

---

### Étape 2 — Lancer container Postgres jetable

```bash
# Mot de passe temporaire pour le container de test
export TEST_PGPASSWORD="drill-$(openssl rand -hex 8)"

# Container éphémère, port aléatoire hôte (0 = auto)
CONTAINER_ID=$(docker run -d --rm \
  --name drill-postgres-$(date +%s) \
  -e POSTGRES_PASSWORD="$TEST_PGPASSWORD" \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_DB=postgres \
  -p 0:5432 \
  postgres:16)

# Récupérer le port hôte assigné
HOST_PORT=$(docker port "$CONTAINER_ID" 5432/tcp | cut -d: -f2)
echo "Container $CONTAINER_ID prêt sur localhost:$HOST_PORT"

# Attendre que Postgres accepte les connexions (max 30s)
for i in {1..30}; do
  docker exec "$CONTAINER_ID" pg_isready -U postgres && break
  sleep 1
done
```

---

### Étape 3 — Restauration (`pg_restore -j 4`)

```bash
export PGPASSWORD="$TEST_PGPASSWORD"

# Restauration parallèle (4 jobs) — base vide 'postgres'
pg_restore -h localhost -p "$HOST_PORT" -U postgres -d postgres \
  -j 4 \
  --clean --if-exists \
  --no-owner --no-privileges \
  backup.dump 2>&1 | tee restore.log

# Code retour attendu : 0 (warnings FK tolérés)
RESTORE_CODE=${PIPESTATUS[0]}
echo "pg_restore exit code: $RESTORE_CODE"
```

> **Windows PowerShell** : `$env:PGPASSWORD="$TEST_PGPASSWORD"` puis même commande.

---

### Étape 4 — Vérifications d'intégrité

```bash
# 4a. Compteurs tables critiques (plausibilité)
docker exec -e PGPASSWORD="$TEST_PGPASSWORD" "$CONTAINER_ID" \
  psql -U postgres -d postgres -t -c "
SELECT 'drizzle_migrations' AS table, count(*) FROM __drizzle_migrations
UNION ALL SELECT 'clients', count(*) FROM clients
UNION ALL SELECT 'utilisateurs', count(*) FROM utilisateurs
UNION ALL SELECT 'evenements', count(*) FROM evenements
UNION ALL SELECT 'billets', count(*) FROM billets
UNION ALL SELECT 'paiements', count(*) FROM paiements
UNION ALL SELECT 'paliers_tarifs', count(*) FROM paliers_tarifs
UNION ALL SELECT 'cles_api', count(*) FROM cles_api;
" 2>&1 | tee counts.log

# 4b. Contraintes FK (doivent être VALID)
docker exec -e PGPASSWORD="$TEST_PGPASSWORD" "$CONTAINER_ID" \
  psql -U postgres -d postgres -t -c "
SELECT conname, conrelid::regclass, confrelid::regclass
FROM pg_constraint
WHERE contype = 'f' AND convalidated = false;
" 2>&1 | tee fk-check.log
# → Résultat vide attendu (0 ligne = toutes FK validées)

# 4c. Index (présence + pas d'index invalide)
docker exec -e PGPASSWORD="$TEST_PGPASSWORD" "$CONTAINER_ID" \
  psql -U postgres -d postgres -t -c "
SELECT indexrelid::regclass, indisvalid
FROM pg_index
WHERE NOT indisvalid;
" 2>&1 | tee index-check.log
# → Résultat vide attendu

# 4d. Checksums (échantillon : 3 tables, md5 sur count + max id)
docker exec -e PGPASSWORD="$TEST_PGPASSWORD" "$CONTAINER_ID" \
  psql -U postgres -d postgres -t -c "
SELECT 'clients', md5(count(*)::text || max(id)::text) FROM clients
UNION ALL SELECT 'evenements', md5(count(*)::text || max(id)::text) FROM evenements
UNION ALL SELECT 'billets', md5(count(*)::text || max(id)::text) FROM billets;
" 2>&1 | tee checksums.log
# → Conserver pour comparaison drill suivant
```

---

### Étape 5 — Chronométrage & verdict

```bash
# Durée totale (depuis le début du script)
DUREE_TOTALE=$(( $(date +%s) - DRILL_START_EPOCH ))
DUREE_MIN=$(( DUREE_TOTALE / 60 ))
DUREE_SEC=$(( DUREE_TOTALE % 60 ))

echo "========================================"
echo "DRILL RESTAURATION — RÉSUMÉ"
echo "========================================"
echo "Date           : $(date -Iseconds)"
echo "Durée totale   : ${DUREE_MIN}min ${DUREE_SEC}s"
echo "pg_restore code: $RESTORE_CODE"
echo "Tables critiques:"
cat counts.log
echo "FK invalides   : $(wc -l < fk-check.log)"
echo "Index invalides: $(wc -l < index-check.log)"
echo "Checksums      :"
cat checksums.log

# Verdict
if [ $RESTORE_CODE -eq 0 ] && [ $(wc -l < fk-check.log) -eq 0 ] && [ $(wc -l < index-check.log) -eq 0 ]; then
  if [ $DUREE_TOTALE -le 1200 ]; then
    echo "✅ RÉSULTAT : OK (cible < 20 min atteinte)"
    VERDICT="OK"
  else
    echo "⚠️  RÉSULTAT : OK mais LENT (> 20 min)"
    VERDICT="OK_LENT"
  fi
else
  echo "❌ RÉSULTAT : ÉCHEC"
  VERDICT="KO"
fi
```

---

## 3. Journal de drill (tableau à compléter)

| Date (AAAA-MM-JJ) | Exécutant | Durée | Résultat | Commentaires |
|---|---|---|---|---|
| 2027-01-01 | COORD-B3 (agent devops-sec, session automatisée) | N/A (drill non exécuté — Docker indisponible) | **KO / BLOQUÉ** | Docker absent sur la machine (voir détail ci-dessous). Script exécuté en mode manuel (`--no-docker`, exit 3). Aucun dump réalisé, aucune restauration chronométrée. Journal manuel généré dans `drill-output/`. |
| | | | | |
| | | | | |

> **Règle** : Une ligne par drill. Consigner **même en cas d'échec** (KO = backup non fiable, alerte P1).

### Tentative 2027-01-01 — COORD-B3 (ETAT-BLOQUE : Docker indisponible)

**Horodatage (UTC)** : 2027-01-01T05:46:55.331Z (début vérifications) / 2027-01-01T05:47:04Z (script manuel)

**Erreur exacte (preuve)** :
- `docker --version` → `The term 'docker' is not recognized as the name of a cmdlet, function, script file, or operable program.` (exit 1)
- `docker compose version` → même erreur (exit 1)
- `where.exe docker` / `where.exe podman` / `where.exe pg_dump` / `where.exe psql` → `INFO: Could not find files for the given pattern(s).`
- `Get-Service *docker*` → aucun service ; `C:\Program Files\Docker` absent.

**Commandes exécutées (chronologie)** :
1. `docker --version; docker compose version` — échec (binaire absent)
2. `where.exe docker; where.exe podman; where.exe pg_dump; where.exe psql; node -v; npm.cmd -v` — Docker/podman/pg tools absents ; Node v26.15.1, npm 11.21.3 présents
3. `node scripts/drill-restauration.mjs --host localhost --user postgres --db midas_demo --password demo_password --port 5432 --no-docker --output-dir ./drill-output` — **exit code 3 (MANUAL_MODE)**, journal généré (`drill-output/drill-journal.json`, `drill-output/drill-journal.md`)

**Étapes non réalisables sans Docker/Postgres local** :
- `docker compose -f docker-compose.demo.yml up -d db` (impossible : docker absent)
- `npm.cmd run db:seed-demo` (impossible : pas de DB démo joignable)
- `pg_dump` / `pg_restore` (binaires absents)

**Procédure manuelle pas-à-pas (à exécuter sur une machine avec Docker + client Postgres)** :

1. **Pré-requis** : installer Docker Desktop (ou Docker Engine) + `postgresql-client-16` (ou utiliser l'image `postgres:16`). Vérifier : `docker version` et `pg_dump --version`.
2. **Démarrer la DB démo** :
   ```powershell
   cd C:\projets\MidasERP
   docker compose -f docker-compose.demo.yml up -d db
   # Attendre la santé :
   docker compose -f docker-compose.demo.yml ps
   ```
3. **Appliquer migrations + seed démo** (dump source réaliste) :
   ```powershell
   $env:DATABASE_URL="postgres://midaserp:demo_password@localhost:5432/midaserp"
   npm.cmd run db:migrate
   npm.cmd run db:seed
   npm.cmd run db:seed-demo
   ```
   > Note : `docker-compose.demo.yml` expose le service `db` sur le réseau interne uniquement (pas de port mappé). Pour un dump depuis l'hôte, soit ajouter un mapping port `5432:5432` temporaire au service `db`, soit exécuter `pg_dump` depuis un container sur le réseau `midaserp_demo_network`.
4. **Option A (recommandée) — dump via container sur le réseau démo** :
   ```powershell
   mkdir drill-output -Force
   docker run --rm --network midaserp_demo_network -e PGPASSWORD=demo_password postgres:16 `
     pg_dump -h db -U midaserp -d midaserp -Fc --no-owner --no-privileges > drill-output/backup.dump
   ```
5. **Lancer le drill automatisé** (le script gère container jetable + restore + vérifs + chrono) :
   ```powershell
   # Depuis l'hôte, pointer vers la DB démo (nécessite port exposé) :
   node scripts/drill-restauration.mjs --host localhost --user midaserp --db midaserp --password demo_password --port 5432 --output-dir ./drill-output
   ```
   Ou en mode 100% container (si pg_dump hôte absent) : exécuter les étapes 1/3/4 du script manuellement via `docker exec` (voir `drill-output/drill-journal.md` généré).
6. **Vérifications attendues** (cibles) :
   - `pg_restore` exit code 0
   - FK invalides = 0, index invalides = 0
   - Tables critiques non vides : `__drizzle_migrations`, `utilisateurs`, `evenements`, `billets`, `paiements`, `paliers_tarifs`, `cles_api` (et `clients` selon périmètre registre)
   - Durée totale < 20 min
7. **Consigner** : reporter Date/Exécutant/Durée réelle/Résultat/Commandes dans le tableau §3 ci-dessus ; joindre `drill-output/drill-journal.json`.
8. **Nettoyage** :
   ```powershell
   docker compose -f docker-compose.demo.yml down -v
   # Conserver drill-output/ pour traçabilité
   ```

**Statut** : ETAT-BLOQUE (environnement sans Docker/Postgres client). Relancer sur poste/CI avec Docker.

---

## 4. Rollback / Nettoyage

```bash
# Le container est --rm : il disparaît à l'arrêt.
# Pour arrêt manuel immédiat :
docker stop "$CONTAINER_ID" 2>/dev/null || true

# Nettoyage dossier de travail (optionnel, conserver pour audit)
# rm -rf "$DRILL_DIR"
```

---

## 5. Mode manuel (si Docker indisponible)

Si **Docker n'est pas disponible** sur la machine de drill :

1. Installer `postgresql-client-16` + `postgresql-16` (serveur local temporaire)
2. Lancer `postgres -D /tmp/drill-pgdata -p 5433` en arrière-plan
3. Exécuter étapes 1, 3, 4 avec `-h localhost -p 5433`
4. Arrêter le serveur local : `pg_ctl -D /tmp/drill-pgdata stop`

> Le script `scripts/drill-restauration.mjs` gère les deux modes automatiquement.

---

## 6. Références croisées

- `docs/runbooks/backup-restore.md` — Runbook principal (backup chiffré age + S3, RPO/RTO)
- `docs/runbooks/rollback.md` §2 — Restauration d'urgence < 20 min (snapshot chaud)
- `scripts/sauvegarde-chiffree.sh` — Script nightly qui produit les `.dump.age`
- `scripts/drill-restauration.mjs` — **Automatisation de ce drill** (cross-platform ESM)
- `docs/alerting-runbook.md` — Sévérité P1/P2 si drill échoue

---

## 7. Checklist pré-drill (à cocher avant de lancer)

- [ ] Accès lecture DB prod confirmé (`pg_isready -h <host> -U <user>`)
- [ ] Espace disque ≥ 3× taille dump estimée (`df -h /tmp`)
- [ ] Docker daemon accessible (`docker version`)
- [ ] Clé privée age **disponible en coffre** (pour déchiffrer l'archive S3 si drill sur archive nightly)
- [ ] Fenêtre de 30 min bloquée (pas de déploiement concurrent)

---

*Document version 1.0 — Créé pour automatisation `scripts/drill-restauration.mjs` — Doctrine : « Un backup jamais restauré ne compte pas. »*