# Assistance à distance — Accès équipe MIDAS aux instances clientes

> **Public** : équipe MIDAS (support `editeur`, DevOps, DBA, COORD1).
> **Objectif** : Cadrer comment l'équipe MIDAS accède, diagnostique et assiste une instance cliente **sans compromettre la sécurité ni l'isolation**.
> **Sources** : `README.md` (D24/D25 isolation par infra), `docs/runbook-deploiement-prod.md`, `docs/runbooks/backup-restore.md`, `docs/runbooks/rollback.md`, `docs/runbooks/secret-rotation.md`, `docs/alerting-runbook.md`, `docs/on-call.md`, `docs/sav-modele-operatoire.md`, `.env.example` (secret `SAV_S2S_CLE_INTERNE`).

---

## 1. Principes fondamentaux

| Principe | Application |
|----------|-------------|
| **Isolation par infrastructure** | Un conteneur + une base Postgres **dédiés par client** (D24/D25). Aucun filtre `client_id` applicatif — l'isolation est physique (conteneurs, volumes, bases séparés). |
| **Accès minimal & tracé** | Toute intervention est journalisée (canal `#incident`, ticket SAV associé, `audit_log` immuable côté registre). |
| **Consentement client** | **Accès live (shell, DB, logs temps réel) = accord explicite du client** (ticket SAV validé ou email tracé). Pas d'accès « silencieux ». |
| **Aucun secret dans les tickets** | Mots de passe, clés API, tokens, `SESSION_SECRET`, `DB_PASSWORD`, `API_PUBLIQUE_CLE_PRIVEE`… **jamais** écrits dans un ticket, email, Slack. |
| **Dégradation silencieuse respectée** | Si un service optionnel (Brevo, DeepL, Stripe, MinIO, Unleash, registre) est injoignable : on ne force pas, on note l'absence et on travaille en mode dégradé. |

---

## 2. Accès au registre central (côté éditeur)

### 2.1 VPN / SSH (documenté par l'ops — **pas de secrets ici**)

- **VPN** : WireGuard / Tailscale / OpenVPN vers le VPS (configuration gérée par l'équipe infra, hors périmètre de ce doc).
- **SSH** : Clé ED25519 par opérateur, gérée par l'ops (pas de mot de passe). `AllowUsers` restreint.
- **Bastion** : Accès unique via hôte bastion → puis `docker compose` sur les projets.

> ⚠️ **Ce document ne contient AUCUN secret, IP, identifiant, clé**. Les procédures d'accès VPN/SSH sont tenues à jour par l'équipe ops dans leur coffre / documentation interne.

### 2.2 S2S SAV (registre → registres)

- **Secret** : `SAV_S2S_CLE_INTERNE` (**registre only**, jamais sur conteneurs clients).
- **Usage** : En-tête `x-cle-interne` sur les appels `/api/sav/*` (création ticket, lecture globale, réponse, stats).
- **Vérification** : Comparaison **timing-safe** (constante) —防侧信道攻击.
- **Rotation** : Trimestrielle (90 j) — `docs/runbooks/secret-rotation.md` §5 (clés internes partagées).

---

## 3. Accès au conteneur client (diagnostic & intervention)

### 3.1 Shell conteneur (Docker exec)

```bash
# Sur le VPS, dans le répertoire du projet client
cd /opt/midaserp

# Shell applicatif (utilisateur node, UID 1000)
docker compose -p client-<sous-domaine> exec app sh

# Shell root (si nécessaire, ex. permissions volumes)
docker compose -p client-<sous-domaine> exec -u root app sh
```

**Règles** :
- Toujours via ticket SAV référencé (ex. `#1234`).
- Commandes non destructives en priorité (`ls`, `cat`, `grep`, `ps`).
- Toute modification fichier (`vi`, `sed`, `chown`) = accord client + traçabilité.

### 3.2 Accès base de données (Postgres dédiée)

```bash
# psql direct dans le conteneur DB
docker compose -p client-<sous-domaine> exec -T db psql -U midaserp -d midaserp

# Exemple requêtes courantes
SELECT * FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 10;
SELECT count(*) FROM evenements WHERE archive=false;
SELECT * FROM utilisateurs WHERE role='administrateur' AND actif=true;
```

**Rappel architecture** : **Jamais de filtre `client_id` applicatif** — la base ne contient **que** les données de ce client. L'isolation est garantie par l'infrastructure (un conteneur DB par client).

> ⚠️ **Ne jamais** tenter de requêter « tous les clients » depuis une base client — cela n'existe pas. La vue globale est **uniquement** sur le registre central (tables `clients`, `abonnements`, `tickets`, `deploiements`…).

### 3.3 Consultation logs

```bash
# Logs applicatifs (stdout/stderr)
docker compose -p client-<sous-domaine> logs --tail=200 app
docker compose -p client-<sous-domaine> logs --tail=200 migrate
docker compose -p client-<sous-domaine> logs --tail=200 cron
docker compose -p client-<sous-domaine> logs --tail=200 sauvegarde

# Logs Traefik (routage, ACME) — projet infra
docker compose -p midaserp-infra logs --tail=100 traefik
```

**Corrélation** : Horodatage UTC + `CLIENT_ID` + trace ID si disponible (Sentry/OpenReplay).

### 3.4 Relance cron / tâches planifiées

| Tâche | Service | Relance manuelle | Fréquence normale |
|-------|---------|------------------|-------------------|
| Traduction vitrine | `cron` | `docker compose -p client-<s> run --rm cron npx tsx src/scripts/traduire-vitrine.ts` | Quotidien 03:00 |
| Purge données temp. | `cron` | `docker compose -p client-<s> run --rm cron npm run hygiene:purger` | Dimanche 04:00 |
| Dispatch webhooks | `cron` | `docker compose -p client-<s> run --rm cron npx tsx src/scripts/dispatcher-webhooks.ts` | Selon config |
| Sauvegarde chiffrée | `sauvegarde` | `docker compose -p client-<s> run --rm sauvegarde` | Quotidien 02:00 |

> **Dégradation silencieuse** : si `DEEPL_API_KEY` absent, traduction sort sans erreur — **ne pas ouvrir d'incident pour ça** (`docs/alerting-runbook.md` §3.5).

### 3.5 Restauration sauvegarde (urgence)

Voir procédure complète : `docs/runbooks/backup-restore.md` §4 + `docs/runbooks/rollback.md` §2.

**Résumé urgence (< 20 min, décision COORD1 + DBA)** :

```bash
# 1) Snapshot pré-incident existe (pris en début de fenêtre)
# 2) Arrêt app
docker compose -p client-<s> stop app migrate

# 3) Restauration base (depuis dump S3 déchiffré avec clé privée age du coffre)
docker compose -p client-<s> exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists < /tmp/base.dump

# 4) Restauration fichiers (volumes)
docker compose -p client-<s> exec -T app tar -xzf /tmp/fichiers.tar.gz -C /app

# 5) Redémarrage image J-1 (tag rollback) + health + smoke tests
REGISTRE_TAG=rollback docker compose -p client-<s> up -d --no-build
curl -fsS https://<sous-domaine>.<racine>/api/health
./scripts/smoke-tests.sh https://<racine> --client <sous-domaine>
```

**Perte** : Écritures depuis le snapshot (RPO ≤ 24 h). Fichiers uploadés après snapshot **restent** sur le volume (réimporter ou purger manuellement).

---

## 4. Procédures courantes (check-lists)

### 4.1 Diagnostic santé instance (15 min)

- [ ] `curl -fsS https://<sous-domaine>.<racine>/api/health` → `{"statut":"ok"}`
- [ ] `docker compose -p client-<s> ps` : tous services `healthy` / `exited (0)`
- [ ] `docker stats --no-stream` : CPU/RAM normaux, pas d'OOM
- [ ] `df -h /var/lib/docker` : disque < 80 %
- [ ] Logs `app` 10 min : 0 erreur 5xx, pas d'exception non gérée
- [ ] `scripts/smoke-tests.sh https://<racine> --client <sous-domaine>` : 0 échec
- [ ] Sauvegarde dernière < 26 h (dashboard ou `docker compose logs sauvegarde`)

### 4.2 Incident « quota dépassé » (Brevo, pages, contacts, SAV)

- [ ] Identifier le quota concerné (variable d'env + table `paliers_tarifs` / `abonnements`)
- [ ] Vérifier usage réel (`brevo_usage_client`, `brevo_usage_compte`, comptage pages/contacts)
- [ ] Notifier client : message explicite + proposition upgrade (pas de file d'attente silencieuse)
- [ ] Si upgrade décidé : modification `abonnements.palier` dans registre → redémarrage `app` client

### 4.3 Incident « licence / option portfolio »

- [ ] `curl -H "x-cle-interne: $REGISTRE_SECRET" "https://registre.<racine>/api/licence/verifier?clientId=<CLIENT_ID>"`
- [ ] Vérifier cache 5 min (`src/lib/vitrine-portfolio.ts`) → recharger si doute
- [ ] Repli `VITRINE_PORTFOLIO_ACTIVE` (variable locale) si registre indisponible
- [ ] Contrôler `options_abonnement` (ligne active `portfolio_vitrine`)

---

## 5. Règles d'or (non négociables)

| Règle | Explication |
|-------|-------------|
| **🚫 Aucun secret dans les tickets** | Ni `DB_PASSWORD`, ni `SESSION_SECRET`, ni clés API (Brevo, Stripe, DeepL, UniversalSign, WhatsApp, VAPID, `API_PUBLIQUE_CLE_PRIVEE`, `CLES_API_CLE_INTERNE`, `REGISTRE_SECRET`, `SAV_S2S_CLE_INTERNE`, `SAUVEGARDE_AGE_CLE_PUBLIQUE`, `SAUVEGARDE_S3_*`, `MINIO_*`, `CONNECTEURS_PROSPECTION_CLE`, `UNLEASH_API_TOKEN`). Placeholders seulement : `<db-password>`, `<secret>`, `***`. |
| **📝 Traçabilité obligatoire** | Toute action sur conteneur client = ticket SAV # + canal `#incident` + horodatage UTC + opérateur. `audit_log` immuable (trigger `audit_log_immuable`) côté registre pour les actions registre. |
| **🤝 Consentement client pour accès live** | Shell `docker exec`, `psql` temps réel, `tail -f` logs = accord explicite (ticket validé ou email). Exception : urgence P1 données menacées → COORD1 + DBA décision conjointe, client informé **immédiatement après**. |
| **🔒 Isolation respectée** | Ne jamais tenter d'accéder à un autre conteneur/client depuis celui-ci. Vue globale = registre central uniquement. |
| **🔄 Dégradation silencieuse = normale** | Registre injoignable, Unleash down, Brevo/DeepL/Stripe sans clés : **pas d'incident**. On note, on travaille en mode local, on rétablit quand le service revient. |
| **🧹 Nettoyage post-intervention** | Fichiers temporaires créés → supprimés. `chown` volumes WASM si UID changé (`docs/runbooks/scaling.md` §7). Aucune modification `.env` sans rotation secrète correspondante (`docs/runbooks/secret-rotation.md`). |

---

## 6. Références croisées

| Document | Usage |
|----------|-------|
| `docs/sav-modele-operatoire.md` | Modèle SAV complet (triage, SLA, quotas, escalade) |
| `docs/runbook-deploiement-prod.md` | Provisionnement, secrets, smoke tests, rollback |
| `docs/runbooks/backup-restore.md` | Sauvegarde/Restauration (RPO/RTO, test mensuel) |
| `docs/runbooks/rollback.md` | Rollback infra < 5 min / DB < 20 min |
| `docs/runbooks/secret-rotation.md` | Calendrier & procédures rotation (dont `SAV_S2S_CLE_INTERNE`) |
| `docs/runbooks/scaling.md` | Ajout client, dimensionnement VPS, Traefik auto-découverte |
| `docs/alerting-runbook.md` | Diagnostic alertes P1/P2/P3, escalade |
| `docs/on-call.md` | Rôles astreinte, contacts, communication |
| `docs/upgrade-process.md` | Fenêtres maintenance, migrations additives, validation |
| `README.md` | Architecture D13/D24/D25, quotas, limites connues |
| `AGENTS.md` | Conventions, matrice RBAC, commandes |

---

## 7. Points « en cours d'ajout par agent parallèle »

| Sujet | Statut | Impact assistance |
|-------|--------|-------------------|
| Secret `SAV_S2S_CLE_INTERNE` | **Implémenté** (registre only, header `x-cle-interne` timing-safe) | Auth S2S registre pour `/api/sav/*`, 503 si clé absente, 401 si invalide |
| Pages `/sav` rôle `editeur` | **Implémenté** | Interface équipe MIDAS (RBAC matrice, UI triage/réponse), fuite inter-clients fermée |
| Renouvellement / réactivation licence | **Implémenté** (cron 5h, POST `/api/abonnements/[id]/reactiver`, prorata) | Comportement `/api/licence/verifier` documenté : expiration + renouvellement auto + alertes J-7/J-1 |
| Auto-fermeture tickets SAV (7 j) | Non implémentée | Cron à ajouter, impact clôture assistance |
| Quota SAV plafond NULL (Custom) | **Comportement implémenté** | Plafond négocié par abonnement (`plafond_tickets_sav_negocie`), quota « à négocier » si NULL — custom |

---

*Dernière mise à jour : 31/12/2026 — basé sur `phase-2-conception-design`. Ce guide est vivant : toute intervention réelle doit enrichir les procédures ci-dessus.*