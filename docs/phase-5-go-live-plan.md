# Phase 5 — Plan de Go-Live (Mise en production)

## Objectif
Définir le planning précis, les rôles, les critères Go/No-Go, la communication et le plan de rollback pour la mise en production du registre central MidasERP et du premier conteneur client.

> **Prérequis** : Checklist pré-déploiement (`docs/phase-5-deployment-checklist.md`) validée à 100 %, sign-offs complets.

---

## 1. Planning Go-Live (J-7 à J+7)

| Jour | Activité | Responsable | Livrable / Critère de sortie |
|------|----------|-------------|------------------------------|
| **J-7** | **Préparation environnement production** | Infra / DevOps | VPS configuré, DNS propagé, SSL/TLS validé, monitoring/alertes actifs, secrets injectés |
| **J-7** | **Clone staging final + 3 cycles migration à blanc** | DB / Tech Lead | 3 migrations réussies sur clone, données intactes, `scripts/test-migration.ts` vert |
| **J-6** | **Build & push image Docker production** | CI/CD | Image `runner` taggée `v<version>-rc1`, scan vulnérabilités OK, taille < 500 Mo |
| **J-6** | **Déploiement staging (réplique prod)** | DevOps | `docker-compose.prod.yml` up sur staging, health checks verts, smoke tests passent |
| **J-5** | **Tests d'intégration complets sur staging** | QA / Tech Lead | `scripts/test-integration.ts` (dynamique) + `scripts/test-performance.ts` (P-001, P-003) verts |
| **J-4** | **UAT finale sur staging** | Utilisateurs clés + COORD1 | `docs/phase-4-uat-checklist.md` 100 % validé, PV de recette signé |
| **J-3** | **Correction anomalies non bloquantes + re-validation** | Équipe tech | Aucune anomalie bloquante restante, re-test ciblé OK |
| **J-2** | **Revue go-live (Go/No-Go meeting)** | COORD1 + Tous responsables | Checklist déploiement 100 %, sign-offs, décision **GO** consignée |
| **J-1** | **Gel code (code freeze)** | Équipe tech | Branche `phase-2-conception-design` taggée `v<version>-release`, pas de commit hors hotfix |
| **J-1** | **Préparation rollback** | DevOps | Image précédente taggée `v<version-1>-rollback`, procédure rollback validée < 5 min |
| **J-1** | **Communication pré-go-live** | COORD1 / Comms | Email/Slack clients : maintenance planifiée J 02:00–04:00, impact, contacts support |
| **J 02:00** | **DÉBUT FENÊTRE GO-LIVE** | DevOps + Tech Lead | Arrêt trafic (mode maintenance), snapshot DB, déploiement image `v<version>-release` |
| **J 02:15** | **Migrations production** | DB / Tech Lead | `npm run db:migrate` appliqué, `__drizzle_migrations` = journal, 0 erreur |
| **J 02:30** | **Démarrage application + health checks** | DevOps | `docker-compose.prod.yml up -d`, `/api/health` 200, logs clean |
| **J 02:45** | **Smoke tests critiques** | QA | Connexion admin, catalogue modules, création commande, API publique `/api/public/*` |
| **J 03:00** | **Ouverture trafic (DNS / Traefik)** | DevOps | Bascule DNS vers nouvelle instance, fin mode maintenance |
| **J 03:15** | **Monitoring intensif (30 min)** | DevOps + Tech Lead | 0 erreur 5xx, P95 < 200 ms, CPU/RAM normaux, alertes silencieuses |
| **J 04:00** | **FIN FENÊTRE GO-LIVE** | COORDI | Go-live validé, communication post-déploiement envoyée |
| **J+1** | **Hypercare J+1** | Équipe tech + Support | Surveillance accrue, traitement incidents prioritaires, rétroaction utilisateurs |
| **J+3** | **Revue post-go-live (Rex)** | COORD1 + Tous | Bilan : métriques, incidents, améliorations, clôture anomalies non bloquantes |
| **J+7** | **Clôture officielle** | COORD1 | Documentation mise à jour, runbooks validés, prochaine release planifiée |

> **Fenêtre de maintenance standard** : 02:00–04:00 UTC (configurable selon clientèle).
> **Durée max fenêtre** : 2 h. Au-delà → déclenchement rollback automatique.

---

## 2. Rôles & Responsabilités

| Rôle | Personne(s) | Responsabilités clés pendant go-live |
|------|-------------|--------------------------------------|
| **COORD1 (Pilotage)** | | Décision finale Go/No-Go, animation réunions, communication, escalade |
| **Tech Lead / Architecte** | | Validation technique, review migrations, arbitrage incidents critiques |
| **DevOps / Infra** | | Déploiement Docker, DNS/SSL, monitoring, rollback exécution |
| **DBA / Spécialiste DB** | | Migrations, snapshot, vérification intégrité, performance DB |
| **QA / Tests** | | Smoke tests, scripts intégration/performance, validation critères |
| **Support / On-call** | | Réception incidents utilisateurs, triage, communication clients |
| **Product Owner** | | Validation métier, priorisation anomalies post-go-live |
| **Responsable Sécurité** | | Validation secrets, headers, rate limiting, audit post-déploiement |

**Canal de communication go-live** : Canal Slack/Teams dédié `#go-live-<version>` + appel vidéo permanent pendant fenêtre.

---

## 3. Critères Go / No-Go

### Critères **GO** (tous obligatoires)

| # | Critère | Preuve |
|---|---------|--------|
| G-1 | Checklist pré-déploiement 100 % validée (`docs/phase-5-deployment-checklist.md`) | Sign-offs complets |
| G-2 | 3 cycles migration à blanc sur clone staging réussis | Rapports `scripts/test-migration.ts` |
| G-3 | Tests d'intégration dynamiques verts sur staging | `scripts/test-integration.ts` (dynamique) |
| G-4 | Tests performance cibles atteintes (P-001, P-003) | Rapport `scripts/test-performance.ts` |
| G-5 | UAT finale signée (PV de recette) | `docs/phase-4-uat-checklist.md` G-1 à G-4 conformes |
| G-6 | Image Docker `v<version>-release` buildée, scannée, pushée | Artefacts CI |
| G-7 | Rollback testé < 5 min sur staging | Chronométré, documenté |
| G-8 | Secrets production injectés, SSL/TLS valides, DNS propagé | Vérification manuelle + monitoring |
| G-9 | Équipe on-call briefée, runbooks accessibles | Checklist briefing |
| G-10 | Communication clients envoyée (J-1) | Copie email/notification |

### Critères **NO-GO** (un seul suffit)

| # | Critère | Action |
|---|---------|--------|
| NG-1 | Item bloquant sur checklist déploiement non résolu | Report go-live, corriger, reprogrammer |
| NG-2 | Échec migration sur clone staging (1 des 3 cycles) | Analyser, corriger migration, recommencer cycles |
| NG-3 | Test intégration/performance rouge sur staging | Debug, fix, re-valider complète |
| NG-4 | Anomalie bloquante UAT non corrigée | Retour développement, nouveau cycle UAT |
| NG-5 | Image Docker non conforme (vulnérabilité high, taille, build fail) | Rebuild, re-scan |
| NG-6 | Rollback > 5 min ou échoue sur staging | Revoir procédure, infrastructure |
| NG-7 | Secrets manquants, SSL invalide, DNS non propagé | Résoudre infra, reprogrammer |
| NG-8 | Indisponibilité équipe critique (maladie, urgence) | Reprogrammer si rôle non remplaçable |
| NG-9 | Incident majeur en cours sur prod (si màj existante) | Résoudre d'abord, puis go-live |

**Décision** : Consignée par écrit dans canal go-live + email, signée COORD1 + Tech Lead.

---

## 4. Plan de Communication

| Moment | Canal | Destinataires | Contenu clé | Responsable |
|--------|-------|---------------|-------------|-------------|
| **J-7** | Email + Slack | Clients, support, direction | Planning maintenance J 02:00–04:00, impact (indisponibilité ~2 h), contacts urgence | COORD1 |
| **J-1** | Email + Slack | Clients, support | Rappel maintenance, confirmation fenêtre, lien statuspage | COORD1 |
| **J 02:00** | Slack `#go-live` + Statuspage | Équipe interne | **DÉBUT** fenêtre, mode maintenance activé | DevOps |
| **J 02:30** | Slack `#go-live` | Équipe interne | Migrations OK, app démarrée, smoke tests en cours | Tech Lead |
| **J 03:00** | Slack `#go-live` + Statuspage | Équipe interne + clients | **OUVERTURE** trafic, go-live validé (ou rollback déclenché) | COORD1 |
| **J 04:00** | Email + Slack + Statuspage | Clients, support, direction | **FIN** go-live, résumé, prochaines étapes, contact support | COORD1 |
| **J+1** | Slack `#go-live` | Équipe interne | Bilan hypercare, incidents traités, métriques | Tech Lead |
| **J+3** | Email + Réunion | Tous stakeholders | Rex post-go-live, actions d'amélioration, planning vNext | COORD1 |

**Statuspage** : Page de statut publique (ex. `status.midaserp.io`) mise à jour en temps réel.

---

## 5. Plan de Rollback

### 5.1 Critères de déclenchement rollback

| # | Critère | Seuil | Détection |
|---|---------|-------|-----------|
| R-1 | Taux d'erreur 5xx | > 1 % sur 5 min | Monitoring (Prometheus/Grafana alert) |
| R-2 | Latence P95 | > 500 ms sur 5 min | Monitoring |
| R-3 | Health check `/api/health` | 3 échecs consécutifs (30 s) | Load balancer / monitoring |
| R-4 | Migration échouée ou partielle | `__drizzle_migrations` ≠ journal | Script migration + vérification manuelle |
| R-5 | Fonctionnalité critique cassée | Connexion, catalogue, commande, API publique | Smoke tests + signalement utilisateur |
| R-6 | Perte de données / corruption | Toute anomalie DB détectée | DBA + audit log |
| R-7 | Sécurité | Brèche, secret exposé, CVE critique exploitée | Alerte sécurité + scan |

**Décision rollback** : COORD1 + Tech Lead (conjointement), **< 5 min** après détection critère.

### 5.2 Procédure de rollback (cible < 5 min)

```bash
# 1. Bascule DNS / Traefik vers instance précédente (si blue/green)
#    OU arrêt conteneurs nouveaux
docker compose -f docker-compose.prod.yml down

# 2. Restauration image précédente (taggée v<version-1>-rollback)
docker compose -f docker-compose.prod.yml up -d

# 3. Si migration appliquée : rollback DB (snapshot pré-go-live)
#    ATTENTION : perte données depuis snapshot — décision COORD1 + DBA uniquement
pg_restore -d midaserp_prod /backups/pre-go-live-<timestamp>.dump

# 4. Vérification health check
curl -f https://registre.midaserp.io/api/health

# 5. Smoke tests critiques (connexion, catalogue, commande)
# 6. Communication rollback (canal go-live + statuspage + email clients)
```

### 5.3 Temps maximum autorisé

| Phase | Temps max |
|-------|-----------|
| Détection → décision | 5 min |
| Exécution rollback infra (Docker/DNS) | 3 min |
| Rollback DB (si nécessaire) | 10 min (snapshot) |
| **Total cible** | **< 10 min** (sans rollback DB), **< 20 min** (avec rollback DB) |

> Si rollback DB nécessaire → communication clients : « Maintenance prolongée, retour version précédente, données depuis 02:00 restaurées. »

### 5.4 Post-rollback

1. **Analyse cause racine** (RCA) dans les 24 h — blameless post-mortem.
2. **Correction** + nouveau cycle validation complet (checklist, tests, UAT si régression métier).
3. **Reprogrammation** go-live (minimum J+2 après correction déployée sur staging).
4. **Communication** clients : nouvel créneau, excuse, transparence.

---

## 6. Checklist Go-Live (Exécution jour J)

| # | Action | Responsable | Heure cible | Validé (✓) | Heure réelle |
|---|--------|-------------|-------------|------------|--------------|
| 1 | Activation mode maintenance (Traefik / page statique) | DevOps | 02:00 | | |
| 2 | Snapshot DB production (`pg_dump` + WAL) | DBA | 02:02 | | |
| 3 | Arrêt conteneurs actuels | DevOps | 02:05 | | |
| 4 | Déploiement image `v<version>-release` | DevOps | 02:07 | | |
| 5 | Application migrations (`npm run db:migrate`) | DBA | 02:15 | | |
| 6 | Vérification `__drizzle_migrations` = journal | DBA | 02:20 | | |
| 7 | Démarrage conteneurs (`docker compose up -d`) | DevOps | 02:22 | | |
| 8 | Health check `/api/health` 200 | DevOps | 02:25 | | |
| 9 | Smoke test : connexion admin | QA | 02:27 | | |
| 10 | Smoke test : catalogue modules public | QA | 02:28 | | |
| 11 | Smoke test : création commande test | QA | 02:29 | | |
| 12 | Smoke test : API publique `/api/public/modules` | QA | 02:30 | | |
| 13 | Bascule DNS / Traefik vers nouvelle instance | DevOps | 03:00 | | |
| 14 | Vérification monitoring : 0 erreur 5xx, P95 < 200 ms | DevOps | 03:15 | | |
| 15 | Communication ouverture trafic (Slack + Statuspage) | COORD1 | 03:15 | | |
| 16 | Surveillance intensive 30 min | Équipe | 03:15–03:45 | | |
| 17 | Communication fin go-live (email + Statuspage) | COORD1 | 04:00 | | |

---

## 7. Contacts d'urgence

| Rôle | Nom | Téléphone | Email | Disponibilité go-live |
|------|-----|-----------|-------|----------------------|
| COORD1 | | | | J-1 à J+1 H24 |
| Tech Lead | | | | J 01:30–04:30 |
| DevOps | | | | J 01:30–04:30 |
| DBA | | | | J 01:30–04:30 |
| Support L1 | | | | J+1 08:00–20:00 |
| Direction | | | | Sur escalade |

---

## 8. Références

- `docs/phase-5-deployment-checklist.md` — Checklist pré-déploiement (porte d'entrée go-live)
- `docs/phase-4-uat-checklist.md` — PV de recette utilisateur
- `docs/phase-4-migration-tests.md` — Garde-fous 3 cycles à blanc
- `docs/phase-4-tests-integration-plan.md` — Scénarios S-001…S-005
- `docs/phase-4-tests-performance-plan.md` — Cibles P95 < 200 ms
- `README.md` — Décisions D12–D25, architecture
- `AGENTS.md` — Conventions, commandes, architecture
- `scripts/provisionner-client.sh` — Provisionnement conteneur client
- `docker-compose.prod.yml` — Topologie production