# Runbook — Tests de charge k6 (MidasERP)

> **Objectif** : Valider les performances des parcours critiques avant tout déploiement (go-live, mise à jour majeure, montée de version).
> **Fréquence** : À chaque release candidate + hebdomadaire en préprod + à la demande.

---

## 1. Prérequis

### 1.1 Installation de k6

**Windows (Chocolatey) — recommandé :**
```powershell
choco install k6
```

**Windows (Scoop) :**
```powershell
scoop install k6
```

**Docker (toutes plateformes) :**
```bash
docker pull grafana/k6:latest
# Utilisation : docker run --rm -i grafana/k6 run - <script.js
# Ou avec fichiers locaux :
docker run --rm -v ${PWD}/loadtests:/scripts grafana/k6 run /scripts/vitrine.js
```

**Linux/macOS (Homebrew) :**
```bash
brew install k6
```

**Vérification :**
```bash
k6 version
# Doit afficher ≥ v0.50.0
```

### 1.2 Environnement d'exécution

| Environnement | BASE_URL | Particularités |
|---------------|----------|----------------|
| **Local** (dev) | `http://localhost:3000` | `docker compose up` lancé, `npm run db:seed-demo` exécuté |
| **Staging** | `https://staging.client.midaserp.fr` | Conteneur client dédié, données représentatives |
| **Production** | `https://client.midaserp.fr` | **Interdit** sans validation COORD1 + fenêtre de maintenance |

> ⚠️ **Ne jamais lancer de test de charge en production** sans accord explicite de l'opérateur (fenêtre de maintenance, alertes désactivées).

### 1.3 Variables d'environnement

| Variable | Défaut | Description |
|----------|--------|-------------|
| `BASE_URL` | `http://localhost:3000` | URL de base de l'application |
| `DEMO_EMAIL` | `admin.demo@midaserp.local` | Email compte démo (seed-demo) |
| `DEMO_PASSWORD` | `DemoPass123456` | Mot de passe démo (≥ 12 car.) |
| `DEMO_API_TOKEN` | `demo-token-vitrine-read` | Jeton API publique démo |
| `CLIENT_ID` | `demo-client` | Client ID pour vérification jeton |
| `ENVIRONNEMENT` | `local` | Tag pour métriques (`local`, `staging`, `prod`) |
| `NODE_ENV` | `development` | Utilisé pour cookies `Secure` |

---

## 2. Lancement des tests

### 2.1 Depuis le dossier `loadtests/` (recommandé)

```bash
cd loadtests

# Test vitrine seul (50 VUs, 30s)
k6 run vitrine.js

# Test API publique seul (30 VUs, 30s)
k6 run api-publique.js

# Test login seul (20 VUs, 20s)
k6 run login.js

# Tous les tests séquentiels
npm run k6:all
```

### 2.2 Avec variables d'environnement personnalisées

```bash
# Exemple : test contre staging
BASE_URL=https://staging.mon-client.midaserp.fr \
DEMO_EMAIL=admin.demo@midaserp.local \
DEMO_PASSWORD=MonMotDePasseSecurise123 \
ENVIRONNEMENT=staging \
k6 run vitrine.js

# Exemple : test avec plus de VUs (calibration)
BASE_URL=https://staging.mon-client.midaserp.fr \
k6 run --vus 100 --duration 60s vitrine.js
```

### 2.3 Via Docker (si k6 non installé localement)

```bash
cd loadtests

# Vitrine
docker run --rm -v ${PWD}:/scripts -e BASE_URL=http://host.docker.internal:3000 \
  grafana/k6 run /scripts/vitrine.js

# API publique
docker run --rm -v ${PWD}:/scripts -e BASE_URL=http://host.docker.internal:3000 \
  grafana/k6 run /scripts/api-publique.js
```

> **Note Windows** : `host.docker.internal` fonctionne nativement. Sur Linux, utiliser `--network host` ou l'IP de la machine hôte.

### 2.4 Mode CI (sortie JSON pour analyse)

```bash
cd loadtests
npm run k6:all:ci
# Génère : vitrine-results.json, api-results.json, login-results.json
```

---

## 3. Interprétation des résultats

### 3.1 Lecture du summary k6 (sortie console)

```
          /\      |‾‾| /‾‾/   /‾‾/
     /\  /  \     |  |/  /   /  /
    /  \/    \    |     \   /  /
   /          \   |  |\  \ /  /
  / __________ \  |__| \__/   /‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾
 / /          \ \                     v0.50.0
/ /            \ \

     ✓ http_req_duration{type:default}.............: p(95)=234ms
     ✓ http_req_failed............................: rate=0.00%
     ✓ http_req_duration{status:500}..............: count=0
     ✓ taux_erreur................................: rate=0.00%

     checks.......................................: 100.00% (1452/1452)
     data_received................................: 12 MB 400 kB/s
     data_sent....................................: 1.2 MB 40 kB/s
     http_req_blocked.............................: avg=2.1ms  max=45ms
     http_req_connecting..........................: avg=0.8ms  max=12ms
     http_req_duration............................: avg=156ms min=12ms med=142ms max=890ms p(90)=210ms p(95)=234ms p(99)=412ms
     http_req_failed..............................: 0.00%  (0/1452)
     http_req_receiving...........................: avg=0.3ms  max=8ms
     http_req_sending.............................: avg=0.2ms  max=5ms
     http_req_tls_handshaking.....................: avg=0ms    max=0ms
     http_req_waiting.............................: avg=153ms  min=10ms med=140ms max=885ms
     iterations...................................: 1452     48.4/s
     vus..........................................: 50       min=50 max=50
     vus_max......................................: 50       min=50 max=50
```

**Métriques clés à surveiller :**

| Métrique | Seuil go-live | Signification |
|----------|---------------|---------------|
| `p(95)` (http_req_duration) | **< 500ms** (vitrine) / **< 300ms** (API) | 95% des requêtes plus rapides que ce temps |
| `p(99)` | < 1000ms / < 600ms | Pic de latence (queue, GC, cold start) |
| `http_req_failed` / `taux_erreur` | **< 1%** (vitrine) / **< 0.5%** (API) | Taux d'erreurs HTTP (4xx + 5xx) |
| `count` (status 5xx) | **0** | Aucune erreur serveur |
| `iterations` / `vus` | Cohérent avec config | Débit réel (req/s) |
| `checks` | **100%** | Tous les checks k6 passent |

### 3.2 Signaux d'alerte (investigation requise)

| Symptôme | Cause probable | Action |
|----------|----------------|--------|
| p95 > seuil mais p50 OK | Queue DB, lock, cold start | Vérifier pool PG, index manquants |
| p99 >> p95 (facteur > 3) | GC Node.js, requête lente occasionnelle | Profiler, augmenter `--max-old-space-size` |
| Erreurs 503 sur API publique | `API_PUBLIQUE_CLE_PUBLIQUE` absente | Configurer la clé ou accepter repli D13 |
| Erreurs 429 (rate limit) | Limiteur IP/CLÉ trop strict | Ajuster `limiteur-api-publique.ts` / `limiteur-cles-api.ts` |
| `http_req_blocked` élevé | DNS, TLS handshake, pool connexions | Keep-alive, connection pooling |
| Débit (iterations/s) << VUs | Backend saturé, DB bottleneck | Monter en charge (scaling horizontal) |

---

## 4. Seuils d'acceptation Go-Live

### 4.1 Critères obligatoires (tous doivent passer)

| Test | p95 | Taux erreur | Erreurs 5xx | Checks |
|------|-----|-------------|-------------|--------|
| **Vitrine** | < 500ms | < 1% | **0** | 100% |
| **API publique** | < 300ms | < 0.5% | **0** | 100% |
| **Login** | < 400ms | < 1% | **0** | 100% |

### 4.2 Critères souhaitables (bonnes pratiques)

| Métrique | Cible | Commentaire |
|----------|-------|-------------|
| p99 vitrine | < 1000ms | Expérience utilisateur fluide |
| p99 API | < 600ms | Intégrations tierces fiables |
| Débit soutenu | > 40 req/s (vitrine) | 50 VUs × ~0.8 req/s/VU |
| Débit soutenu | > 25 req/s (API) | 30 VUs × ~0.8 req/s/VU |
| Temps de connexion (TCP+TLS) | < 50ms | CDN / proximité géographique |

> **Règle** : Si **un seul** critère obligatoire échoue → **NO-GO**. Corriger, retester.

---

## 5. Calibration selon l'environnement

### 5.1 Paramètres ajustables

| Paramètre | Local (dev) | Staging | Préprod / Recette |
|-----------|-------------|---------|-------------------|
| **VUs (vitrine)** | 10-20 | 50 | 100 |
| **VUs (API)** | 10-15 | 30 | 60 |
| **VUs (Login)** | 5-10 | 20 | 40 |
| **Durée** | 15-30s | 30-60s | 60-120s |
| **Ramp-up** | Immédiat | 10s | 30s |

### 5.2 Règles de calibration

1. **Local** : Tests rapides pour valider la non-régression (10-20 VUs, 15s). Pas de seuils stricts.
2. **Staging** : Configuration de référence (celle définie dans les scripts). Doit passer les seuils go-live.
3. **Préprod/Recette** : Charge réaliste (2× staging) pour valider l'autoscaling et les timeouts.
4. **Jamais** : Ne pas calibrer les seuils à la baisse pour « faire passer » le test.

### 5.3 Exemple de commande calibrée

```bash
# Staging (référence)
cd loadtests
k6 run vitrine.js                    # 50 VUs, 30s (défaut script)

# Préprod (charge 2x)
k6 run --vus 100 --duration 60s vitrine.js

# Test de pointe (spike) - 30s à 200 VUs
k6 run --vus 200 --duration 30s vitrine.js

# Test de montée en charge progressive (ramp)
k6 run --stage 30s:10 --stage 1m:50 --stage 30s:100 --stage 1m:50 --stage 30s:0 vitrine.js
```

---

## 6. Intégration CI/CD

### 6.1 GitHub Actions (`.github/workflows/load-test.yml`)

```yaml
name: Load Tests

on:
  workflow_dispatch:
    inputs:
      environment:
        description: 'Target environment'
        required: true
        type: choice
        options: [staging, preprod]
      base_url:
        description: 'Base URL (e.g. https://staging.client.midaserp.fr)'
        required: true
        type: string

  pull_request:
    # Optionnel : tests légers sur PR (vitrine seulement, 10 VUs, 15s)
    branches: [main]

jobs:
  load-test:
    name: k6 Load Test (${{ github.event.inputs.environment || 'staging' }})
    runs-on: ubuntu-latest
    timeout-minutes: 15
    env:
      BASE_URL: ${{ github.event.inputs.base_url || 'https://staging.midaserp.fr' }}
      DEMO_EMAIL: ${{ secrets.DEMO_EMAIL }}
      DEMO_PASSWORD: ${{ secrets.DEMO_PASSWORD }}
      DEMO_API_TOKEN: ${{ secrets.DEMO_API_TOKEN }}
      CLIENT_ID: ${{ secrets.CLIENT_ID }}
      ENVIRONNEMENT: ${{ github.event.inputs.environment || 'staging' }}
      NODE_ENV: production

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup k6
        uses: grafana/k6-action@v0.2.0
        with:
          version: latest

      - name: Run Vitrine Load Test
        id: vitrine
        run: |
          cd loadtests
          k6 run --out json=vitrine-results.json vitrine.js

      - name: Run API Publique Load Test
        id: api
        run: |
          cd loadtests
          k6 run --out json=api-results.json api-publique.js

      - name: Run Login Load Test
        id: login
        run: |
          cd loadtests
          k6 run --out json=login-results.json login.js

      - name: Check Thresholds (Go/No-Go)
        run: |
          # Le exit code de k6 est non-zéro si seuils échoués
          # Les étapes ci-dessus échouent automatiquement si seuils non respectés
          echo "✅ Tous les tests de charge passent les seuils go-live"

      - name: Upload Results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: k6-results-${{ github.event.inputs.environment || 'staging' }}
          path: |
            loadtests/*-results.json
          retention-days: 30

      - name: Comment PR with Summary
        if: github.event_name == 'pull_request'
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const results = ['vitrine', 'api', 'login'].map(t => {
              try {
                return JSON.parse(fs.readFileSync(`loadtests/${t}-results.json`, 'utf8'));
              } catch { return null; }
            }).filter(Boolean);
            // Générer un résumé markdown...
```

### 6.2 GitLab CI (`.gitlab-ci.yml`)

```yaml
load_test:
  stage: performance
  image: grafana/k6:latest
  variables:
    BASE_URL: $STAGING_URL  # Défini dans CI/CD variables
    DEMO_EMAIL: $DEMO_EMAIL
    DEMO_PASSWORD: $DEMO_PASSWORD
    DEMO_API_TOKEN: $DEMO_API_TOKEN
    CLIENT_ID: $CLIENT_ID
    ENVIRONNEMENT: "staging"
  script:
    - cd loadtests
    - k6 run vitrine.js
    - k6 run api-publique.js
    - k6 run login.js
  rules:
    - if: $CI_PIPELINE_SOURCE == "pipeline" || $CI_COMMIT_BRANCH == "main"
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
      when: manual  # Optionnel sur MR
  artifacts:
    reports:
      performance: loadtests/*-results.json  # GitLab lit le JSON k6
    when: always
    expire_in: 30 days
```

### 6.3 Gate de déploiement (recommandé)

Ajouter une étape **obligatoire** dans le pipeline de déploiement :

```yaml
# Exemple GitHub Actions - déploiement production
deploy-production:
  needs: [load-test]  # Dépend du job load-test
  if: needs.load-test.result == 'success'
  environment: production
  # ... étapes de déploiement
```

> **Principle** : **Aucun déploiement en production sans tests de charge verts** sur l'environnement de recette/staging.

---

## 7. Dépannage courant

| Problème | Solution |
|----------|----------|
| `k6: command not found` | Installer k6 (Chocolatey, Docker, Homebrew) |
| `connect ECONNREFUSED` | Vérifier `BASE_URL`, que l'app tourne (`docker compose ps`) |
| Erreurs 401/403 API publique | Vérifier `DEMO_API_TOKEN`, `API_PUBLIQUE_CLE_PUBLIQUE`, `CLIENT_ID` |
| Erreurs 429 (rate limit) | Baisser VUs, ou ajuster limiteurs dans le code |
| p95 très élevé local | Normal si DB partagée, cold start Node. Tester sur staging. |
| `checks` < 100% | Regarder les checks qui échouent dans la sortie k6 (détail par tag) |
| Cookie `Secure` manquant | Définir `NODE_ENV=production` pour tests réalistes |

---

## 8. Maintenance des scripts

### 8.1 Ajouter un nouvel endpoint

1. Créer `loadtests/nouveau-endpoint.js` basé sur `vitrine.js` ou `api-publique.js`
2. Définir `options` avec VUs/durée/seuils appropriés
3. Ajouter script dans `loadtests/package.json` : `"k6:nouveau": "k6 run nouveau-endpoint.js"`
4. Ajouter dans `k6:all` si critique pour go-live
5. Documenter dans ce runbook (section seuils)

### 8.2 Mettre à jour les seuils

- Modifier `thresholds` dans le script `.js` concerné
- Valider sur staging avant de committer
- Noter le changement dans `CHANGELOG.md`

### 8.3 Nettoyage des résultats CI

Les artefacts JSON sont conservés 30 jours (configurable). Pour analyse long terme, exporter vers Grafana Cloud / InfluxDB :

```bash
k6 run --out influxdb=http://influxdb:8086/k6 vitrine.js
```

---

## 9. Références

- [Documentation k6](https://grafana.com/docs/k6/latest/)
- [Seuils k6](https://grafana.com/docs/k6/latest/using-k6/thresholds/)
- [Scénarios k6](https://grafana.com/docs/k6/latest/using-k6/scenarios/)
- [MidasERP - Architecture](README.md#architecture)
- [MidasERP - API Publique](docs/archive/specs/phase-2-spec-api-publique.md)

---

**Dernière mise à jour** : 2027-01-01
**Responsable** : Équipe DevOps/Sécurité (agent `devops-sec`)
**Révision** : À chaque release mineure ou changement d'infrastructure