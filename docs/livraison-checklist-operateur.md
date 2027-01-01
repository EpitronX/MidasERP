# Checklist livraison — Attentes opérateur (QCM #4, 2027-01-01)

> **Règle R18** : 100 % du **périmètre autonome** = livrable. Les items ci-dessous sont **exclus du dénominateur** R18 (validation opérateur requise). Chaque item doit être coché par l'opérateur avant livraison v1.0.0.
>
> **Consolidation finale v1.0.0 (2027-01-01)** : sections A–E (QCM #4) + section F (livraison technique). Tag cible : `9e447d7`.

---

## 1. Clés réelles (intégrations optionnelles)

| # | Service | Variable(s) | Statut | Notes |
|---|---------|-------------|--------|-------|
| 1 | Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` | ⬜ Attente | Tests webhooks, checkout, idempotence `event.id` |
| 2 | Brevo | `BREVO_QUOTA_CLE_INTERNE` (central), `BREVO_QUOTA_SECRET_CLIENT` | ⬜ Attente | Fail-closed route `/api/brevo/reserver-envoi` (503 si absent) |
| 3 | DeepL | `DEEPL_AUTH_KEY` | ⬜ Attente | Cron traduction vitrine (3h) — dégradation silencieuse si absent |
| 4 | age / S3 (backups) | `AGE_KEY`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET` | ⬜ Attente | Scripts backup/restore — non bloquant démo |

---

## 2. Grilles tarifaires — 3 segments (validation métier)

| Segment | Paliers (4) | Statut | Notes |
|---------|-------------|--------|-------|
| `association` | Essentiel / Pro / Entreprise / Gratuit | ✅ En place (référence) | Seed idempotent — migration 0037 |
| `auto_entrepreneur` | Essentiel / Pro / Entreprise / Gratuit | ⬜ Attente validation | **Réplique association** en place (provisoire) |
| `comedy_club` | Essentiel / Pro / Entreprise / Gratuit | ⬜ Attente validation | **Réplique association** en place (provisoire) |
| `autre` | Essentiel / Pro / Entreprise / Gratuit | ⬜ Attente validation | **Réplique association** en place (provisoire) |
| `entreprise` | Essentiel / Pro / Entreprise / Gratuit | ⬜ Attente validation | Segment natif — grilles définitives à confirmer |

**Critère** : L'opérateur valide les montants, quotas, limites par palier × segment. Seed `db:seed` = 20 paliers (5×4) trackés.

---

## 3. Plafonds SAV (modèle opérationnel)

| Palier | Quota tickets/mois | Burst | SLA réponse | Statut |
|--------|-------------------|-------|-------------|--------|
| Essentiel | 10 | +5 | 48h ouvrées | ⬜ Attente |
| Pro | 50 | +20 | 24h ouvrées | ⬜ Attente |
| Entreprise | 200 | +100 | 8h ouvrées | ⬜ Attente |

**Référence** : `docs/sav-modele-operatoire.md` §3. Auto-fermeture 7j **FAITE** (helper `sav-fermeture.ts`, cron 5h, 15 tests). Reset quotas mensuels **À CONCEVOIR**.

---

## 4. Accord gérant Ça Geth'z (connecteurs externes)

| Connecteur | Type | Accord requis | Statut |
|------------|------|---------------|--------|
| SIRET (INSEE) | API publique | ✅ Non requis (gratuit) | — |
| Banque (EBICS/PSD2) | Privé | ⬜ **OBLIGATOIRE** | Attente gérant |
| Paiement (Stripe) | Privé | ⬜ **OBLIGATOIRE** (clés prod) | Attente gérant |
| Signature (UniversalSign) | Privé | ⬜ **OBLIGATOIRE** | Attente gérant |
| WhatsApp (Meta) | Privé | ⬜ **OBLIGATOIRE** | Attente gérant |

**Règle** : Aucun connecteur externe en production sans accord écrit gérant Ça Geth'z (traçabilité RGPD/sécurité).

---

## 5. Déploiement VPS (runbook)

| Étape | Description | Statut |
|-------|-------------|--------|
| 1 | Tag release `v1.0.0` (semver) | ⬜ Attente |
| 2 | Rapport QA 5/5 sur HEAD committé (R14) | ✅ FAIT | QA 5/5 PASS 2027-01-01 (HEAD committé `9e447d7`, lint+tsc+tests+build+check:migrations) |
| 3 | Runbook à jour (`docs/guide-administration.md`, `infra/`) | ⬜ Attente |
| 4 | Checklist présente (ce fichier) complétée | ⬜ Attente |
| 5 | Provisioning registre central (Traefik, DB, secrets) | ⬜ Opérateur |
| 6 | Provisioning conteneur client type (Docker, migrate, seed) | ⬜ Opérateur |
| 7 | Smoke tests post-déploiement (scripts/smoke-tests.sh) | ⬜ Opérateur |
| 8 | Drill restauration backup RÉEL sur VPS (`scripts/drill-restauration.mjs` + runbook `docs/runbooks/backup-restore-test.md`) — bloqué localement 2027-01-01 (Docker indisponible machine dev ; doctrine : backup jamais restauré ne compte pas) | ⬜ Opérateur |
| 9 | Exécution k6 sur VPS (procédure `docs/runbooks/load-testing.md` §11, remplir §10.1 p95/débit/erreurs) | ⬜ Opérateur |

---

## 6. Livraison technique v1.0.0

- [ ] Création GitHub Release v1.0.0 (API auth requise côté opérateur OU UI github.com) — tag `9e447d7`
- [ ] Intégration workflow run 9 VERT (step 8 tests migration sans BOM) — dette connue si rouge
- [ ] Nettoyage log bus `phase1-coord-log.md` NUL-corrompu (7825 octets) — nettoyage destructif = **décision opérateur**
- [ ] Nettoyage stashes 6 (5 legacy phase-2) — nettoyage = **décision opérateur**
- [ ] Clés réelles en production (Stripe, Brevo, DeepL, age/S3) — configuration opérateur
- [ ] Grilles tarifaires 3 segments validées (entreprise définitives) — validation opérateur
- [ ] Plafonds SAV 3 paliers validés — validation opérateur
- [ ] Accord gérant Ça Geth'z signé (4 connecteurs : Banque, Stripe, UniversalSign, WhatsApp) — validation opérateur

---

## 7. Signatures

| Rôle | Nom | Date | Signature |
|------|-----|------|-----------|
| Opérateur (décision QCM #4) | | | |
| Gérant Ça Geth'z (connecteurs) | | | |
| Validation grilles tarifaires | | | |
| Validation plafonds SAV | | | |

---

*Généré automatiquement suite QCM #4 (2027-01-01) — Directive opérateur n°4 UX User Flow. Consolidation finale section F ajoutée 2027-01-01 (agent architect).*
