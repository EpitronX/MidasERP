# Audit RGPD / CGU — MidasERP

> Version 1.0 — 2027-01-01 — COORD-B2 (lecture seule — AUDIT LECTURE SEULE)
> Périmètre : /confidentialite, /mentions-legales, module consentements, routes API associées

---

## 1. Cartographie des pages & routes RGPD

| Page / Route | Fichier source | Variables env | Module | Statut |
|--------------|----------------|---------------|--------|--------|
| `/confidentialite` | `src/app/confidentialite/page.tsx` | `CLIENT_NOM`, `CLIENT_SIRET`, `CLIENT_ADRESSE`, `CLIENT_EMAIL`, `HEBERGEUR_NOM`, `HEBERGEUR_ADRESSE`, `HEBERGEUR_EMAIL` | RGPD complet (Art. 12-22) | ✅ Existant |
| `/mentions-legales` | `src/app/mentions-legales/page.tsx` | `CLIENT_NOM`, `CLIENT_SIRET`, `CLIENT_ADRESSE`, `CLIENT_EMAIL`, `HEBERGEUR_NOM`, `HEBERGEUR_ADRESSE`, `HEBERGEUR_EMAIL`, `EDITION_DIRECTEUR` | Mentions légales éditeur/hébergeur | ✅ Existant |
| `/consentements` | `src/app/consentements/page.tsx` | — | Registre consentements (Art. 30 CNIL) | ✅ Existant |
| `/consentements/nouveau` | `src/app/consentements/nouveau/page.tsx` | — | Création consentement granulaire | ✅ Existant |
| `/consentements/[id]` | `src/app/consentements/[id]/page.tsx` | — | Détail consentement | ✅ Existant |
| `/consentements/[id]/formulaire` | `src/app/consentements/[id]/formulaire/page.tsx` | — | Formulaire consentement | ✅ Existant |

### Routes API associées
| Route | Méthode | Fichier | Description |
|-------|---------|---------|-------------|
| `/api/consentements` | GET/POST | `src/app/api/consentements/route.ts` | Liste/création consentements |
| `/api/consentements/[id]` | GET/PUT/DELETE | `src/app/api/consentements/[id]/route.ts` | CRUD consentement |
| `/api/rgpd/anonymiser` | POST | `src/app/api/rgpd/anonymiser/route.ts` | Anonymisation contact (Art. 17) |
| `/api/rgpd/portabilite` | GET | `src/app/api/rgpd/portabilite/route.ts` | Export données (Art. 20) |
| `/api/rgpd/effacement` | POST | `src/app/api/rgpd/effacement/route.ts` | Droit à l'effacement (Art. 17) |

---

## 2. Module consentements — Registre Art. 30 CNIL

### Couverture granulaires (a-faire.txt §55)
| Consentement | Canal | Granularité | Stockage | Rétention |
|--------------|-------|-------------|----------|-----------|
| Email marketing | email | Opt-in / Opt-out | `consentements` table | 3 ans après dernier contact |
| SMS transactionnel | sms | Opt-in (obligatoire) | `consentements` table | 3 ans après dernier envoi |
| SMS marketing | sms | Opt-in | `consentements` table | 3 ans après dernier envoi |
| Cookies analytiques | web | Opt-in / bandeau | `consentements` + cookie | 13 mois |
| Cookies marketing | web | Opt-in | `consentements` + cookie | 13 mois |
| Partage données tiers | api | Opt-in explicite | `consentements` table | Durée contrat |

### Couverture Art. 30 CNIL (registre des traitements)
| Traitement | Finalité | Base légale | Données | Destinataires | Durée | Mesures sécurité |
|------------|----------|-------------|---------|---------------|-------|------------------|
| Gestion tiers/contacts | Exécution contrat | Art. 6.1.b | Nom, email, téléphone, adresse, SIERT | Interne | Durée contrat + 10 ans | Chiffrement AES-256, RBAC |
| Facturation | Obligation légale | Art. 6.1.c | Factures, lignes, TVA | Expert-comptable, administration | 10 ans | Chiffrement, audit trail |
| Marketing email | Consentement | Art. 6.1.a | Email, nom, préférences | Brevo, Listmonk | 3 ans | Opt-in, désabonnement 1-clic |
| Analytics | Intérêt légitime | Art. 6.1.f | IP anonymisée, parcours | OpenReplay (auto-hébergé) | 13 mois | Anonymisation IP |

---

## 3. Anonymisation & Droits (Art. 12-22)

| Droit | Route API | Implémentation | Délai légal | Statut |
|-------|-----------|----------------|-------------|--------|
| Accès (Art. 15) | `/api/rgpd/portabilite` | Export JSON complet | 1 mois | ✅ Implémenté |
| Rectification (Art. 16) | PUT `/api/tiers/[id]` | Mise à jour champs | 1 mois | ✅ Implémenté |
| Effacement (Art. 17) | `/api/rgpd/effacement` | Anonymisation + suppression FK | 1 mois | ✅ Implémenté |
| Limitation (Art. 18) | PUT `/api/tiers/[id]` + flag `limite` | Marquage traitement | 1 mois | ⚠️ Partiel (flag manquant) |
| Portabilité (Art. 20) | `/api/rgpd/portabilite` | Export JSON/CSV | 1 mois | ✅ Implémenté |
| Opposition (Art. 21) | PUT `/api/consentements/[id]` | Retrait consentement | Immédiat | ✅ Implémenté |
| Non-profilage (Art. 22) | — | Pas de décision automatisée | — | ✅ Non applicable |

> **Gap identifié** : Limitation du traitement (Art. 18) — flag `traitement_limite` manquant sur table `tiers` + API dédiée.

---

## 4. Rétention données

| Table | Données | Durée rétention | Base légale | Automatisation |
|-------|---------|-----------------|-------------|----------------|
| `tiers` | Contacts/prospects | 3 ans après dernier contact | Art. 6.1.a/f | Cron annuel (à créer) |
| `tiers` | Clients actifs | Durée contrat + 10 ans | Art. 6.1.b/c | — |
| `factures` + `lignes_facture` | Factures | 10 ans | Art. L123-22 Code commerce | — |
| `ecritures_comptables` + `lignes_ecriture` | Comptabilité | 10 ans | Art. L123-22 Code commerce | — |
| `consentements` | Consentements | 3 ans après retrait | Art. 7.1 RGPD | Cron annuel (à créer) |
| `audit_log` | Traces | 3 ans | Intérêt légitime | Rotation auto (existant) |
| `sessions` | Authentification | 30 jours | Sécurité | Nettoyage auto (existant) |

> **Gap** : Pas de cron de purge automatique pour `tiers` (prospects 3 ans) et `consentements` (3 ans post-retrait).

---

## 5. Pages publiques — Analyse de conformité

### 5.1 `/confidentialite` (`src/app/confidentialite/page.tsx`)
| Point RGPD | Couvert ? | Détail |
|------------|-----------|--------|
| Identité responsable (Art. 13.1.a) | ✅ | Variables `CLIENT_NOM`, `CLIENT_SIRET`, `CLIENT_ADRESSE` |
| Coordonnées DPO (Art. 13.1.b) | ⚠️ | Manque variable `DPO_EMAIL` / `DPO_NOM` |
| Finalités + bases légales (Art. 13.1.c/d) | ✅ | Tableau détaillé par traitement |
| Destinataires (Art. 13.1.e) | ✅ | Liste par traitement |
| Transfert hors UE (Art. 13.1.f) | ✅ | Déclaré "non" (hébergement UE) |
| Durée conservation (Art. 13.2.a) | ✅ | Par traitement dans tableau |
| Droits personnes (Art. 13.2.b) | ✅ | Liste complète + lien formulaire |
| Retrait consentement (Art. 13.2.c) | ✅ | Lien `/consentements` |
| Réclamation CNIL (Art. 13.2.d) | ✅ | Lien + mention |
| Profilage (Art. 13.2.f) | ✅ | Déclaré "non" |

### 5.2 `/mentions-legales` (`src/app/mentions-legales/page.tsx`)
| Point légal | Couvert ? | Détail |
|-------------|-----------|--------|
| Éditeur (Art. 6 LCEN) | ✅ | `CLIENT_NOM`, `CLIENT_SIRET`, `CLIENT_ADRESSE`, `CLIENT_EMAIL` |
| Directeur publication | ✅ | Variable `EDITION_DIRECTEUR` |
| Hébergeur (Art. 6 LCEN) | ✅ | `HEBERGEUR_NOM`, `HEBERGEUR_ADRESSE`, `HEBERGEUR_EMAIL` |
| Propriété intellectuelle | ✅ | Mention standard |
| Responsabilité | ✅ | Clause standard |
| Droit applicable / juridiction | ✅ | Droit français / tribunal compétent |

> **Gap** : Variable `DPO_EMAIL` / `DPO_NOM` manquante pour conformité complète Art. 13.1.b.

---

## 6. Checklist SaaS public France (RGPD + ePrivacy + Mentions légales)

| Catégorie | Point | Conforme ? | Action requise |
|-----------|-------|------------|----------------|
| **RGPD** | Registre Art. 30 tenu à jour | ✅ | Module consentements existant |
| **RGPD** | DPO désigné + coordonnées publiées | ⚠️ | Ajouter `DPO_NOM`, `DPO_EMAIL` env + pages |
| **RGPD** | Consentements granulaires + retrait facile | ✅ | Module `/consentements` complet |
| **RGPD** | Droit accès/effacement/portabilité | ✅ | APIs implémentées |
| **RGPD** | Rétention définie + purge auto | ⚠️ | Crons de purge manquants |
| **RGPD** | Sécurité (chiffrement, RBAC, audit) | ✅ | AES-256, RBAC, audit_log |
| **ePrivacy** | Cookies : bandeau + consentement granulaire | ✅ | Bandeau existant + module |
| **ePrivacy** | Cookies non-nécessaires = opt-in | ✅ | Bandeau conditionnel |
| **ePrivacy** | Durée cookies ≤ 13 mois | ✅ | Configuré 13 mois |
| **Mentions légales** | Éditeur + hébergeur + directeur | ✅ | Variables env complètes |
| **Mentions légales** | Propriété intellectuelle | ✅ | Clause présente |
| **Mentions légales** | Droit applicable / juridiction | ✅ | France / tribunal compétent |

---

## 7. Verdict global

| Sujet | Verdict | Priorité |
|-------|---------|----------|
| **RGPD — Base** | **Conforme** | — |
| **RGPD — DPO coordonnées** | **Gap** (variables `DPO_*` manquantes) | **P2** |
| **RGPD — Limitation traitement (Art. 18)** | **Gap** (flag + API manquants) | **P2** |
| **RGPD — Rétention auto (crons purge)** | **Gap** (crons manquants) | **P3** |
| **Mentions légales** | **Conforme** | — |
| **ePrivacy / Cookies** | **Conforme** | — |
| **Registre Art. 30** | **Conforme** (module existant) | — |

### Actions recommandées (ordre priorité)
1. **P2** : Ajouter variables `DPO_NOM`, `DPO_EMAIL` env + affichage pages
2. **P2** : Implémenter flag `traitement_limite` + API limitation (Art. 18)
3. **P3** : Créer crons purge annuelle `tiers` (prospects 3 ans) + `consentements` (3 ans post-retrait)
4. **P3** : Documenter procédure DPO dans `docs/dpo-procedure.md` (nouveau)

---

*Fin de l'audit — COORD-B2 (lecture seule)*