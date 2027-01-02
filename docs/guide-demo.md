# Guide de mise en service — Démo locale MidasERP

> **Objectif** : démarrer un environnement de démonstration complet, reproductible, sans clé réelle, et savoir quoi vérifier.
> **Public** : opérateur MIDAS (Windows / PowerShell).
> **Périmètre** : profil `docker-compose.demo.yml` (environnement isolé, données de démonstration). Ne pas utiliser en production.

Ce guide est aligné sur l'état réel du dépôt (compose, Dockerfile, seeds, env). Chaque commande est recopiée des fichiers sources du projet.

---

## 1. Prérequis

| Prérequis | Détail | Source |
|---|---|---|
| Docker + Docker Compose v2 | `docker compose ...` (plugin v2). Docker Desktop suffit sous Windows. | `docker-compose.demo.yml` (en-tête) |
| Port libre | `3000` sur l'hôte (mapping `3000:3000` du service `app`). `80/443` uniquement si vous placez un reverse-proxy TLS devant (voir §6). | `docker-compose.demo.yml` service `app` |
| RAM / disque (ordre de grandeur) | Stack : Postgres 17-alpine + app Next.js (standalone) + cron + job seed ponctuel. Prévoir ~2 Go RAM libres et ~2-3 Go disque (image Node 22-alpine + image Postgres + volumes). Le compose ne pose pas de `mem_limit` ; la consommation réelle dépend de Docker Desktop. | `docker-compose.demo.yml` (images/services) |
| Aucun secret réel requis | La démo fonctionne sans Stripe/Brevo/DeepL/VAPID/WhatsApp/Universign/registre (dégradation propre). | `docker-compose.demo.yml`, `src/lib/env.ts` |

> Réseau : la démo utilise un réseau bridge isolé `midaserp_demo_network` (`demo-network`). Il ne communique pas avec le réseau `web` du registre/Traefik.

---

## 2. Configuration de l'environnement

### 2.1 Fichier `.env` (optionnel pour la démo compose)

Le fichier `docker-compose.demo.yml` porte déjà toutes les variables nécessaires (valeurs de démo en dur). **Vous pouvez démarrer sans créer de `.env`** si vous utilisez uniquement ce compose.

Si vous voulez surcharger des valeurs, copiez le modèle :

```powershell
Copy-Item .env.example .env
```

Puis éditez `.env`. Référence des variables : `.env.example`.

### 2.2 Ce qui est déjà fourni (sûr pour la démo)

Valeurs de démo définies dans `docker-compose.demo.yml` :

- `SESSION_SECRET=demo-4f7c2a9b8d1e6c3f5a7b9d2e4f6a8c1b3d5e7f9` (secret démo >= 16 caractères, accepté par la validation env ; à remplacer par un secret fort pour tout déploiement réel). Source : `docker-compose.demo.yml` service `app` ; règle : `src/lib/env.ts` (`secret` min 16, pas de placeholder).
- `DATABASE_URL=postgres://midaserp:demo_password@db:5432/midaserp` (réseau Docker interne, non exposé).
- `DEMO_MODE="true"`, `NEXT_PUBLIC_DEMO="true"`, `DEMO_AUTORISER_PRODUCTION="false"`.
- Intégrations optionnelles positionnées à `""` (vide) — **ne pas mettre de placeholders non vides** : un placeholder non vide peut être interprété comme « configuré ». Les sentinelles connues (`demo_placeholder`, `changez-moi`, `xxx`, etc.) sont normalisées en `undefined` au démarrage (dégradation silencieuse), mais la convention démo est de laisser vide. Source : `docker-compose.demo.yml` (commentaire), `src/lib/env.ts` (`estSentinelleEnv`, `normaliserSentinellesProcessEnv`).

### 2.3 Ce qu'il faut fournir vs optionnel

| Variable / intégration | Obligatoire en démo locale ? | Comportement si absent / vide | Source |
|---|---|---|---|
| `DATABASE_URL`, `SESSION_SECRET` | Oui (déjà fournis par le compose démo) | Manquants/invalides en production => échec de démarrage explicite. | `src/lib/env.ts` (`VARIABLES_REQUISES`) |
| Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, ...) | Non | Dégradation propre : les endpoints checkout public renvoient `503` JSON `{"error":"Paiement non configuré (STRIPE_SECRET_KEY absent)"}` ; la génération de lien de paiement cotisation (admin) renvoie `500` JSON `{"error":"Le paiement en ligne n'est pas configuré (STRIPE_SECRET_KEY absent)."}`. Aucun crash. | `src/lib/stripe.ts`, `src/app/api/public/billetterie/[evenementId]/checkout/route.ts`, `src/app/api/public/dons/checkout/route.ts`, `src/app/api/cotisations/[id]/paiement/route.ts` |
| Brevo / email (`BREVO_*`) | Non | Envoi réel impossible ; dégradation silencieuse / fail-open tracé selon le flux (pas de crash). | `.env.example`, règle projet D13 |
| DeepL (`DEEPL_API_KEY`) | Non | Traduction vitrine/interface inactive (le cron sort sans rien faire). | `docker-compose.demo.yml` cron, `.env.example` |
| VAPID / push (`VAPID_*`) | Non | Notifications push inactives. | `.env.example` |
| WhatsApp / Universign | Non | Intégrations inactives. | `.env.example` |
| Registre (`REGISTRE_URL`, `CLIENT_ID`, `REGISTRE_SECRET`) | Non | Repli non bloquant (D13). Fonctions portfolio/registre simplement masquées. | `docker-compose.demo.yml`, `src/lib/registre-cache.ts` |
| Sentry / OpenReplay | Non | No-op / best-effort. | `docker-compose.demo.yml` |
| MinIO / S3 / sauvegarde | Non | Inactif sans configuration. | `.env.example`, `docker-compose.demo.yml` |

> En résumé : une démo « sans clés réelles » est utilisable pour la navigation, les CRUD, la consultation et le parcours vitrine/admin. Les encaissements réels et les intégrations externes ne le sont pas (comportement attendu).

---

## 3. Séquence de démarrage (exacte)

Sources : `docker-compose.demo.yml`, `Dockerfile`, `package.json`.

### 3.1 Démarrer (build + migration + seed + app)

```powershell
# Depuis la racine du dépôt
cd C:\projets\MidasERP

# Build et démarrage de la stack démo (db + migrate + seed-demo + app + cron)
docker compose -f docker-compose.demo.yml up -d --build
```

Ce que fait le compose (ordre réel) :
1. **`db`** (postgres:17-alpine) démarre ; healthcheck `pg_isready -U midaserp -d midaserp`.
2. **`migrate`** (target Docker `migrator`) attend `db` healthy, puis exécute : `npx --no-install tsx scripts/appliquer-migrations-autocommit.ts` (migrations Drizzle en autocommit). Redémarrage : `no` (job ponctuel). Source : `Dockerfile` cible `migrator`, `docker-compose.demo.yml` service `migrate`.
3. **`seed-demo`** (target Docker `cron`, contient `node_modules` + `src/` + `tsconfig.json`) attend la fin réussie de `migrate` (`service_completed_successfully`) puis exécute :
   ```sh
   npm run db:seed && npm run db:seed-demo
   ```
   - `db:seed` (`tsx src/db/seed.ts`) : grille des paliers tarifaires + compte Brevo Essentiel. **Note : idempotence non garantie (known issue / backlog).**
   - `db:seed-demo` (`tsx src/db/seed-demo.ts`) : comptes de démo + données représentatives. Rejouable sans doublon sur les comptes (mise à jour si existant) ; certaines données sont « si absent ».
   Redémarrage : `no`. Source : `docker-compose.demo.yml` service `seed-demo`.
4. **`app`** (target Docker `runner`, Next.js standalone) attend la fin réussie de `migrate`, puis démarre `node server.js` (PORT 3000, HOSTNAME 0.0.0.0). Healthcheck : `GET http://127.0.0.1:3000/api/health`. Source : `Dockerfile` cible `runner`, `docker-compose.demo.yml` service `app`.
5. **`cron`** (target Docker `cron`) attend la fin réussie de `migrate` et lance `crond` (traductions/purge/webhooks/etc. ; sans clés, les jobs optionnels sortent sans effet). Source : `Dockerfile` cible `cron`.

> **Important (timing)** : `app` et `seed-demo` dépendent tous deux de `migrate` (pas l'un de l'autre). Ils peuvent démarrer en parallèle : l'UI peut être accessible avant la fin du seed. Attendez la fin du seed avant de vous connecter (voir §3.2).

### 3.2 Suivre le seed (et récupérer le mot de passe)

```powershell
docker compose -f docker-compose.demo.yml logs -f seed-demo
```

Attendez la ligne de fin du seed (comptes créés/mis à jour + mot de passe affiché). Vous pouvez aussi vérifier l'état des services :

```powershell
docker compose -f docker-compose.demo.yml ps
```

### 3.3 Arrêt / redémarrage / reset

```powershell
# Arrêt (conserve les volumes/données)
docker compose -f docker-compose.demo.yml down

# Arrêt + suppression des volumes (reset complet des données)
docker compose -f docker-compose.demo.yml down -v

# Redémarrer l'app seule (après rebuild)
docker compose -f docker-compose.demo.yml up -d --build app

# Logs app en temps réel
docker compose -f docker-compose.demo.yml logs -f app
```

### 3.4 (Optionnel) Stack monitoring

Le monitoring est un **compose séparé** (`docker-compose.monitoring.yml`), prévu pour l'infra (réseau externe `midaserp_web` créé par `infra/docker-compose.yml`). Il n'est **pas** un overlay de la démo locale.

```powershell
# Prérequis : réseau midaserp_web existant (infra) + variables d'env monitoring (voir .env.example / en-tête du compose)
docker compose -f docker-compose.monitoring.yml up -d

# Arrêt
docker compose -f docker-compose.monitoring.yml down
```

Services (ports hôte par défaut) : Prometheus `9090`, Alertmanager `9093`, Grafana `3001` (mappé sur 3000 interne), node-exporter `9100`, postgres-exporter `9187`, cAdvisor `8080`, blackbox-exporter `9115`. Dashboards Grafana provisionnés (`midaserp-*` / `monitoring/grafana-provisioning/dashboards`). L'Alertmanager est fourni avec une configuration statique (pas d'alerting externe branché par défaut en démo). Source : `docker-compose.monitoring.yml`.

> Pour une démo locale simple (sans infra Traefik/registre), **n'utilisez pas** `docker-compose.monitoring.yml` : il attend le réseau externe `midaserp_web`.

---

## 4. Comptes de démonstration

Les comptes sont créés par `npm run db:seed-demo` (`src/db/seed-demo.ts`), à partir de `src/lib/donnees-demo.ts`.

### 4.1 Comptes (rôles)

| Rôle | Email | Nom (seed) |
|---|---|---|
| administrateur | `admin.demo@midaserp.local` | Alice Admin (demo) |
| gestionnaire | `gestion.demo@midaserp.local` | Gael Gestion (demo) |
| mc | `mc.demo@midaserp.local` | Mona MC (demo) |
| artiste | `artiste.demo@midaserp.local` | Artiste Demo |
| pilotage | `pilotage.demo@midaserp.local` | Paul Pilotage (demo) |

Source : `src/lib/donnees-demo.ts` (`PROFILS_DEMO`).

### 4.2 Mot de passe

Le mot de passe est déterminé par `src/db/seed-demo.ts` :

1. Si `DEMO_MOT_DE_PASSE` est défini (non vide) → utilisé (doit faire >= 12 caractères, `LONGUEUR_MIN_MOT_DE_PASSE`).
2. Sinon, si `NODE_ENV=production` **et** `DEMO_AUTORISER_PRODUCTION=true` (prod explicitement autorisée) → mot de passe fort **aléatoire** généré (affiché une fois dans les logs).
3. Sinon (cas de la démo locale via `docker-compose.demo.yml` : `NODE_ENV=development` dans le service `seed-demo`, `DEMO_AUTORISER_PRODUCTION=false`) → mot de passe **déterministe** : `DemoDebutante2027!` (`MOT_DE_PASSE_DEMO_DEFAUT`).

> **Démo locale (compose fourni)** : connectez-vous avec le mot de passe `DemoDebutante2027!` (sauf si vous avez surchargé `DEMO_MOT_DE_PASSE`). Le seed l'affiche aussi dans les logs (`docker compose -f docker-compose.demo.yml logs seed-demo`).

Pour forcer un mot de passe explicite :

```powershell
# Exemple (à lancer dans un contexte où les variables sont passées au service seed-demo)
# Soit en modifiant l'environnement du service seed-demo dans docker-compose.demo.yml :
#   DEMO_MOT_DE_PASSE: "VotreMotDePasseFort123!"
# puis relancer le job seed-demo.
docker compose -f docker-compose.demo.yml run --rm -e DEMO_MOT_DE_PASSE="VotreMotDePasseFort123!" seed-demo
```

### 4.3 Premier administrateur réel (hors démo / bootstrap)

Pour un environnement réel (pas le jeu de démo), créez le premier admin via le script dédié (pas d'inscription publique) :

```powershell
# Variables requises : ADMIN_EMAIL, ADMIN_MOT_DE_PASSE (>= 12 caractères), DATABASE_URL
$env:ADMIN_EMAIL="admin@exemple.fr"; $env:ADMIN_MOT_DE_PASSE="MotDePasseFort123!"; $env:DATABASE_URL="postgres://..."; npm run db:creer-admin
```

Source : `package.json` (`db:creer-admin` -> `tsx src/db/creer-administrateur.ts`), `AGENTS.md`. Rejouer la commande met à jour le mot de passe.

### 4.4 Données de démonstration créées

Le seed crée (si absents) : 1 lieu (« Salle de demonstration (demo) », 120 places), 1 artiste, 1 événement (« Soiree de demonstration (demo) », dans 30 jours, statut `prevu`), 1 contact adhérent (consentement email), 1 adhérent + cotisation année courante (20 EUR, payée), 1 billet (15 EUR), 1 paiement artiste (300 EUR, cachet), 1 mouvement de trésorerie (45 EUR). Source : `src/lib/donnees-demo.ts` (`construireJeuDemo`), `src/db/seed-demo.ts`.

> Les pages vitrine publiques ne sont pas toutes créées par `seed-demo.ts` (il crée les données métier ci-dessus). Le contenu vitrine dépend des pages/pages-publiques présentes en base.

---

## 5. Parcours de démo sans clés réelles (verdict post-fixes)

Constat basé sur les audits RSI6 (post-correctifs intégrés cités dans le contexte de mission) et vérifié contre le code.

### 5.1 Ce qui fonctionne (sans clés réelles)

- **Connexion** : `/login` avec un compte de §4.
- **Navigation / CRUD / consultation** : événements, contacts, adhérents, cotisations, billetterie, espace artiste/pilotage selon le rôle (données seedées).
- **Vitrine publique** : `/vitrine` (rendu dynamique, données DB). Le widget `/widget` est embarquable (iframe autorisée sur cette route uniquement ; voir `next.config.ts`).
- **Santé** : `GET /api/health` renvoie 200 (`{"statut":"ok"}`) quand la DB répond. Source : `src/app/api/health/route.ts`, `src/lib/sante.ts`.

### 5.2 Paiements (Stripe absent) — dégradation propre (pas de crash)

Sans `STRIPE_SECRET_KEY` (valeur vide dans le compose démo) :
- Checkout billetterie public (`POST /api/public/billetterie/[evenementId]/checkout`) : **503** JSON `{"error":"Paiement non configuré (STRIPE_SECRET_KEY absent)"}`. Source : `src/app/api/public/billetterie/[evenementId]/checkout/route.ts`.
- Checkout don public (`POST /api/public/dons/checkout`) : **503** JSON `{"error":"Paiement non configuré (STRIPE_SECRET_KEY absent)"}`. Source : `src/app/api/public/dons/checkout/route.ts`.
- Lien de paiement cotisation admin (`POST /api/cotisations/[id]/paiement`) : **500** JSON `{"error":"Le paiement en ligne n'est pas configuré (STRIPE_SECRET_KEY absent)."}` (message clair, code HTTP incohérent avec les routes publiques — connu, non bloquant pour la démo). Source : `src/app/api/cotisations/[id]/paiement/route.ts`.

**Conclusion** : pas de crash ; aucun encaissement réel possible sans clés Stripe (attendu).

### 5.3 Scan caméra / billets (`/billets/scan`) — contrainte HTTPS

- La page exige le droit `billets` en lecture (session). Source : `src/app/billets/scan/page.tsx`.
- Le scanner utilise `navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })`. Source : `src/app/billets/scan/scanner-billets.tsx`.
- **Contrainte navigateur** : `getUserMedia` requiert un **contexte sécurisé** = **HTTPS** ou **`localhost`**. Sur un hôte distant servi en HTTP (ex. `http://<IP-VPS>:3000`), la caméra sera refusée par le navigateur (le message UI affiché sera « Impossible d'accéder à la caméra... »).

**Comment faire une démo du scan caméra :**
- Option A (simple, local) : ouvrir `http://localhost:3000/billets/scan` sur la machine qui exécute Docker (localhost = contexte sécurisé) → OK.
- Option B (distant / VPS) : placer l'app derrière un reverse-proxy TLS (HTTPS) avec un vrai nom de domaine/certificat (ex. Traefik/infra du projet), puis accéder en `https://.../billets/scan`.

> Les en-têtes de sécurité autorisent la caméra uniquement sur `/billets/scan` (`Permissions-Policy: camera=(self)` sur cette route, `camera=()` ailleurs). Source : `next.config.ts`. `X-Frame-Options: DENY` partout sauf `/widget`.

### 5.4 Ce qui ne marche PAS sans configuration réelle

- Encaissement réel Stripe (checkout / webhook) — clés Stripe absentes.
- Envoi d'emails réel Brevo — clé absente.
- Traduction automatique (DeepL) — clé absente.
- Notifications web-push — clés VAPID absentes.
- WhatsApp / Universign / connecteurs prospection — absents.
- Synchronisation registre / portfolio distant — `REGISTRE_URL`/`CLIENT_ID` vides (repli local).

---

## 6. Vérifications post-démarrage

Checklist rapide (PowerShell) :

```powershell
# 1) Services up / healthy
docker compose -f docker-compose.demo.yml ps

# 2) Healthcheck applicatif (doit renvoyer 200 + {"statut":"ok"})
Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/health | Select-Object StatusCode, Content

# 3) Logs migration (doit être terminé sans erreur)
docker compose -f docker-compose.demo.yml logs migrate

# 4) Logs seed (doit afficher les comptes + le mot de passe démo)
docker compose -f docker-compose.demo.yml logs seed-demo

# 5) Logs app (pas d'erreur fatale au boot)
docker compose -f docker-compose.demo.yml logs --tail=100 app
```

Vérifications attendues :
- `migrate` : sortie avec code 0 (job terminé). `app`/`seed-demo` ne démarrent qu'après succès (`service_completed_successfully`).
- `db:seed` + `db:seed-demo` : lignes « Compte ... cree/mis a jour », puis « Seed de demonstration termine ».
- `/api/health` : HTTP 200, corps JSON avec `statut: "ok"` (et `base: "ok"`). Source : `src/lib/sante.ts`.
- Migrations présentes dans le dépôt : `drizzle/0000_...` à `drizzle/0042_ajoute_copilote_ia.sql` (vérifiable avec `Get-ChildItem drizzle -Filter *.sql`). Le migrateur applique la chaîne journalisée.

---

## 7. Dépannage (annexe rapide)

| Symptôme | Cause probable | Action |
|---|---|---|
| `app` ne devient pas healthy | Boot en erreur / DB pas prête | `docker compose -f docker-compose.demo.yml logs app` puis `logs migrate`. Vérifier que `migrate` est `exited 0`. |
| `seed-demo` affiche « Seed de demonstration refuse en production... » | Garde prod active | En démo compose, `seed-demo` tourne avec `NODE_ENV=development` et `DEMO_AUTORISER_PRODUCTION=false` (OK). Ne pas mettre `NODE_ENV=production` sans `DEMO_AUTORISER_PRODUCTION=true` explicite. Source : `src/lib/donnees-demo.ts`, `src/db/seed-demo.ts`. |
| Mot de passe démo oublié | Logs déjà passés | `docker compose -f docker-compose.demo.yml logs seed-demo` ; en démo locale par défaut c'est `DemoDebutante2027!`. Sinon relancer avec `DEMO_MOT_DE_PASSE` explicite. |
| Port 3000 déjà utilisé | Conflit port hôte | Changer le mapping `ports` du service `app` (ex. `"3001:3000"`) ou libérer le port, puis relancer. |
| Erreur npm ci / lockfile | Dépendance ajoutée sans lock (historique réparé) | Ne pas ajouter de dépendance sans mettre à jour `package-lock.json`. Rebuild : `docker compose -f docker-compose.demo.yml build --no-cache`. |
| Données incohérentes / reseed propre | État DB précédent | Reset complet : `docker compose -f docker-compose.demo.yml down -v` puis `up -d --build`. |
| Checkout Stripe renvoie 503/erreur JSON | Normal sans clé Stripe | Comportement attendu (dégradation propre). Configurer de vraies clés pour un test paiement réel. |
| Caméra refusée sur `/billets/scan` | Page ouverte en HTTP distant | Utiliser `http://localhost:3000/...` ou servir en HTTPS (reverse-proxy TLS). `getUserMedia` exige un contexte sécurisé. |
| Monitoring ne démarre pas | Réseau `midaserp_web` absent | Normal en démo locale : le compose monitoring dépend de l'infra (`infra/docker-compose.yml`). Ne pas l'utiliser standalone sans adapter les réseaux/variables. |

Pour les opérations plus détaillées (reset, relance ciblée, vérifications), voir `docs/runbook-demo-operations.md`.

---

## 8. Références (sources vérifiées)

- `docker-compose.demo.yml` (services, env, ports, volumes, healthchecks, séquence)
- `docker-compose.monitoring.yml` (stack monitoring optionnelle)
- `Dockerfile` (targets `migrator`, `runner`, `cron`)
- `package.json` (scripts `db:seed`, `db:seed-demo`, `db:creer-admin`, `db:migrate`)
- `src/db/seed-demo.ts` et `src/lib/donnees-demo.ts` (comptes, mot de passe, données)
- `src/lib/env.ts` (validation env, sentinelles placeholder, dégradation)
- `src/app/api/health/route.ts` (healthcheck)
- `src/app/api/public/billetterie/[evenementId]/checkout/route.ts`, `src/app/api/public/dons/checkout/route.ts`, `src/app/api/cotisations/[id]/paiement/route.ts` (dégradation Stripe)
- `src/app/billets/scan/scanner-billets.tsx`, `src/app/billets/scan/page.tsx`, `next.config.ts` (caméra / headers)
- `.env.example` (référence variables)

> Guide réécrit le 2027-01-02 (post-correctifs démo zéro erreur). À mettre à jour si le compose, les seeds ou les routes de santé/paiement évoluent.
