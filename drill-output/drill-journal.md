# Drill restauration — Mode manuel (Docker indisponible)

**Date** : 2027-01-01T05:47:04.094Z
**Source** : localhost:5432/midas_demo
**Work dir** : C:\projets\MidasERP\drill-output

## Instructions manuelles

### 1. Dump (pg_dump -Fc)
```bash
export PGHOST=localhost
export PGPORT=5432
export PGUSER=postgres
export PGPASSWORD=demo_password
export PGDATABASE=midas_demo

pg_dump -Fc -f C:\projets\MidasERP\drill-output\backup.dump --no-owner --no-privileges
pg_restore --list C:\projets\MidasERP\drill-output\backup.dump | head -30
```

### 2. Serveur Postgres local temporaire
```bash
# Option A: Docker (si dispo plus tard)
docker run -d --rm --name drill-pg -e POSTGRES_PASSWORD=drill -p 5433:5432 postgres:16

# Option B: Installation locale
# sudo apt install postgresql-16  # ou brew install postgresql@16
# initdb -D /tmp/drill-pgdata
# postgres -D /tmp/drill-pgdata -p 5433 &
```

### 3. Restauration (pg_restore -j 4)
```bash
export PGPASSWORD=drill  # ou le mdp du serveur local
pg_restore -h localhost -p 5433 -U postgres -d postgres -j 4 --clean --if-exists --no-owner --no-privileges C:\projets\MidasERP\drill-output\backup.dump
```

### 4. Vérifications
```bash
psql -h localhost -p 5433 -U postgres -d postgres -c "
SELECT 'drizzle_migrations', count(*) FROM __drizzle_migrations
UNION ALL SELECT 'clients', count(*) FROM clients
UNION ALL SELECT 'utilisateurs', count(*) FROM utilisateurs
UNION ALL SELECT 'evenements', count(*) FROM evenements
UNION ALL SELECT 'billets', count(*) FROM billets
UNION ALL SELECT 'paiements', count(*) FROM paiements
UNION ALL SELECT 'paliers_tarifs', count(*) FROM paliers_tarifs
UNION ALL SELECT 'cles_api', count(*) FROM cles_api;
"

# FK invalides
psql -h localhost -p 5433 -U postgres -d postgres -c "
SELECT conname, conrelid::regclass, confrelid::regclass
FROM pg_constraint WHERE contype='f' AND convalidated=false;
"

# Index invalides
psql -h localhost -p 5433 -U postgres -d postgres -c "
SELECT indexrelid::regclass, indisvalid FROM pg_index WHERE NOT indisvalid;
"
```

### 5. Consigner résultats dans le tableau du runbook
| Date | Exécutant | Durée | Résultat | Commentaires |
|---|---|---|---|---|
| $(date +%F) | | | | Mode manuel — Docker indisponible |

---

*Généré par `scripts/drill-restauration.mjs` — Mode manuel forcé*
