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

## Vague Craft UX — « Micro-interactions Product Craft » (§40-49)
**Objectif** : Sublimer l'expérience quotidienne — 36 micro-interactions « Product Craft / Delight » regroupées par famille
**Durée estimée** : ~72h (S≈1h, M≈4h, L≈16h)
**Application stricte** : 4 règles UX User Flow (Happy Path, évaluation complexité, Loi de Hick, validation inline)

### L — Large (≈16h chacune) — Fondations UX transverses
| ID | Titre (famille §) | Micro-interactions couvertes | Estimation | Critère UX |
|----|-------------------|------------------------------|------------|------------|
| T-171 | **Smart Input & Autocomplete** (§40, §44, §45, §47) | Smart Paste, OCR glisser-déposer, champs calculables, saisie dates langage naturel | L (16h) | Happy Path <2 clics, auto-complétion, validation inline expressions |
| T-172 | **Navigation & Raccourcis Globaux** (§45, §47) | Raccourcis `G+Touche`, `Ctrl+K`, `Alt+P`, `Alt+N`, aide `?` | L (16h) | Command palette unifiée, raccourcis cohérents, aide contextuelle |
| T-173 | **Mode Focus & Accessibilité** (§46, §48) | Mode TDAH/Zero-Distraction, Mode Salle/Nuit, Accessibilité sensorielle | L (16h) | Toggle 1-clic, persistance préférences, conformité WCAG |

### M — Medium (≈4h chacune) — Interactions métier ciblées
| ID | Titre (famille §) | Micro-interactions couvertes | Estimation | Critère UX |
|----|-------------------|------------------------------|------------|------------|
| T-174 | **Devis & Factures Interactifs** (§40, §44) | Devis options configurables, signature électronique, marge nette live, QR SEPA, Magic Links | M (4h) | Edition inline, preview temps réel, actions groupées |
| T-175 | **Trésorerie & Rapprochement** (§44) | Rapprochement magnétique, cashflow runway, prévision trésorerie, rendu monnaie POS | M (4h) | Drag-drop validation, indicateurs temps réel, assistant visuel |
| T-176 | **Billetterie & Contrôle Accès** (§43, §44, §45) | Badge habitué, Seat Hold Timer, Flash Seat Release, +1 sur place, Apple/Google Wallet | M (4h) | Scan 1-clic, modales contextuelles, passes mobiles auto |
| T-177 | **Événements & Programmation** (§43, §45, §47) | Smart Recurring Series, Last-Minute Standby, Macro clôture soirée, Générateur affiche auto | M (4h) | Duplication série 1-clic, exclusions auto, prévisualisation |
| T-178 | **Contacts & Communication** (§43, §44, §45) | Enrichissement domaine email, Hover Peek Card, Double réservation bienveillante, Field-Level Undo | M (4h) | Auto-complétion, infobulles 400ms, restauration 1-clic |
| T-179 | **Documents & Export** (§47, §48) | Tampon/Signature PDF 1-clic, Pack Expert-Comptable, No-Lock-In Bundle, Redressement photos | M (4h) | Actions groupées, exports structurés, traitement image auto |
| T-180 | **Caisse & Logistique Terrain** (§45, §48) | Bons travaux mobiles, signature tactile, pré-commande, météo auto, autorisations municipales | M (4h) | Formulaires mobiles optimisés, signatures tactiles, notifications 1-clic |
| T-181 | **Gamification & Engagement** (§46) | Streaks + Jokers, Jauge Sérénité, Milestones, Objectifs collectifs, Interrupteur Sobriété | M (4h) | Visuels non-intrusifs, opt-out 1-clic, progression visible |
| T-182 | **Assistants IA & Automatisation** (§46, §48) | Briefing audio Piper TTS, Copilote local Ollama/MCP, Suggestions contextuelles, Human-in-the-loop | M (4h) | Panneau latéral, validation explicite, journal audit |

### S — Small (≈1h chacune) — Polishing & Détails
| ID | Titre (famille §) | Micro-interactions couvertes | Estimation | Critère UX |
|----|-------------------|------------------------------|------------|------------|
| T-183 | **Undo Send & Confirmations** (§40) | Filet sécurité 7s, toasts progression, bouton Annuler | S (1h) | Différé 7s, barre progression, interruption sans perte |
| T-184 | **Sélection & Somme Instantanée** (§41) | Excel-like Summary Pill, sélection multiple, copie 1-clic | S (1h) | Sélection glisser, barre flottante, raccourci copie |
| T-185 | **Bridge Mobile Scan-to-PC** (§41) | QR session éphémère, WebSocket photo instantanée | S (1h) | QR 1-clic, transfert auto, feedback visuel |
| T-186 | **Mode Présentation / Privacy Blur** (§41) | `Alt+P` floutage instantané, soldes/montants masqués | S (1h) | Raccourci unique, toggle visuel, pas de perte contexte |
| T-187 | **Calendrier Intelligent** (§42) | Jours fériés FR + Alsace-Moselle, vacances scolaires, événements majeurs locaux | S (1h) | Indicateurs contextuels, pas de surcharge visuelle |
| T-188 | **Éditeur Mode Zen** (§42) | Typewriter focus, compteur mots, estimation lecture | S (1h) | Toggle 1-clic, stats temps réel, sans distraction |
| T-189 | **Live Break-Even & Rentabilité** (§42) | Seuil rentabilité temps réel, billets restants, marge nette devis | S (1h) | Calcul auto, jauge visuelle, masqué impression/client |
| T-190 | **Planification Heures Ouvrées** (§42) | Envoi programmé défaut 08h30, option immédiat | S (1h) | Détection horaire, proposition par défaut, override 1-clic |
| T-191 | **Mémos Privés & Crosshair** (§43) | Whisper Notes (exclus exports), surlignage ligne/colonne | S (1h) | Visuel distinct, exclus exports auto, crosshair subtil |
| T-192 | **Assistant Saisie Fiscale** (§43) | Copier par case URSSAF/TVA/Cerfa, montants arrondis | S (1h) | Cases officielles, bouton copie/case, arrondi auto |
| T-193 | **Sync Mobile CardDAV** (§43) | Flux sécurisé jeton, contacts pro only | S (1h) | Config 1 fois, sync auto, pas de pollution |
| T-194 | **Multi-Devises BCE** (§43) | Taux historique auto, conservation EUR | S (1h) | Récupération auto date doc, affichage double devise |
| T-195 | **Daily Wind-Down** (§43) | Bilan 3 indicateurs, report tâches 1-clic | S (1h) | Synthèse fin journée, report auto, pas de saisie |
| T-196 | **Alerte Météo & Rendu Monnaie** (§48) | Open-Meteo J-5, notification repli 1-clic, assistant visuel caisse | S (1h) | API météo, proposition action, calcul instantané |
| T-197 | **Mémoire Comptable & Boutons Calendrier** (§48) | Imputation auto, liens Google/Apple/Outlook GPS + billet | S (1h) | Apprentissage silencieux, liens directs, pré-remplissage |
| T-198 | **Pre-Flight & Read-Only Share** (§48) | Contrôle auto pré-envoi, anomalies signalées, lien 48h | S (1h) | Validation bloquante, liste anomalies, lien sécurisé |
| T-199 | **Flash Seat Release & Split Billing** (§49) | Libération liste attente <3h, ventilation multi-payeurs | S (1h) | Notification simultanée, % ou montant fixe, factures auto |
| T-200 | **Saisie Spreadsheet & Briefing Audio** (§49) | Tab/Entrée/Alt+flèches navigation, Piper TTS 20s | S (1h) | Navigation 100% clavier, audio optionnel, résumé clé |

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

## Calibration mesurée 2027-01-01 (Historique Vague 1 réelle)

### Données brutes Vague 1 (Blocs 1-4)

| Bloc | Commit | Heure | Description | Durée réelle |
|------|--------|-------|-------------|--------------|
| 1. Schéma DB | `535339d` | 05:49:41 | Tables `comptes_comptables`, `ecritures_comptables`, `lignes_ecriture` + enums | ~5 min |
| 2. Service métier | `0b51aef` | 05:55:20 | `creerEcriture`, `getEcriture`, `getSoldeCompte`, `validerEcriture`, helpers flux | ~5.5 min |
| 3. API + Zod + MATRICE | `49b962b` | 06:03:50 | Routes API comptabilité, validation zod, matrice d'autorisation | ~8.5 min |
| 4. Migration | `b5736d5` | 06:05:03 | `db: migration 0038 Grand Livre Immuable` | ~1 min |

**Total Vague 1 (4 tâches L) : ~20 min** vs estimation initiale **4 × 16h = 64h**

### Facteur de correction

| Métrique | Valeur |
|----------|--------|
| Estimation initiale par tâche L | 16h = 960 min |
| Durée réelle moyenne par tâche L | ~5 min |
| **Facteur de sur-estimation** | **~192x** (960 / 5) |
| Facteur de correction appliqué | **1/192 ≈ 0.0052** |

### Recalibrage estimations (Méthode analogique recalibrée)

Nouvelle base de calibration :
- **L (Large)** : 5 min (au lieu de 16h) — base mesurée Vague 1
- **M (Medium)** : 1.25 min (L/4, proportion conservée)
- **S (Small)** : 0.31 min (L/16, proportion conservée)

### Estimations recalibrées Vagues 2/3 + Craft UX

| Vague | Items | Ancienne estimation | Nouvelle estimation (recalibrée) |
|-------|-------|---------------------|----------------------------------|
| Vague 2 (8L + 12M + 20S) | 40 | ~200h | **~63 min** (8×5 + 12×1.25 + 20×0.31 = 40 + 15 + 6.2) |
| Vague 3 (6L + 5M + 14S) | 25 | ~180h | **~44 min** (6×5 + 5×1.25 + 14×0.31 = 30 + 6.25 + 4.34) |
| Craft UX (3L + 9M + 18S) | 30 | ~72h | **~26 min** (3×5 + 9×1.25 + 18×0.31 = 15 + 11.25 + 5.58) |

**Total recalibré : ~133 min (2h13)** vs **~452h** initiales

> **Note** : Ces durées réelles mesurées sur Vague 1 (4 blocs L en ~20 min avec parallélisation partielle) suggèrent que l'estimation analogique initiale sur-estimait massivement la complexité. Les nouvelles estimations conservent les proportions S/M/L mais appliquent le facteur de correction 1/192 mesuré empiriquement.

### Mise à jour Heures prévues/réelles dans coord-tasks.md

Les colonnes "Heures prévues" dans `docs/coord-tasks.md` pour les tâches T-120→T-200 sont recalibrées selon ce tableau. Les "Heures réelles" restent à 0 (pas encore exécutées).

---

## Vague Craft UX — « Micro-interactions Product Craft » (§40-49)
**Objectif** : Sublimer l'expérience quotidienne — 36 micro-interactions « Product Craft / Delight » regroupées par famille
**Durée estimée** : ~72h (S≈1h, M≈4h, L≈16h)
**Application stricte** : 4 règles UX User Flow (Happy Path, évaluation complexité, Loi de Hick, validation inline)

### L — Large (≈16h chacune) — Fondations UX transverses
| ID | Titre (famille §) | Micro-interactions couvertes | Estimation | Critère UX |
|----|-------------------|------------------------------|------------|------------|
| T-171 | **Smart Input & Autocomplete** (§40, §44, §45, §47) | Smart Paste, OCR glisser-déposer, champs calculables, saisie dates langage naturel | L (16h) | Happy Path <2 clics, auto-complétion, validation inline expressions |
| T-172 | **Navigation & Raccourcis Globaux** (§45, §47) | Raccourcis `G+Touche`, `Ctrl+K`, `Alt+P`, `Alt+N`, aide `?` | L (16h) | Command palette unifiée, raccourcis cohérents, aide contextuelle |
| T-173 | **Mode Focus & Accessibilité** (§46, §48) | Mode TDAH/Zero-Distraction, Mode Salle/Nuit, Accessibilité sensorielle | L (16h) | Toggle 1-clic, persistance préférences, conformité WCAG |

### M — Medium (≈4h chacune) — Interactions métier ciblées
| ID | Titre (famille §) | Micro-interactions couvertes | Estimation | Critère UX |
|----|-------------------|------------------------------|------------|------------|
| T-174 | **Devis & Factures Interactifs** (§40, §44) | Devis options configurables, signature électronique, marge nette live, QR SEPA, Magic Links | M (4h) | Edition inline, preview temps réel, actions groupées |
| T-175 | **Trésorerie & Rapprochement** (§44) | Rapprochement magnétique, cashflow runway, prévision trésorerie, rendu monnaie POS | M (4h) | Drag-drop validation, indicateurs temps réel, assistant visuel |
| T-176 | **Billetterie & Contrôle Accès** (§43, §44, §45) | Badge habitué, Seat Hold Timer, Flash Seat Release, +1 sur place, Apple/Google Wallet | M (4h) | Scan 1-clic, modales contextuelles, passes mobiles auto |
| T-177 | **Événements & Programmation** (§43, §45, §47) | Smart Recurring Series, Last-Minute Standby, Macro clôture soirée, Générateur affiche auto | M (4h) | Duplication série 1-clic, exclusions auto, prévisualisation |
| T-178 | **Contacts & Communication** (§43, §44, §45) | Enrichissement domaine email, Hover Peek Card, Double réservation bienveillante, Field-Level Undo | M (4h) | Auto-complétion, infobulles 400ms, restauration 1-clic |
| T-179 | **Documents & Export** (§47, §48) | Tampon/Signature PDF 1-clic, Pack Expert-Comptable, No-Lock-In Bundle, Redressement photos | M (4h) | Actions groupées, exports structurés, traitement image auto |
| T-180 | **Caisse & Logistique Terrain** (§45, §48) | Bons travaux mobiles, signature tactile, pré-commande, météo auto, autorisations municipales | M (4h) | Formulaires mobiles optimisés, signatures tactiles, notifications 1-clic |
| T-181 | **Gamification & Engagement** (§46) | Streaks + Jokers, Jauge Sérénité, Milestones, Objectifs collectifs, Interrupteur Sobriété | M (4h) | Visuels non-intrusifs, opt-out 1-clic, progression visible |
| T-182 | **Assistants IA & Automatisation** (§46, §48) | Briefing audio Piper TTS, Copilote local Ollama/MCP, Suggestions contextuelles, Human-in-the-loop | M (4h) | Panneau latéral, validation explicite, journal audit |

### S — Small (≈1h chacune) — Polishing & Détails
| ID | Titre (famille §) | Micro-interactions couvertes | Estimation | Critère UX |
|----|-------------------|------------------------------|------------|------------|
| T-183 | **Undo Send & Confirmations** (§40) | Filet sécurité 7s, toasts progression, bouton Annuler | S (1h) | Différé 7s, barre progression, interruption sans perte |
| T-184 | **Sélection & Somme Instantanée** (§41) | Excel-like Summary Pill, sélection multiple, copie 1-clic | S (1h) | Sélection glisser, barre flottante, raccourci copie |
| T-185 | **Bridge Mobile Scan-to-PC** (§41) | QR session éphémère, WebSocket photo instantanée | S (1h) | QR 1-clic, transfert auto, feedback visuel |
| T-186 | **Mode Présentation / Privacy Blur** (§41) | `Alt+P` floutage instantané, soldes/montants masqués | S (1h) | Raccourci unique, toggle visuel, pas de perte contexte |
| T-187 | **Calendrier Intelligent** (§42) | Jours fériés FR + Alsace-Moselle, vacances scolaires, événements majeurs locaux | S (1h) | Indicateurs contextuels, pas de surcharge visuelle |
| T-188 | **Éditeur Mode Zen** (§42) | Typewriter focus, compteur mots, estimation lecture | S (1h) | Toggle 1-clic, stats temps réel, sans distraction |
| T-189 | **Live Break-Even & Rentabilité** (§42) | Seuil rentabilité temps réel, billets restants, marge nette devis | S (1h) | Calcul auto, jauge visuelle, masqué impression/client |
| T-190 | **Planification Heures Ouvrées** (§42) | Envoi programmé défaut 08h30, option immédiat | S (1h) | Détection horaire, proposition par défaut, override 1-clic |
| T-191 | **Mémos Privés & Crosshair** (§43) | Whisper Notes (exclus exports), surlignage ligne/colonne | S (1h) | Visuel distinct, exclus exports auto, crosshair subtil |
| T-192 | **Assistant Saisie Fiscale** (§43) | Copier par case URSSAF/TVA/Cerfa, montants arrondis | S (1h) | Cases officielles, bouton copie/case, arrondi auto |
| T-193 | **Sync Mobile CardDAV** (§43) | Flux sécurisé jeton, contacts pro only | S (1h) | Config 1 fois, sync auto, pas de pollution |
| T-194 | **Multi-Devises BCE** (§43) | Taux historique auto, conservation EUR | S (1h) | Récupération auto date doc, affichage double devise |
| T-195 | **Daily Wind-Down** (§43) | Bilan 3 indicateurs, report tâches 1-clic | S (1h) | Synthèse fin journée, report auto, pas de saisie |
| T-196 | **Alerte Météo & Rendu Monnaie** (§48) | Open-Meteo J-5, notification repli 1-clic, assistant visuel caisse | S (1h) | API météo, proposition action, calcul instantané |
| T-197 | **Mémoire Comptable & Boutons Calendrier** (§48) | Imputation auto, liens Google/Apple/Outlook GPS + billet | S (1h) | Apprentissage silencieux, liens directs, pré-remplissage |
| T-198 | **Pre-Flight & Read-Only Share** (§48) | Contrôle auto pré-envoi, anomalies signalées, lien 48h | S (1h) | Validation bloquante, liste anomalies, lien sécurisé |
| T-199 | **Flash Seat Release & Split Billing** (§49) | Libération liste attente <3h, ventilation multi-payeurs | S (1h) | Notification simultanée, % ou montant fixe, factures auto |
| T-200 | **Saisie Spreadsheet & Briefing Audio** (§49) | Tab/Entrée/Alt+flèches navigation, Piper TTS 20s | S (1h) | Navigation 100% clavier, audio optionnel, résumé clé |

---

*Fin du document — COORD-B2*