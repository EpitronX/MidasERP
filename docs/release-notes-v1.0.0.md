# Notes de release — MidasERP v1.0.0

**Date :** 2027-01-01  
**Version :** 1.0.0 (SemVer)  
**Branche :** `main`  
**Statut :** Prêt pour livraison démo (CI verte ×8, QA validée sur HEAD committé)

> Release GitHub orientée utilisateur. Référence technique détaillée : `docs/rapport-livraison-v1.0.0.md`.

---

## 1. Highlights

1. **Architecture double déploiement (D24/D25)** — Un registre central (clients, abonnements, tarifs, licences) et **1 conteneur + 1 Postgres dédiés par client**. Isolation par infrastructure (aucun filtre `client_id` applicatif sur les tables métier). Communication registre ↔ client non bloquante avec repli cache/défaut (D13).

2. **Sécurité & RBAC deny-by-default** — Matrice d'autorisation centrale (rôle × table × droit) pour 6 rôles (`administrateur`, `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`). Session HMAC 12 h, CSP stricte à nonce + HSTS, headers sécurité (`X-Frame-Options: DENY`, exception `/widget`).

3. **Billetterie, paiements Stripe & anti-surreservation** — Vente/scan de billets (QR, caméra sur `/billets/scan`), checkout Stripe, webhook idempotent (`event.id`), contrôle de capacité avec gestion de surcapacité/liste d'attente.

4. **Grand Livre comptable immuable** — `audit_log` append-only (HMAC), trigger anti-UPDATE/DELETE, verrouillage optimiste `version`, écritures comptables traçables (prorata, migrations 0038/0040).

5. **API publique v1 sécurisée (Ed25519)** — Jetons Bearer signés Ed25519, scopes fermés `table:droit`, rate-limit, révocation synchronisée (fenêtre bornée), documentation OpenAPI 3.1 (`/api/public/docs`).

6. **SEPA pain.001/008 & Chorus Pro** — Génération XML ISO 20022 (XSD), envoi asynchrone (file Postgres + cron), réconciliation webhook, dégradation silencieuse si non configuré.

7. **Vitrine publique, widget & portail** — Pages publiques/vitrine, widget embarquable (`/widget`), traduction automatique DeepL (cron 3 h), questionnaires type Forms, portail adhérents/artistes, exports RGPD (art. 17/20).

8. **Package démo & opérations livrable** — Environnement démo isolé (`docker-compose.demo.yml`), seed démo sécurisé (mot de passe aléatoire ≥ 32 car., garde production), monitoring (Prometheus/Grafana/Alertmanager), tests de charge k6, drill de restauration documenté/scripté.

---

## 2. Installation rapide démo

> Prérequis : Docker Engine 24+ / Compose v2. Aucun `.env` secret réel requis pour la démo (placeholders). Ne **jamais** utiliser la démo sur des données de production.

```bash
# 1) Se placer dans le dépôt
cd MidasERP

# 2) Lancer la stack démo (build + db + migrate + app + seed + cron)
docker compose -f docker-compose.demo.yml up -d

# 3) Suivre le seed (mot de passe admin affiché UNE SEULE FOIS)
docker compose -f docker-compose.demo.yml logs -f seed-demo

# 4) Ouvrir l'application
# http://localhost:3000  (login: admin.demo@midaserp.local / mot de passe vu à l'étape 3)
```

Arrêt propre : `docker compose -f docker-compose.demo.yml down -v` (supprime les volumes démo). Voir `docs/guide-demo.md`.

---

## 3. Provisioning client VPS

> À exécuter sur le VPS (après déploiement du registre central et DNS prêt). La commande provisionne un conteneur + Postgres dédiés pour un client.

```bash
# Provisionner un client (sous-domaine + identifiant client)
./scripts/provisionner-client.sh <sous-domaine> <client-id>
```

Pré-requis : registre central déployé (`scripts/deploy-registre.sh`), DNS `<sous-domaine>.<domaine-racine>` pointant vers le VPS, secrets central-only injectés hors Compose. Référence : `docs/guide-livraison-demo.md` et `docs/runbook-deploiement-prod.md`.

---

## 4. Migrations 0000 → 0040

Chaîne Drizzle versionnée (`drizzle/NNNN_*.sql` + `drizzle/meta/`) — **additive uniquement**, jamais de modification rétroactive. Vérification : `npm run check:migrations`.

| Plage / ID | Contenu principal | Statut |
|------------|-------------------|--------|
| `0000` → `0032` | Socle métier (clients, abonnements, événements, billetterie, paiements, adhérents, budget, documents, contacts/RGPD, questionnaires, vitrine, chatter, comptabilité de base…) | Appliqué |
| `0033` | *(absent — réconcilié : journal idx 33, snapshot 0034 tracké, chaîne valide)* | Réconcilié |
| `0034` | Évolutions schéma métier (post-réconciliation) | Appliqué |
| `0035` | `rate_limit_counters` (limiteur Postgres multi-instance) | Appliqué |
| `0036` | `jetons_emis` / `jetons_revokes` (révocation API publique) | Appliqué |
| `0037` | Segments 5 cibles + seed 20 paliers tarifs idempotent (D18/D21/D22) | Appliqué |
| `0038` | Grand Livre immuable (`audit_log` append-only, trigger anti-mutation) | Appliqué |
| `0039` | Évolution schéma (journal/snapshot alignés) | Appliqué |
| `0040` | `ecritures_prorata` (traçabilité prorata, additive) | Appliqué |

**Total : 41 fichiers de migration (0000→0040, 0033 absent réconcilié).** Commandes : `npm run db:migrate` (appliquer) · `npm run db:generate` (générer après modif schéma) · `npm run db:seed` (paliers + compte Brevo).

---

## 5. Known limits

| # | Domaine | Limite connue | Mitigation / statut |
|---|---------|---------------|---------------------|
| 1 | **Clés réelles non testées** | Stripe, DeepL, Brevo, S3/age non branchés en réel | Vérifier en mode test avant go-live ; dégradation silencieuse si absents |
| 2 | **Pagination / recherche** | Absente sur certaines listes (événements, contacts, etc.) | Volume association OK ; backlog |
| 3 | **Tests d'intégration** | Couverture intégration limitée (Testcontainers amorcé, pas de parcours HTTP réel complet) | `src/integration/` à étendre ; E2E Playwright sur parcours critiques |
| 4 | **Rate-limit = Postgres** | `rate_limit_counters` (fail-open si DB indisponible) | Disponibilité priorisée ; comportement documenté |
| 5 | **Seed démo** | Crée un admin démo — **interdit en prod** sans `DEMO_AUTORISER_PRODUCTION=true` | Usage local/jetable uniquement ; mot de passe aléatoire ≥ 32 car. |
| 6 | **Secrets central-only hors Compose** | `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` absents de `docker-compose*.yml` | Injection hors Compose obligatoire (coffre/vars système) ; lacune documentée |
| 7 | **Source maps / observabilité prod** | Pas d'upload source maps (GlitchTip/Sentry) en prod | À ajouter en config CI ; monitoring déployable fourni |
| 8 | **Grilles 3 segments provisoires** | `auto_entrepreneur`, `comedy_club`, `autre` = réplique `association` | Validation métier opérateur requise avant commercialisation segmentée |

---

## 6. Checklist opérateur

### A. Pré-déploiement (registre & infra)
- [ ] DNS A/AAAA créés (`registre.<domaine>`, `unleash.<domaine>`, domaine racine) et propagés
- [ ] VPS prêt (Ubuntu 22.04/24.04, Docker 24+, Compose v2, ports 80/443 ouverts)
- [ ] `.env` racine + `infra/.env.registre` générés (secrets forts, `chmod 600`)
- [ ] Secrets central-only injectés hors Compose (`BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`) + `API_PUBLIQUE_CLE_PUBLIQUE` partagée registre/clients

### B. Déploiement & migrations
- [ ] Registre central déployé (`scripts/deploy-registre.sh` puis surcouche `infra/docker-compose.registre.yml`)
- [ ] Migrations appliquées (`npm run db:migrate`) — chaîne 0000→0040 OK (`npm run check:migrations`)
- [ ] Seed exécuté (`npm run db:seed`) — 20 paliers présents
- [ ] Premier admin créé (`npm run db:creer-admin`) — mot de passe ≥ 12 car.

### C. Vérifications fonctionnelles & sécurité
- [ ] Login admin OK + RBAC vérifié (rôle admin/gestionnaire)
- [ ] Webhook Stripe testé en mode test (idempotence `event.id`) avant toute clé live
- [ ] `/api/licence/verifier` répond ; repli D13 validé (registre indisponible simulé)
- [ ] Headers sécurité présents (CSP nonce, HSTS en HTTPS, `X-Frame-Options: DENY` sauf `/widget`)

### D. Données & exploitation
- [ ] Backups configurés + **drill de restauration réel exécuté** (`scripts/drill-restauration.mjs` / runbook) — un backup non restauré ne compte pas
- [ ] Monitoring déployé (`docker-compose.monitoring.yml`) + alertes actives
- [ ] Runbook déploiement/prod à jour (`docs/runbook-deploiement-prod.md`, `docs/guide-administration.md`)

### E. Go / No-Go
- [ ] Clés réelles (Stripe/Brevo/DeepL/S3) validées en environnement cible
- [ ] Grilles tarifaires 3 segments validées métier
- [ ] Plafonds SAV / quotas validés
- [ ] Smoke tests post-déploiement PASS (`scripts/smoke-tests.sh`) + tag `v1.0.0` posé

---

## 7. Artefacts de livraison

| # | Artefact | Emplacement / référence |
|---|----------|-------------------------|
| 1 | Image / build applicatif | Docker multi-target (`Dockerfile`, targets `migrator`/`cron`/`runner` standalone) |
| 2 | Stack démo isolée | `docker-compose.demo.yml` + `docs/guide-demo.md` |
| 3 | Stack registre / infra | `infra/docker-compose.registre.yml`, `infra/docker-compose.yml`, `scripts/deploy-registre.sh` |
| 4 | Provisioning client | `scripts/provisionner-client.sh`, `docker-compose.prod.yml` |
| 5 | Migrations DB versionnées | `drizzle/0000_*` → `drizzle/0040_*` + `drizzle/meta/` |
| 6 | Monitoring & alerting | `docker-compose.monitoring.yml`, `monitoring/`, `docs/runbooks/monitoring-deploiement.md` |
| 7 | Tests de charge & drill restauration | `loadtests/`, `docs/runbooks/load-testing.md`, `scripts/drill-restauration.mjs`, `docs/runbooks/backup-restore-test.md` |
| 8 | Documentation livraison/exploitation | `docs/rapport-livraison-v1.0.0.md`, `docs/guide-livraison-demo.md`, `docs/runbook-deploiement-prod.md`, `docs/formation/` |

---

## 8. Références croisées

| Document | Rôle |
|----------|------|
| `docs/rapport-livraison-v1.0.0.md` | Rapport de livraison consolidé (architecture, périmètre, QA, dette) |
| `docs/guide-livraison-demo.md` | Guide opérationnel unique (VPS, registre, provisioning, secrets) |
| `docs/guide-demo.md` | Runbook démo locale (parcours cliquables) |
| `docs/runbook-deploiement-prod.md` | Procédure de déploiement production chronométrée |
| `docs/guide-administration.md` | Administration & exploitation |
| `docs/livraison-checklist-operateur.md` | Checklist opérateur (validation humaine hors R18) |
| `CHANGELOG.md` | Historique des changements (`[1.0.0]`, `[1.1.0]`) |
| `docs/sav-modele-operatoire.md` | Modèle opérationnel SAV / quotas / SLA |

---

## Qualité (mesuré)

- **Tests :** 1628 tests, **1595 PASS** (suite unitaire Vitest, environnement `node`).
- **CI :** verte ×8 (lint → check:env → typecheck → test → build + intégrité/audit).
- **Migrations :** 0000 → 0040 (chaîne versionnée, `check:migrations` PASS).
- **Couverture (baseline 2026-12-31) :** 76,43 % statements / 71,34 % branches / 77,48 % lines.

> Les chiffres ci-dessus sont les chiffres de référence de la release. Pour le détail des limites et de la dette post-v1.0.0, voir `docs/rapport-livraison-v1.0.0.md` §5-§6.
