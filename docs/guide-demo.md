# Guide démo locale MidasERP — Runbook opérateur (≤ 3 clics par parcours)

> **Objectif** : Démarrer un environnement démo complet en ≤ 3 commandes, parcourir les 4 scénarios clés en ≤ 3 clics chacun, arrêter proprement.
> Aligné **R22 UX** : chemin le plus court (Happy Path), champs strictement nécessaires, validation inline, pas d'impasse.

---

## 1. Démarrage (≤ 3 commandes)

```bash
# 1. Cloner / se placer dans le dépôt
cd C:\projets\MidasERP

# 2. Lancer la stack démo (build + db + migrate + app + seed + cron)
docker compose -f docker-compose.demo.yml up -d

# 3. Suivre le seed (mot de passe admin affiché une seule fois)
docker compose -f docker-compose.demo.yml logs -f seed-demo
```

**Résultat** : Application accessible sur **http://localhost:3000**  
**Comptes créés** (même mot de passe pour tous, affiché dans les logs `seed-demo`) :

| Rôle | Email | Accès |
|------|-------|-------|
| Administrateur | `admin.demo@midaserp.local` | Tout |
| Gestionnaire | `gestion.demo@midaserp.local` | Événements, contacts, adhérents, billetterie |
| MC | `mc.demo@midaserp.local` | Lecture questionnaires, scan billets |
| Artiste | `artiste.demo@midaserp.local` | Espace artiste (`/mes-evenements`, `/mes-paiements`) |
| Pilotage | `pilotage.demo@midaserp.local` | KPI + stats questionnaires (`/pilotage`) |

> ⚠️ Le mot de passe est **généré aléatoirement (≥ 32 car.)** et affiché **une seule fois** à la fin des logs `seed-demo`. Le noter immédiatement.

---

## 2. Parcours cliquables (≤ 3 clics chacun)

### 2.1 Vitrine publique — Association, événements, billetterie
**Départ** : http://localhost:3000/vitrine

| Clic | Action | Résultat |
|------|--------|----------|
| 1 | Page d'accueil vitrine → **Voir les événements** | Liste événements publiés (dont « Soirée de démonstration ») |
| 2 | Carte événement → **Acheter un billet** | Formulaire billetterie (prix 15 €, source demo) |
| 3 | Valider → **Confirmation** | Billet créé, QR code affiché, email simulé |

> **Données seed** : 1 lieu (« Salle de démonstration »), 1 artiste, 1 événement dans 30 jours, 1 billet démo.

---

### 2.2 Inscription adhérent — Formulaire → Confirmation
**Départ** : http://localhost:3000/vitrine → **Devenir adhérent** (ou `/adherents/nouveau` connecté gestionnaire)

| Clic | Action | Résultat |
|------|--------|----------|
| 1 | Formulaire → Remplir (nom, email, téléphone) | Validation inline (email, téléphone FR) |
| 2 | Cocher **J'accepte de recevoir des emails** (RGPD) | Consentement enregistré |
| 3 | **Valider l'adhésion** | Adhérent créé, cotisation 2027 (20 €) générée, email de bienvenue simulé |

> **Données seed** : Contact « Camille Martin » pré-créé, cotisation 2027 payée.

---

### 2.3 Don — Formulaire → Remerciement
**Départ** : http://localhost:3000/vitrine → **Faire un don** (ou `/dons/nouveau`)

| Clic | Action | Résultat |
|------|--------|----------|
| 1 | Choisir montant (libre ou prédéfini 10/20/50 €) | Montant affiché, Stripe **mode test** (clé demo_placeholder) |
| 2 | Remplir identités (nom, email) | Validation inline |
| 3 | **Confirmer le don** | Paiement simulé réussi → Page remerciement + reçu PDF simulé |

> **Note** : `STRIPE_SECRET_KEY=demo_placeholder` → aucun vrai paiement, flux simulé.

---

### 2.4 Admin — Connexion + tableau de bord
**Départ** : http://localhost:3000/login

| Clic | Action | Résultat |
|------|--------|----------|
| 1 | Email : `admin.demo@midaserp.local` + **Mot de passe (logs seed-demo)** | Connexion → Redirection `/` (dashboard admin) |
| 2 | Barre navigation → **Événements** | Liste CRUD (créer, éditer, publier, billetterie) |
| 3 | **Contacts** / **Adhérents** / **Cotisations** | Accès direct aux modules de gestion |

> **Raccourcis** : `/evenements`, `/contacts`, `/adherents`, `/cotisations`, `/billets/scan`, `/pilotage`

---

## 3. Arrêt complet (réversible — volumes supprimés)

```bash
# Arrêt + suppression des volumes (db, uploads, WASM, documents, chatter)
docker compose -f docker-compose.demo.yml down -v
```

**Effet** : Retour à l'état initial — aucune donnée persistée. Prochain `up -d` recrée une base vierge + seed frais.

---

## 4. Données de démonstration (seed)

Le service `seed-demo` exécute dans l'ordre :

1. **`npm run db:seed`** — Grille tarifs (20 paliers : 5 segments × 4 paliers) + compte Brevo Essentiel
2. **`npm run db:seed-demo`** — Jeu de données représentatif :

| Entité | Échantillon |
|--------|-------------|
| Association (vitrine) | 1 page « Accueil » publiée, 1 page « Informations » publiée |
| Lieu | « Salle de démonstration (demo) » — 120 places |
| Artiste | « Artiste de démonstration » — auto-entrepreneur |
| Événement | « Soirée de démonstration (demo) » — dans 30 jours, statut *prévu* |
| Contact adhérent | « Camille Martin » — email validé, consentement emails |
| Adhérent | Adhésion aujourd'hui, cotisation 2027 (20 €) payée |
| Billet | 1 billet 15 € (source demo) pour l'événement + contact |
| Paiement artiste | Cachet 300 € pour l'événement |
| Mouvement trésorerie | Recette billetterie 45 € (entrée) |
| Comptes utilisateurs | 5 rôles (admin, gestionnaire, mc, artiste, pilotage) — même mot de passe |

> **Pages vitrine publiées** : accessibles sans authentification sur `/vitrine`, `/vitrine/evenements`, `/vitrine/informations`.

---

## 5. Dépannage rapide

| Symptôme | Cause probable | Action |
|----------|----------------|--------|
| `seed-demo` affiche « Seed de démonstration refusé » | `NODE_ENV=production` sans `DEMO_AUTORISER_PRODUCTION=true` | Vérifier `docker-compose.demo.yml` : `NODE_ENV=production` mais `DEMO_AUTORISER_PRODUCTION=false` (normal en démo, le seed tourne dans le conteneur `seed-demo` avec `NODE_ENV=development`) |
| Mot de passe admin non visible | Logs passés trop vite | `docker compose -f docker-compose.demo.yml logs seed-demo \| tail -20` |
| Page `/vitrine` vide | Pages non publiées | Seed crée des pages publiées ; vérifier `docker compose -f docker-compose.demo.yml logs seed-demo` |
| Erreur 500 sur `/billetterie/...` | Stripe non configuré | Normal en démo (`demo_placeholder`) — flux simulé, pas de vrai paiement |
| `db` unhealthy | Port 5432 déjà utilisé | `docker compose -f docker-compose.demo.yml down -v` puis relancer |

---

## 6. Variables d'environnement démo (référence)

| Variable | Valeur démo | Rôle |
|----------|-------------|------|
| `DEMO_MODE` | `true` | Active comportements démo (logs, seed) |
| `NEXT_PUBLIC_DEMO` | `true` | Expose badge « Mode démo » côté client |
| `DEMO_AUTORISER_PRODUCTION` | `false` | Bloque seed démo en prod (sécurité) |
| `STRIPE_WEBHOOK_SECRET` | `demo_placeholder` | Placeholder — pas de vrai webhook |
| `BREVO_QUOTA_CLE_INTERNE` | `demo_placeholder` | Placeholder — emails simulés |
| `API_PUBLIQUE_CLE_PUBLIQUE` | `demo_placeholder` | Placeholder — API publique inactive |
| `REGISTRE_URL` | `""` | Vide — repli non bloquant D13 |
| `CLIENT_ID` | `""` | Vide — pas de lien registre |

> Toutes les secrets réels sont remplacés par `demo_placeholder` — **aucune clé réelle n'est utilisée**.

---

## 7. Architecture démo (rappel)

```
┌─────────────────────────────────────────────────────────────┐
│                    demo-network (isolé)                     │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐        │
│  │   db    │◄─│ migrate │◄─│   app   │◄─│ seed-   │        │
│  │(Postgres)│  │(drizzle)│  │(Next.js)│  │ demo    │        │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘        │
│       │            │            │            │              │
│       ▼            ▼            ▼            ▼              │
│  demo_db_data  (volume)  demo_uploads_data  (volumes)      │
│  demo_documents_data      demo_chatter_data                │
│  demo_wasm_modules_data                                  │
└─────────────────────────────────────────────────────────────┘
```

- **Aucun lien** vers le réseau `web` (Traefik/Unleash/Registre)
- **Dégradation silencieuse** : toutes les intégrations externes (Stripe, Brevo, DeepL, MinIO, Sentry, OpenReplay, UniversalSign, WhatsApp) sont inactives mais ne font pas échouer l'app
- **Volumes nommés `demo_*`** : isolés des volumes prod (`db_data`, `uploads_data`, etc.)

---

## 8. Commandes utiles

```bash
# Statut services
docker compose -f docker-compose.demo.yml ps

# Logs app (temps réel)
docker compose -f docker-compose.demo.yml logs -f app

# Logs seed-demo (mot de passe admin)
docker compose -f docker-compose.demo.yml logs seed-demo

# Redémarrer app seulement (après modif code local — rebuild requis)
docker compose -f docker-compose.demo.yml up -d --build app

# Accès base (psql)
docker compose -f docker-compose.demo.yml exec db psql -U midaserp -d midaserp

# Nettoyage total (volumes + images buildées)
docker compose -f docker-compose.demo.yml down -v --rmi local
```

---

> **Dernière mise à jour** : 2027-01-01 — Aligné `docker-compose.demo.yml` + `seed-demo.ts` + charte UX R22.
> Ce guide est **vivant** : tout écart constaté lors d'une démo réelle doit y être reporté.