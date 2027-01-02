# Guide d'administration d'une instance MidasERP

> **Public** : administrateurs d'instance client, équipe MIDAS (support, édition).
> **Périmètre** : opérations courantes sur un conteneur client déployé (pas le registre central — voir `docs/runbook-deploiement-prod.md`).
> **Sources** : `README.md` (D12–D25, quotas, architecture), `.env.example`, `docs/runbook-deploiement-prod.md`, `docs/upgrade-process.md`, `docs/phase-5-deployment-checklist.md`, `AGENTS.md`.

---

## 1. Prérequis & accès

| Composant | Détail |
|-----------|--------|
| **Conteneur client** | Un conteneur Docker + une base Postgres dédiée par client (isolation par infrastructure, D24/D25). Aucun filtre `client_id` applicatif. |
| **Registre central** | Service partagé (clients, abonnements, tarifs, clés API, tickets SAV, store, communauté). Accessible via `REGISTRE_URL` + `CLIENT_ID` depuis le conteneur. |
| **Accès admin** | Interface web : `https://<sous-domaine>.midaserp.com` (rôle `administrateur` requis). CLI : `docker exec` sur le VPS (voir §10). |
| **Variables critiques** | `DATABASE_URL`, `SESSION_SECRET`, `REGISTRE_URL`, `CLIENT_ID`, `CLES_API_CLE_INTERNE`, `API_PUBLIQUE_CLE_PUBLIQUE`, `REGISTRE_SECRET`, quotas par palier (injectés par `scripts/provisionner-client.sh`). |

> ⚠️ **Secrets central-only** (`BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`) : **jamais** sur un conteneur client. Injectés hors Compose sur le registre uniquement (lacune connue, `README.md` § « Lacune préexistante »).

---

## 2. Gestion des utilisateurs & rôles

### 2.1 Rôles disponibles

| Rôle | Droits (matrice `src/lib/autorisation.ts`) | Particularités |
|------|--------------------------------------------|----------------|
| `administrateur` | Lecture/écriture/suppression sur toutes les tables métier | Gestion utilisateurs, paramètres globaux, API publique |
| `gestionnaire` | Lecture/écriture sur tables métier (événements, contacts, billets, paiements…) | Pas de gestion utilisateurs ni rôles |
| `mc` | Lecture seule sur tables métier | "Membre du comité" — visibilité sans modification |
| `artiste` | **Aucun droit table-wide** — accès scopé par ligne via `utilisateurs.artiste_id` | `/api/moi/evenements`, `/api/moi/paiements` + pages `/mes-evenements`, `/mes-paiements` |
| `pilotage` | Lecture seule : KPI événements, trésorerie, stats questionnaires | Aucun autre accès ERP |
| `editeur` | Équipe MIDAS uniquement — **non assignable via UI** (`utilisateurSchema` l'exclut) | Créé hors application : `npm run db:creer-editeur` |

### 2.2 Création / modification

- **Interface** : page « Utilisateurs » (administrateur uniquement) — création, rôle, mot de passe, activation/désactivation.
- **CLI (premier admin)** :
  ```bash
  ADMIN_EMAIL=admin@client.fr ADMIN_MOT_DE_PASSE="≥12 caractères" \
    DATABASE_URL=postgres://... npm run db:creer-admin
  ```
  Rejouer = mise à jour du mot de passe.
- **Équipe MIDAS (`editeur`)** :
  ```bash
  EDITEUR_EMAIL=... EDITEUR_MOT_DE_PASSE=... npm run db:creer-editeur
  ```
- **Artiste** : renseigner `artiste_id` sur le compte utilisateur (jointure vers table `artistes`).

### 2.3 Protections

- **Dernier administrateur** : impossible de supprimer ou désactiver le dernier `administrateur` actif (garde-fou côté API).
- **Session** : cookie HMAC 12 h (`SameSite=Lax`, `Secure` en prod, `HttpOnly`) — rotation `SESSION_SECRET` invalide toutes les sessions (voir `docs/runbooks/secret-rotation.md` §2).

---

## 3. Paliers tarifaires & changement de palier

### 3.1 Grille (seedée via `npm run db:seed`)

| Palier | Association (≤ 81 k€ CA/an) | PME / Assoc. > 81 k€ | Quotas clés (Essentiel) |
|--------|-----------------------------|----------------------|-------------------------|
| `decouverte` | 0 € | 0 € | 3 pages publiques, 1 photo/page, 1 Mo, expiration 365 j, **pas** d'envoi Brevo |
| `essentiel` | 29 €/mois (≈ 10 mois facturés sur 12 en annuel) | 49 €/mois | Brevo 20/jour + 150 contacts, pages 3/1Mo/1 photo/365j |
| `pro` | 39 €/mois | 65 €/mois | Compte Brevo payant dédié (`comptes_brevo`), pas de limite annuaire (`PLAFOND_CONTACTS_EMAIL` absent = illimité) |
| `custom` | Négocié | Négocié | BYOK Brevo, forfait SAV négocié (`plafond_tickets_sav_negocie` sur `abonnements`) |

> **Segments `type_structure`** : `association`, `pme`, `tiers_lieu`, `auto_entrepreneur`, `comedy_clubs` (migration 0037, enums alignés registre↔conteneur, seed 20 paliers). **Grilles provisoires tiers_lieu/auto_entrepreneur/comedy_clubs (réplique association) + plafonds SAV proposés — à valider opérateur** (voir `docs/mapping-segments.md`).

### 3.2 Impact d'un changement de palier

| Quota | Essentiel → Pro | Pro → Custom | Remarques |
|-------|-----------------|--------------|-----------|
| `PLAFOND_CONTACTS_EMAIL` | 150 → **absent (illimité)** | absent | Refus bloquant si dépassé (pas de file d'attente) |
| `PLAFOND_PAGES_PUBLIQUES` | 3 → **absent** | absent | Même logique |
| `PAGES_PUBLIQUES_MAX_PHOTOS` | 1 → **>1** (selon décision) | configurable | |
| `PAGES_PUBLIQUES_EXPIRATION_JOURS` | 365 → **absent (jamais)** | absent | |
| Brevo | Compte gratuit mutualisé (300/j) | Compte payant dédié | `plafond_envois_email_par_jour` NULL = refus (`non_configure`) |
| SAV | `plafond_tickets_sav_par_mois` (défaut palier) | Forfait négocié (`plafond_tickets_sav_negocie`) | Voir §6 |

**Procédure** : modification dans le registre central (table `abonnements.palier`) → le conteneur client recharge ses variables au redémarrage ou via rechargement à chaud si implémenté (actuellement : redémarrage `app` requis).

---

## 4. Modules Store (WASM/Extism)

### 4.1 Charte & proposition

- **Guideline** : `guideline_modules` (version vivante, `modules.versionGuidelineAcceptee` figée à la soumission).
- **Soumission** : auteur communautaire (`auteurs_modules`) → statut `soumis` → `en_revue` → `approuve`/`rejete`.
- **Revue** : administrateur valide un sous-ensemble des `capacitesDemandees` → `capacitesApprouvees` (liste fermée `src/lib/modules-capacites.ts`).
- **Binaire WASM** : déposé par l'admin **après** revue (`wasmChemin`, `wasmHacheSha256`) — jamais par l'auteur, jamais d'installation auto.

### 4.2 Activation côté client

- Achat via `commandes_modules` (Stripe Checkout / Subscription) → `abonnements_modules` (prix figé à la souscription).
- Activation technique : `POST /api/store/modules/<slug>/activer` (en-tête `X-Cle-Interne` = `REGISTRE_SECRET`).
- Exécution : sandbox Extism (1 Mo / 2 s max, `src/lib/modules-sandbox.ts`) — volumes `wasm_modules_data` (jamais servi en statique).

---

## 5. Vitrine & pages publiques

### 5.1 Pages publiques de base (incluses)

- **Gestion** : page « Pages publiques » (administrateur/gestionnaire) — créer, éditer, publier, renouveler.
- **Contenu** : texte enrichi minimal (`**gras**`, `*italique*`, listes `- `) → échappé puis rendu par `src/lib/texte-riche.ts` (pas d'injection HTML/JS possible).
- **Photos** : upload réel (jpeg/png/webp/gif) → volume `uploads_data` → servi `/uploads/...` ; nom généré côté serveur.
- **Plafonds** (injectés à la provision) :
  - `PLAFOND_PAGES_PUBLIQUES` (nombre, absent = illimité Pro/Custom)
  - `PAGES_PUBLIQUES_MAX_PHOTOS` (par page, absent = 1, inclus au gratuit)
  - `PAGES_PUBLIQUES_MAX_MO` (taille max, 1 Mo au gratuit)
  - `PAGES_PUBLIQUES_EXPIRATION_JOURS` (365 au gratuit, absent = jamais Pro/Custom)
- **Renouvellement (gratuit)** : bouton « Renouveler » → si `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` configurés : paiement Stripe 5 € (`STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES=500`) → prolongation à confirmation `checkout.session.completed`. **Non testé avec vraies clés** (README.md).
- **Badge** : « Fait avec MIDAS ERP » en pied de vitrine — masquable via `MASQUER_BADGE_MIDASERP=true` (réservé Pro/Custom).

### 5.2 Portfolio vitrine (option payante 10 €/mois)

- **Suivi** : `options_abonnement` (option `portfolio_vitrine`, `prixMensuel=1000` centimes).
- **Activation auto** : conteneur interroge `/api/licence/verifier?clientId=...` (cache 5 min, `src/lib/vitrine-portfolio.ts`).
- **Repli non bloquant (D13)** : registre injoignable → dernier cache → `VITRINE_PORTFOLIO_ACTIVE` (repli manuel local).
- **Routes** : `/vitrine/evenements` (auto depuis module Événements), `/vitrine/informations` (éditable page « Paramètres vitrine »).
- **Sans option** : 404 sur les deux routes + écriture `PUT /api/vitrine-informations` refusée (403).

### 5.3 Licence : renouvellement, réactivation, prorata

- **Cron quotidien 5 h** (`src/scripts/renouveler-abonnements.ts`) : expiration abonnements + renouvellement auto (selon `abonnements.renouvellementAuto`) + alertes J-7/J-1 (email si Brevo configuré).
- **Réactivation manuelle** : `POST /api/abonnements/[id]/reactiver` (rôle `editeur` sur registre) — remise à `statut=actif`, nouvelle `date_fin` selon période.
- **Prorata upgrade/downgrade** : lib `src/lib/prorata-abonnement.ts` (D19 : annuel ≈ 10 mois facturés sur 12) — calcul au jour le jour, facturation différence au changement de palier.
- **Variables injectées** : `plafond_api_publique_par_minute` (défaut 600) sur `abonnements` → quota licence API publique.

### 5.4 Widget intégrable

- `/widget` : prochaines dates + dernières actus, pour iframe sur site tiers.
- **Seule exception** à `X-Frame-Options: DENY` (`next.config.ts`).
- Code à copier affiché dans page « Pages publiques ».

---

## 6. Clés API publique

### 6.1 Création & portée

- **Interface** : page « API publique » (`/parametres-api`) — administrateur uniquement.
- **Enregistrement** : `POST /api/cles-api` (registre central, table `clesApi`) — secret haché (argon2id, jamais en clair), affiché **une seule fois**.
- **Scopes** : liste fermée `table:droit` (`src/lib/api-publique-scopes.ts`) — ex. `evenements:lecture`, `billets:ecriture`, `lieux:lecture`, `contacts:lecture`.
- **Périmètre v1** : Événements/Billets R/W, Lieux/Contacts R seulement. Utilisateurs, Paiements, Mouvements, Financements, Adhérents, Cotisations, Budget, Consentements, Documents, Questionnaires **non exposés**.

### 6.2 Jeton & vérification

- **Échange** : `POST /api/cles-api/jeton` (registre) → jeton Ed25519 (1 h, signé `API_PUBLIQUE_CLE_PRIVEE`).
- **Vérification locale** : chaque conteneur client vérifie avec `API_PUBLIQUE_CLE_PUBLIQUE` (injectée à la provision) — **pas d'appel réseau par requête** (tolérance D13).
- **Contrôle** : `clientId` dans le payload === `CLIENT_ID` du conteneur.

### 6.3 Révocation & limites

- **Révocation clé** : `revoqueeLe` renseigné → plus de nouveau jeton possible.
- **Jetons déjà émis** : **révocation synchronisée** registre→conteneurs (sync delta TTL 5 min + grâce 5 min) → exposition résiduelle **~10 min** (au lieu de 1 h), fail-closed borné.
- **Rate limiting** : **implémenté** — lecture 120 req/min, écriture 30 req/min par clé (Postgres `rate_limit_counters`, fail-open) + **quota licence 600 req/min en DB** (`abonnements.plafond_api_publique_par_minute`).
- **OpenAPI** : `GET /api/public/docs` (généré depuis zod v4 `z.toJSONSchema`, toujours synchronisé).

---

## 7. Webhooks sortants

- **Dispatch** : `POST /api/webhooks/dispatch` (cron externe) — secret partagé `WEBHOOKS_DISPATCH_SECRET` (en-tête `X-Webhooks-Dispatch-Secret`).
- **Optionnel** : sans variable → dispatch HTTP répond 503 ; script cron interne (`src/scripts/dispatcher-webhooks.ts`) continue de fonctionner.
- **Intégrations** : Stripe (`/api/stripe/webhook`), Brevo, UniversalSign, WhatsApp — signature vérifiée, idempotence via `idempotency_key`.

---

## 8. Notifications & préférences

| Canal | Configuration | Dégradation silencieuse |
|-------|---------------|-------------------------|
| **Push (Web Push / VAPID)** | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Sans clés : pas d'envoi, installation/scan QR fonctionnent |
| **Email (Brevo transactionnel)** | `BREVO_CLE_API_TRANSACTIONNEL`, `FEEDBACK_EMAIL_DESTINATAIRE`, `FEEDBACK_EMAIL_EXPEDITEUR` | Sans clés : retour enregistré en base, notification désactivée |
| **WhatsApp** | `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TOKEN` | Sans identifiants : aucune notification envoyée |
| **Mentions `@utilisateur` (Chatter)** | Jeton `@[Nom](id)` → `chatter_mentions` → push direct (`notifierMention`) | **Pas de préférence désactivable** — être mentionné attend une réponse |

- **Préférences** : page « Notifications » (catégories financier / billetterie / push) — mentions exclues.

---

## 9. GED / MinIO & Signature électronique

### 9.1 GED (Documents)

- **Stockage** : MinIO (S3-compatible) si `MINIO_ENDPOINT` défini, sinon volume local `documents_data`.
- **Variables** : `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `MINIO_ENDPOINT`, `MINIO_PORT`, `MINIO_USE_SSL`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET_DOCUMENTS=documents`.
- **Quotas** (injectés par `provisionner-client.sh`) : `PLAFOND_DOCUMENTS_MO` (max Mo/fichier, défaut 10 Mo), `PLAFOND_DOCUMENTS_NOMBRE` (max docs actifs, absent = illimité Pro/Custom).
- **Formats** : PDF, JPEG, PNG (mêmes que chatter).
- **Purge** : exports > 24 h (`PURGE_EXPORTS_HEURES`), orphelins > 30 j (`PURGE_ORPHELINS_HEURES`), logs > 90 j (`PURGE_LOGS_HEURES`) — service `cron` dimanche 4 h.

### 9.2 Signature électronique (UniversalSign)

- **Variables** : `UNIVERSIGN_API_KEY`, `UNIVERSIGN_API_URL`.
- **Sans clé** : signature désactivée (dégradation silencieuse).

---

## 10. Monitoring, santé & sauvegardes

### 10.1 Health check

- `GET /api/health` → `{"statut":"ok", "version": "...", "uptime": ...}` (200).
- Surveillé par Prometheus/Grafana (règle `HealthCheckHorsLigne` > 2 min = P1).

### 10.2 Observabilité technique

- **GlitchTip** (auto-hébergé, compatible SDK Sentry) : 1 instance centrale, 1 projet par client.
- **DSN** : `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` (propres à chaque conteneur, injectés à la provision).
- **Sans DSN** : SDK no-op.
- **Corrélation OpenReplay** : événement `midas:openreplay-session-pret` tagué dans Sentry.

### 10.3 Sauvegardes chiffrées (quotidien 02:00)

- **Script** : `scripts/sauvegarde-chiffree.sh` (service `sauvegarde`).
- **Contenu** : `pg_dump --format=custom` (base) + `tar` (`public/uploads`, `stockage`, `wasm-modules`).
- **Chiffrement** : **age** (clé publique `SAUVEGARDE_AGE_CLE_PUBLIQUE` côté serveur ; clé privée **jamais** dans le conteneur — coffre association).
- **Destination** : S3 compatible (`SAUVEGARDE_S3_ENDPOINT`, `SAUVEGARDE_S3_BUCKET`, `SAUVEGARDE_S3_REGION`, credentials).
- **Rétention** : règle de cycle de vie **côté bucket** (30 j puis archivage) — **pas de purge scriptée** (AGENTS.md).
- **RPO/RTO** : RPO ≤ 24 h, RTO < 60 min (restauration complète), < 20 min urgence (snapshot chaud, `docs/runbooks/rollback.md` §2).
- **Test mensuel obligatoire** : `docs/runbooks/backup-restore.md` §5 — journal §6.

> **Vérification quotidienne (2 min)** : logs `sauvegarde` (dernière réussie), objet dans bucket, âge < 26 h. 2 échecs consécutifs = P1.

### 10.4 Restauration (résumé)

```bash
# 1) Récupérer + déchiffrer (clé privée du coffre)
aws s3 cp s3://<bucket>/<prefix>/<nom>.age /tmp/ --endpoint-url <endpoint>
age -d -i cle-privee.txt -o /tmp/archive.tar /tmp/<nom>.age

# 2) Arrêter l'app
docker compose ... stop app migrate

# 3) Restaurer base
tar -xf /tmp/archive.tar -C /tmp base.dump
docker compose ... exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists < /tmp/base.dump

# 4) Restaurer fichiers
tar -xf /tmp/archive.tar -C /tmp fichiers.tar.gz
docker compose ... exec -T app tar -xzf /tmp/fichiers.tar.gz -C /app

# 5) Redémarrer + vérifier migrations + smoke tests
docker compose ... up -d
./scripts/smoke-tests.sh https://<domaine> --client <sous-domaine>
```

> Détail complet : `docs/runbooks/backup-restore.md` §4.

---

## 11. Opérations courantes (CLI sur VPS)

| Action | Commande |
|--------|----------|
| **Logs app** | `docker compose -p client-<sous-domaine> logs --tail=200 app` |
| **Redémarrer app** | `docker compose -p client-<sous-domaine> up -d --no-deps app` |
| **Redémarrer DB** | `docker compose -p client-<sous-domaine> up -d db` |
| **Migration manuelle** | `docker compose -p client-<sous-domaine> run --rm migrate` |
| **Backup manuel** | `docker compose -p client-<sous-domaine> run --rm sauvegarde` |
| **Purger données temp.** | `docker compose -p client-<sous-domaine> run --rm cron npm run hygiene:purger` |
| **Arrêter client** | `scripts/arreter-client.sh <sous-domaine>` (volumes conservés) |
| **Shell DB** | `docker compose -p client-<sous-domaine> exec -T db psql -U midaserp -d midaserp` |

---

## 12. Renvois vers runbooks & références

| Sujet | Document |
|-------|----------|
| Déploiement registre + premier client | `docs/runbook-deploiement-prod.md` |
| Mise à jour / rolling / blue-green | `docs/upgrade-process.md` |
| Rollback infra (< 5 min) / avec DB (< 20 min) | `docs/runbooks/rollback.md` |
| Rotation secrets (calendrier + urgence) | `docs/runbooks/secret-rotation.md` |
| Scaling horizontal (ajout client, dimensionnement VPS) | `docs/runbooks/scaling.md` |
| Alerting & gestion d'incident (P1/P2/P3) | `docs/alerting-runbook.md` |
| On-call (rôles, escalade, contacts) | `docs/on-call.md` |
| Checklist pré-déploiement (160+ items) | `docs/phase-5-deployment-checklist.md` |
| Sauvegarde & restauration (RPO/RTO, test mensuel) | `docs/runbooks/backup-restore.md` |
| Architecture registre ↔ client (D13 non bloquant) | `docs/architecture-registre-client.md` |
| Décisions produit, quotas, limites | `README.md` |
| Conventions, commandes, architecture | `AGENTS.md` |

---

## 13. Points « en cours d'ajout par agent parallèle »

| Sujet | Statut | Impact doc |
|-------|--------|------------|
| Segments `tiers_lieu`, `auto_entrepreneur`, `comedy_clubs` | **Déployés (grilles provisoires)** | §3.1 : 5 segments documentés, grilles provisoires — **à valider opérateur** |
| Renouvellement / réactivation licence | **Implémenté** (cron 5h, reactivation, prorata) | §5.3 : comportement documenté (voir ci-dessous) |
| Révocation immédiate jetons API publique | **Implémenté** (sync delta ~10 min) | §6.3 : comportement documenté |
| Rate limiting API publique | **Implémenté** (120/30 req/min + quota 600/min) | §6.3 : comportement documenté |

---

*Dernière mise à jour : 31/12/2026 — basé sur `phase-2-conception-design`. Ce guide est vivant : toute divergence constatée en exploitation doit y être reportée.*