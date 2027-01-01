# Runbook — Déploiement Monitoring (Prometheus / Grafana / Alertmanager)

> Procédure pas-à-pas pour déployer, vérifier, tester et maintenir la stack monitoring MidasERP.
> Complémentaire à `docs/alerting-runbook.md` (traitement des alertes) et `docs/on-call.md` (rôles, contacts).

---

## 1. Prérequis

| Élément | Requis | Vérification |
|---------|--------|--------------|
| Docker Engine | 24+ | `docker version` |
| Docker Compose | v2 (plugin) | `docker compose version` |
| Réseau `midaserp_web` | Existant (créé par `infra/docker-compose.yml`) | `docker network ls | grep midaserp_web` |
| Variables d'environnement | Voir §2 | `test -f .env.monitoring && echo OK` |
| Ports disponibles | 9090, 9093, 3001, 9100, 9187, 8080, 9115 | `ss -ltnp | grep -E '9090|9093|3001|9100|9187|8080|9115'` |

### 1.1 Variables d'environnement (`.env.monitoring`)

Créer un fichier `.env.monitoring` à la racine du dépôt (modèle dans `.env.example`) :

```bash
# Alerting — Email
ALERT_EMAIL_DEST=oncall@midaserp.com
ALERT_EMAIL_P1=oncall-p1@midaserp.com
ALERT_EMAIL_P2=oncall@midaserp.com
ALERT_EMAIL_P3=ops@midaserp.com
ALERT_EMAIL_INFRA=infra@midaserp.com

# Alerting — Webhook / Slack / PagerDuty
ALERT_WEBHOOK_URL=http://host.docker.internal:3000/api/alerts/webhook
ALERT_WEBHOOK_TOKEN=changeme
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ
SLACK_BOT_TOKEN=xoxb-...
PAGERDUTY_SERVICE_KEY=...

# Alerting — SMTP
ALERTMANAGER_SMTP_USER=alertmanager@midaserp.com
ALERTMANAGER_SMTP_PASS=changeme

# Grafana
GF_SECURITY_ADMIN_USER=admin
GF_SECURITY_ADMIN_PASSWORD=changeme
GF_SERVER_DOMAIN=grafana.midaserp.com
GF_SERVER_ROOT_URL=https://grafana.midaserp.com/

# Postgres Exporter (base registre)
POSTGRES_EXPORTER_DATABASE_URL=postgres://midaserp:password@db:5432/midaserp?sslmode=disable

# Domaine racine (pour labels Traefik)
DOMAINE_RACINE=midaserp.com
```

> ⚠️ **Ne jamais commiter ce fichier** (`.env.monitoring` dans `.gitignore`). Sur le VPS, le placer dans `/opt/midaserp/.env.monitoring` avec `chmod 600`.

---

## 2. Déploiement

### 2.1 Lancer la stack

```bash
cd /opt/midaserp

# Validation de la config Prometheus
docker run --rm -v "$PWD/monitoring:/etc/prometheus" prom/prometheus:v2.54.1 \
  promtool check config /etc/prometheus/prometheus.yml

# Validation de la config Alertmanager
docker run --rm -v "$PWD/monitoring:/etc/alertmanager" prom/alertmanager:v0.27.0 \
  amtool check-config /etc/alertmanager/alertmanager.yml

# Validation des règles d'alerte
docker run --rm -v "$PWD/monitoring:/etc/prometheus" prom/prometheus:v2.54.1 \
  promtool check rules /etc/prometheus/rules/alerting-rules.yml

# Déploiement
docker compose --env-file .env.monitoring -f docker-compose.monitoring.yml up -d
```

### 2.2 Attendre la santé des services

```bash
# Suivre les logs
docker compose -f docker-compose.monitoring.yml logs -f

# Ou vérifier les healthchecks
watch -n 5 'docker compose -f docker-compose.monitoring.yml ps'
```

Tous les services doivent passer à `healthy` (ou `running` pour ceux sans healthcheck).

---

## 3. Vérification post-déploiement

### 3.1 Prometheus Targets UP

Ouvrir `https://prometheus.midaserp.com/targets` (ou `http://localhost:9090/targets` en local).

**Cibles attendues (state = UP) :**
| Job | Instance | Endpoint |
|-----|----------|----------|
| prometheus | prometheus:9090 | /metrics |
| alertmanager | alertmanager:9093 | /metrics |
| node | node-exporter:9100 | /metrics |
| postgres | postgres-exporter:9187 | /metrics |
| cadvisor | cadvisor:8080 | /metrics |
| traefik | traefik:8080 | /metrics |
| blackbox | blackbox-exporter:9115 | /metrics |
| unleash | unleash:4242 | /metrics |
| app (registre) | host.docker.internal:3000 | /metrics |
| clients | (via file_sd) | /metrics |

> Si des cibles sont `DOWN` : vérifier la connectivité réseau (même réseau `midaserp_web`), les pare-feu, et que les services exposent bien `/metrics`.

### 3.2 Règles d'alerte chargées

Ouvrir `https://prometheus.midaserp.com/rules`.

Vérifier que le groupe `disponibilite`, `latence`, `ressources-hote`, `base-de-donnees`, `sauvegarde-et-cron`, `tls-traefik`, `dependances-optionnelles` sont présents et **sans erreur de syntaxe**.

### 3.3 Grafana Dashboards visibles

Ouvrir `https://grafana.midaserp.com` (login : `admin` / mot de passe `GF_SECURITY_ADMIN_PASSWORD`).

1. **Data source** : Configuration → Data sources → `Prometheus` doit être `Default` et `Type: Prometheus`, URL `http://prometheus:9090`.
2. **Dashboards** : Dashboards → Folders → `MIDAS ERP` doit contenir :
   - `MIDAS ERP — Overview`
   - `MIDAS ERP — Traefik (trafic, latence, TLS)`
   - `MIDAS ERP — Application (santé, auth, store, webhooks)`
   - `MIDAS ERP — Base de données (connexions, requêtes, taille)`
   - `MIDAS ERP — Unleash (flags, clients)`
3. **Home dashboard** : Le dashboard `Overview` doit s'afficher par défaut (config `GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH`).

### 3.4 Alertmanager Config Reload

```bash
# Test de rechargement à chaud
curl -X POST http://localhost:9093/-/reload

# Vérifier la config active
curl -s http://localhost:9093/api/v1/status | jq .data.configYAML
```

Vérifier dans l'UI Alertmanager (`https://alertmanager.midaserp.com`) :
- Onglet **Status** → Configuration → YAML affiché sans erreur
- Onglet **Alerts** → Aucune alerte `Watchdog` en firing (sinon config invalide)

---

## 4. Test de déclenchement d'alerte

### 4.1 Créer une alerte de test temporaire

Ajouter temporairement une règle de test dans `monitoring/alerting-rules.yml` :

```yaml
# À AJOUTER TEMPORAIREMENT EN BAS DU FICHIER
groups:
  - name: test-manuel
    interval: 10s
    rules:
      - alert: TestAlerteManuelle
        expr: vector(1) > 0
        for: 0m
        labels:
          severity: p3
        annotations:
          summary: "TEST — Alerte manuelle déclenchée"
          description: "Supprimer cette règle après validation."
          runbook_url: "docs/runbooks/monitoring-deploiement.md"
```

Puis recharger Prometheus :

```bash
curl -X POST http://localhost:9090/-/reload
```

### 4.2 Vérifier la propagation

1. **Prometheus** → Alerts → `TestAlerteManuelle` doit passer à `firing` (état vert → rouge).
2. **Alertmanager** → Alerts → `TestAlerteManuelle` visible, groupée selon `route`.
3. **Récepteur** : Vérifier la réception selon la sévérité configurée :
   - P3 → email `ALERT_EMAIL_P3` (délai `group_wait: 5m`)
   - Pour test rapide, changer temporairement `severity: p1` et `group_wait: 0s`.

### 4.3 Test via Alertmanager API (alternative)

```bash
# Injecter une alerte directement dans Alertmanager
cat <<EOF | curl -X POST -H "Content-Type: application/json" -d @- http://localhost:9093/api/v1/alerts
[
  {
    "labels": {
      "alertname": "TestInjectionAPI",
      "instance": "test-instance",
      "severity": "p1",
      "job": "test"
    },
    "annotations": {
      "summary": "TEST — Injection API Alertmanager",
      "description": "Test de bout en bout via API"
    },
    "generatorURL": "http://prometheus:9090/graph?g0.expr=vector(1)"
  }
]
EOF
```

Vérifier la réception dans le canal Slack / email configuré.

### 4.4 Nettoyer le test

```bash
# Retirer la règle de test de alerting-rules.yml
# Recharger Prometheus
curl -X POST http://localhost:9090/-/reload

# Résoudre l'alerte dans Alertmanager (ou attendre l'auto-résolution)
curl -X POST http://localhost:9093/api/v1/alerts -H "Content-Type: application/json" -d '[
  {
    "labels": { "alertname": "TestAlerteManuelle", "instance": "test" },
    "status": "resolved",
    "endsAt": "'$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)'"
  }
]'
```

---

## 5. Rollback / Arrêt

### 5.1 Arrêt propre (maintenance)

```bash
cd /opt/midaserp
docker compose --env-file .env.monitoring -f docker-compose.monitoring.yml down
```

- Les volumes `prometheus_data`, `grafana_data`, `alertmanager_data` sont **conservés**.
- Les données Prometheus (15j par défaut) et dashboards Grafana persistent.

### 5.2 Rollback complet (suppression données)

```bash
docker compose --env-file .env.monitoring -f docker-compose.monitoring.yml down -v
```

> ⚠️ **Irréversible** : Supprime `prometheus_data` (métriques), `grafana_data` (dashboards, users), `alertmanager_data` (silences).

### 5.3 Rollback version image (si nouvelle image cassée)

```bash
# Tagger l'image précédente comme rollback (ex: v2.53.0)
docker tag prom/prometheus:v2.53.0 prom/prometheus:rollback
docker tag prom/alertmanager:v0.26.0 prom/alertmanager:rollback
docker tag grafana/grafana:11.0.0 grafana/grafana:rollback

# Modifier docker-compose.monitoring.yml : image: prom/prometheus:rollback etc.
# Ou utiliser une variable d'env : PROMETHEUS_TAG=rollback
PROMETHEUS_TAG=rollback ALERTMANAGER_TAG=rollback GRAFANA_TAG=rollback \
  docker compose --env-file .env.monitoring -f docker-compose.monitoring.yml up -d --no-build
```

---

## 6. Maintenance Courante

### 6.1 Rotation des logs (Docker gère par défaut)

Vérifier la configuration `log-driver` dans `docker-compose.monitoring.yml` (par défaut `json-file` avec rotation).

Pour limiter la taille :

```yaml
# À ajouter sous chaque service si nécessaire
logging:
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "5"
```

### 6.2 Rétention Prometheus (15 jours par défaut)

Configuré dans `docker-compose.monitoring.yml` :
```yaml
command:
  - '--storage.tsdb.retention.time=15d'
  - '--storage.tsdb.retention.size=10GB'
```

Ajuster selon l'espace disque disponible (`df -h /var/lib/docker/volumes/midaserp_monitoring_prometheus_data`).

### 6.3 Backup Grafana Dashboards (quotidien recommandé)

```bash
#!/bin/bash
# scripts/backup-grafana-dashboards.sh
set -euo pipefail
BACKUP_DIR="/var/backups/midaserp/grafana-$(date +%F)"
mkdir -p "$BACKUP_DIR"

# Exporter tous les dashboards via API
curl -s -H "Authorization: Bearer ${GRAFANA_API_KEY}" \
  "http://localhost:3001/api/search?type=dash-db" | jq -r '.[].uid' | while read uid; do
  curl -s -H "Authorization: Bearer ${GRAFANA_API_KEY}" \
    "http://localhost:3001/api/dashboards/uid/$uid" | jq .dashboard > "$BACKUP_DIR/$uid.json"
done

# Compresser
tar -czf "$BACKUP_DIR.tar.gz" -C "$(dirname "$BACKUP_DIR")" "$(basename "$BACKUP_DIR")"
rm -rf "$BACKUP_DIR"

# Rétention 30 jours
find /var/backups/midaserp -name 'grafana-*.tar.gz' -mtime +30 -delete
```

Ajouter au cron : `0 3 * * * /opt/midaserp/scripts/backup-grafana-dashboards.sh`

### 6.4 Backup Alertmanager Silences

```bash
curl -s http://localhost:9093/api/v1/silences | jq .data > /var/backups/midaserp/alertmanager-silences-$(date +%F).json
```

### 6.5 Mise à jour des images (mensuel)

```bash
# 1. Pull des nouvelles images
docker compose --env-file .env.monitoring -f docker-compose.monitoring.yml pull

# 2. Vérifier les changelogs (breaking changes ?)
# Prometheus: https://github.com/prometheus/prometheus/releases
# Alertmanager: https://github.com/prometheus/alertmanager/releases
# Grafana: https://github.com/grafana/grafana/releases

# 3. Redémarrer avec les nouvelles images
docker compose --env-file .env.monitoring -f docker-compose.monitoring.yml up -d

# 4. Vérifier §3 (Targets, Rules, Dashboards, Alertmanager)
```

---

## 7. Dépannage Courant

| Symptôme | Cause probable | Action |
|----------|----------------|--------|
| Prometheus targets `DOWN` | Réseau `midaserp_web` absent | `docker network create midaserp_web` (ou relancer `infra/docker-compose.yml`) |
| Prometheus targets `DOWN` (app) | App n'expose pas `/metrics` | Vérifier `NEXT_PUBLIC_ENABLE_METRICS=true` ou ajouter endpoint `/metrics` dans Next.js |
| Grafana "Data source not found" | Provisioning non chargé | Vérifier `grafana-provisioning/datasources/prometheus.yml` monté, redémarrer Grafana |
| Alertmanager "Config invalid" | YAML invalide / secrets manquants | `amtool check-config`, vérifier variables d'env |
| Aucune alerte reçue | Récepteur mal configuré | Tester avec `TestInjectionAPI` (§4.3), vérifier logs Alertmanager |
| Disque Prometheus plein | Rétention trop longue / pas de limite size | Ajuster `retention.time` / `retention.size`, redémarrer |
| Dashboards vides | Métriques non scrapées | Vérifier `up{job="..."} == 1`, noms de métriques (ex: `traefik_*` vs `traefik_service_*`) |

---

## 8. Références

- `docker-compose.monitoring.yml` — Stack complète
- `monitoring/prometheus.yml` — Scrape config, rules
- `monitoring/alertmanager.yml` — Routes, receivers, inhibition
- `monitoring/alerting-rules.yml` — Seuils d'alerte (source de vérité)
- `monitoring/grafana-dashboards.json` + `monitoring/grafana-provisioning/` — Dashboards
- `monitoring/blackbox.yml` — Probes HTTP
- `docs/alerting-runbook.md` — Traitement des alertes (P1/P2/P3)
- `docs/on-call.md` — Rôles, contacts, escalade
- `docs/runbooks/backup-restore.md` — Sauvegarde/restauration (inclut métriques)
- `docs/runbooks/scaling.md` — Agrandissement ressources (disque, RAM, CPU)

---

## 9. Checklist de Validation (à cocher après déploiement)

- [ ] `promtool check config` OK
- [ ] `promtool check rules` OK
- [ ] `amtool check-config` OK
- [ ] `docker compose up -d` : tous services `healthy` / `running`
- [ ] Prometheus Targets : toutes cibles attendues `UP`
- [ ] Prometheus Rules : 7 groupes chargés, 0 erreur
- [ ] Grafana : Data source `Prometheus` par défaut, 5 dashboards dans dossier `MIDAS ERP`
- [ ] Alertmanager : Config rechargée, récepteurs testés (P1/P2/P3)
- [ ] Test alerte manuelle : propagation Prometheus → Alertmanager → Email/Slack OK
- [ ] Règle de test supprimée, Prometheus rechargé
- [ ] Backup dashboards scripté et cron ajouté
- [ ] Documentation mise à jour (ce fichier) si changements

---

*Dernière mise à jour : 2027-01-01 — Version 1.0*