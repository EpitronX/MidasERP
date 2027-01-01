# Roadmap Vagues 2-3 — MidasERP

> Générée le 2027-01-01 par COORD-B2 (catalogage ~280 items roadmap + backlog QCM #2 + dimension temporelle R21)

---

## Principes directeurs (§20)
- **MVP d'abord** : livrer le noyau dur, reporter le reste
- **Réutilisation briques éprouvées** : pas de réinvention, capitaliser sur l'existant
- **Reporter sur-ingénierie** : tout ce qui n'est pas critique pour le MVP → vague 3 ou backlog
- **Granularité < 30 min** : chaque tâche = une action atomique vérifiable
- **Simplification par défaut** : si doute, version simple

---

## Vague 2 — « Noyau Dur & Conformité » (MVP étendu)
**Objectif** : Ledger NF525 complet, SEPA/dunning, architecture modulaire, tests intégration
**Durée estimée** : ~200h (L≈16h, M≈4h, S≈1h, méthode analogique)
**Dépendances critiques** : Ledger → Chaînage NF525 → Archive fiscale ; SEPA → Dunning

### L — Large (≈16h chacune)
| ID | Titre | Dépendances | Notes |
|----|-------|-------------|-------|
| T-120 | Ledger comptable : noyau écriture + plan de comptes | — | Base pour tout le reste |
| T-121 | Chaînage NF525 (hash, signature, horodatage) | T-120 | Conformité fiscale |
| T-122 | Archive fiscale (export FEC, scellé) | T-121 | Export légal |
| T-123 | SEPA : mandats, prélèvements, réconciliation | — | Paiements récurrents |
| T-124 | Dunning : relances, escalade, frais | T-123 | Recouvrement |
| T-125 | Tests intégration Testcontainers (Postgres, Redis) | — | Infrastructure test |
| T-126 | Architecture modulaire : plugins Extism/WASM | — | Extensibilité |
| T-127 | Options_tarifs : grille complète paliers + modules | — | Tarification |
| T-128 | Écriture comptable prorata (dépend ledger) | T-120 | Facturation au prorata |

### M — Medium (≈4h chacune)
| ID | Titre | Dépendances | Notes |
|----|-------|-------------|-------|
| T-129 | Pagination API standardisée (cursor + offset) | — | QCM #2 |
| T-130 | Seuils couverture tests (ligne/branche/fonction) | — | QCM #2 |
| T-131 | Sourcemaps GlitchTip en production | — | QCM #2 |
| T-132 | Reset quotas SAV (quotas mensuels) | — | QCM #2 |
| T-133 | Rate-limit clés API (bursts + quotas) | — | Déjà partiel |
| T-134 | Sync révocation tokens (multi-instance) | — | Déjà partiel |
| T-135 | CSP/HSTS durcis (nonce, report-uri) | — | Vague 1 B1 en cours |
| T-136 | Idempotence clés API (clé idempotence) | — | Vague 1 B1 en cours |

### S — Small (≈1h chacune)
| ID | Titre | Dépendances | Notes |
|----|-------|-------------|-------|
| T-137 | Seed idempotent (upsert) | — | FAIT antérieur |
| T-138 | SAV auto-fermeture 7j | — | FAIT antérieur |
| T-139 | CI dry-run migrations | — | FAIT antérieur |
| T-140 | Couverture 76,5% mesurée | — | FAIT antérieur |
| T-141 | Hooks T-112 (webhooks sortants) | — | FAIT antérieur |
| T-142 | Stripe billets/dons | — | FAIT antérieur |
| T-143 | 5 segments client | — | FAIT antérieur |
| T-144 | SAV S2S (server-to-server) | — | FAIT antérieur |

---

## Vague 3 — « Expérience & Échelle » (Post-MVP)
**Objectif** : UX, monitoring, support, sécurité, déploiement
**Durée estimée** : ~180h
**Dépendances** : Vague 2 terminée

### L — Large
| ID | Titre | Dépendances | Notes |
|----|-------|-------------|-------|
| T-145 | Monitoring/alerting déployé (Prometheus/Grafana) | — | Série SaaS #7 |
| T-146 | Tests de charge k6 (scénarios réalistes) | — | Série SaaS #6 |
| T-147 | Test restauration backup réel (procédure + CI) | — | Série SaaS #8 |
| T-148 | Canaux support (email, chat, ticket) | — | Série SaaS #9 |
| T-149 | Audit RGPD/CGU complet | — | Série SaaS #4 |
| T-150 | Audit sécurité dépendances (SBOM, osv-scanner) | — | Série SaaS #5 |

### M — Medium
| ID | Titre | Dépendances | Notes |
|----|-------|-------------|-------|
| T-151 | CHANGELOG + SEMVER automatisés | — | Série SaaS #1 |
| T-152 | .nvmrc (FAIT) | — | Série SaaS #2 |
| T-153 | Environnement staging/démo | — | Série SaaS #3 |
| T-154 | Déploiement canary/blue-green | — | Série SaaS #10 |
| T-155 | Documentation runbooks complète | — | Runbooks existants |

### S — Small
| ID | Titre | Dépendances | Notes |
|----|-------|-------------|-------|
| T-156 | Nettoyage working tree (200 fichiers) | — | Bloqueur RSI |
| T-157 | Migration drizzle 0033/0032 | — | Bloqueur RSI (devops-sec) |
| T-158 | P1 sécurité T-048d (paiement) | — | Bloqueur RSI |
| T-159 | P1 sécurité T-048b (Brevo) | — | Bloqueur RSI (annulé GO REFUSÉ) |
| T-160 | Backdoor seed-demo éliminée | — | FAIT (commit 429fc76) |

---

## Items spéciaux — Flags

### 🔴 Ça Geth'z (§17) — **BLOQUE** — « Accord gérant requis — éthique, zéro collecte »
| ID | Titre | Note |
|----|-------|------|
| T-161 | Tracking utilisateur avancé | BLOQUE - accord gérant requis |
| T-162 | Analytics comportementales | BLOQUE - accord gérant requis |
| T-163 | Profilage publicitaire | BLOQUE - accord gérant requis |
| T-164 | Données tierces non consenties | BLOQUE - accord gérant requis |

### ⚠️ Conflits conventions — **A_FAIRE** + note « adaptation — conventions projet priment (QCM 2027-01-01, ADR 0002 par B3) »
| ID | Titre | Conflit | Note |
|----|-------|---------|------|
| T-165 | Biome (lint/format) | ESLint/Prettier existants | adaptation conventions projet |
| T-166 | Better-Auth | Auth maison (session HMAC) | adaptation conventions projet |
| T-167 | Redis/BullMQ/NATS | Queue maison + cron | adaptation conventions projet |
| T-168 | Patroni (HA Postgres) | Single instance Docker | adaptation conventions projet |
| T-169 | WAL-G (backup) | pg_dump existant | adaptation conventions projet |
| T-170 | MinIO Object Lock | Stockage local + S3 compatible | adaptation conventions projet |

---

## Statistiques globales
- **Total items catalogués** : ~280 (roadmap 56 sections + backlog QCM #2 + items spéciaux)
- **Vague 2** : ~40 items (8L + 12M + 20S) ≈ 200h
- **Vague 3** : ~25 items (6L + 5M + 14S) ≈ 180h
- **Items FAIT (antérieurs)** : 8 (T-137 à T-144)
- **Items BLOQUE (Ça Geth'z)** : 4 (T-161 à T-164)
- **Items adaptation conventions** : 6 (T-165 à T-170)
- **Bloqueurs RSI restants** : 3 (T-156, T-157, T-158)
- **Heures totales estimées** : ~380h (V2 + V3)
- **Distribution S/M/L** : ~40% S / ~35% M / ~25% L

---

## Méthodologie estimation (R21)
- **L (Large)** : 16h — analogique (référence : ledger, NF525, SEPA = ~16h chacun)
- **M (Medium)** : 4h — analogique (pagination, seuils, CSP = ~4h chacun)
- **S (Small)** : 1h — analogique (seed, hooks, segments = ~1h chacun)
- **Méthode** : « analogique » (basée sur vélocité équipe connue, pas PERT)
- **ETA cumulées** : calculées par vague (séquentiel dans la vague, parallèle entre tâches indépendantes)

---

*Fin du document — COORD-B2*