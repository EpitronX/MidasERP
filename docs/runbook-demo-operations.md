# Runbook opérations — Démo locale MidasERP (annexe)

Complément opérationnel de `docs/guide-demo.md`. Commandes recopiées/adaptées des fichiers compose/scripts réels.

## 1. État / diagnostic

```powershell
# État des services
docker compose -f docker-compose.demo.yml ps

# Logs (suivi)
docker compose -f docker-compose.demo.yml logs -f app
docker compose -f docker-compose.demo.yml logs -f migrate
docker compose -f docker-compose.demo.yml logs -f seed-demo
docker compose -f docker-compose.demo.yml logs -f cron

# Healthcheck HTTP (depuis l'hôte)
Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/health | Select-Object StatusCode, Content
```

Endpoint santé : `GET /api/health` → 200 `{"statut":"ok","base":"ok","horodatage":"..."}` si DB OK, sinon 503. Source : `src/app/api/health/route.ts`, `src/lib/sante.ts`.

## 2. Relances ciblées

```powershell
# Rejouer uniquement les migrations (job ponctuel)
docker compose -f docker-compose.demo.yml run --rm migrate

# Rejouer le seed démo (db:seed + db:seed-demo) après migrate
docker compose -f docker-compose.demo.yml run --rm seed-demo

# Rejouer le seed démo avec un mot de passe explicite
docker compose -f docker-compose.demo.yml run --rm -e DEMO_MOT_DE_PASSE="VotreMotDePasseFort123!" seed-demo

# Rebuild + redémarrage de l'app seule
docker compose -f docker-compose.demo.yml up -d --build app

# Rebuild complet de la stack
docker compose -f docker-compose.demo.yml up -d --build
```

Notes :
- `seed-demo` exécute `npm run db:seed && npm run db:seed-demo` (voir `docker-compose.demo.yml`).
- `db:seed` (paliers/Brevo) : idempotence non garantie (known issue). Éviter de le rejouer en boucle sur une base déjà peuplée sans vérifier l'effet.
- `db:seed-demo` : met à jour les comptes existants (email/rôle) et crée les données manquantes sans doublonner les éléments clés.

## 3. Accès base / vérifications SQL

```powershell
# Ouvrir psql dans le conteneur db
docker compose -f docker-compose.demo.yml exec db psql -U midaserp -d midaserp
```

Requêtes utiles (psql) :

```sql
-- Dernières migrations appliquées (journal Drizzle)
SELECT id, hash, created_at FROM "__drizzle_migrations" ORDER BY created_at DESC LIMIT 10;

-- Comptes de démo
SELECT email, role, actif FROM utilisateurs WHERE email LIKE '%@midaserp.local' ORDER BY role;
```

## 4. Reset complet (destructif)

```powershell
# Arrêt + suppression des volumes (perd les données démo)
docker compose -f docker-compose.demo.yml down -v

# Relance propre
docker compose -f docker-compose.demo.yml up -d --build
```

Volumes supprimés par `down -v` : `demo_db_data`, `demo_uploads_data`, `demo_wasm_modules_data`, `demo_documents_data`, `demo_chatter_data` (nommés dans `docker-compose.demo.yml`).

## 5. Monitoring (optionnel, infra)

`docker-compose.monitoring.yml` est séparé et suppose le réseau externe `midaserp_web` (infra Traefik). Pour une démo locale isolée, ne pas l'utiliser tel quel.

```powershell
docker compose -f docker-compose.monitoring.yml up -d
docker compose -f docker-compose.monitoring.yml ps
docker compose -f docker-compose.monitoring.yml down
```

## 6. Incidents connus / garde-fous

- **Pas de `--force` git / pas d'actions destructives hors volumes de démo**.
- **Caméra scan** (`/billets/scan`) : nécessite un contexte sécurisé (HTTPS ou localhost). En HTTP distant, le navigateur refuse `getUserMedia`.
- **Paiements Stripe** : sans clés, les endpoints répondent en erreur JSON propre (503 public / 500 cotisation admin) — pas de crash, pas d'encaissement réel.
- **Placeholders env** : laisser vide plutôt que `demo_placeholder`/`changez-moi` ; les sentinelles sont normalisées au boot (`src/lib/env.ts`) mais une valeur vide est plus claire.
