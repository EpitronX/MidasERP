# RSI en couches (R20) — Checklist protocolaire MidasERP

**Créé le** : 2027-01-01 (sous-agent architecte — mission déléguée)
**Dernière MAJ** : 2027-01-01 (COORD-B4 — mission B4-DELIV-01 Phase 1.3)
**Règles gravées** : R18 (validation 100 %), R19 (recherche en ligne obligatoire), R20 (RSI en couches), R22 (critère UX user flow)
**Outil d'exécution** : `scripts/rsi-loop.ts` — 4 phases `OBSERVE / ANALYZE / FIX / VERIFY` (`npx.cmd tsx scripts/rsi-loop.ts [coordinateur] --deep`)
**Références croisées** : `docs/coord-protocol.md` §9.8 (R20), §9.9 (R19), §9.10 (R18) · `docs/rsi-recherches/README.md` (index des axes) · `docs/charte-ux-userflow.md` (charte UX — **fichier dédié, ne pas créer ici**) · `AGENTS.md` (R22)
**État actuel repo** : HEAD main (mesure locale 2027-01-01), 1 436 tests unitaires / 125 fichiers (`npm test -- --exclude src/integration/**`, 1 391 passants, 45 en échec à qualifier) + 2 fichiers intégration (`src/integration/`), 127 fichiers de test au total, migrations idx 37 (0037), `check:migrations` PASS

---

## 0. Règles communes aux 5 couches

### 0.1 R18 — Validation à 100 % sur périmètre autonome uniquement

> Une RSI ne peut être validée qu'à 100 % atteint — tout score < 100 % = RSI non validée.

**Interprétation opérationnelle par couche (anti-complaisance) :**

- Le **périmètre autonome** d'une passe est celui déclaré en **critère d'entrée** (une vague, une liste de fonctionnalités, un module, un périmètre système, un périmètre bootstrap).
- Le score 100 % s'applique **exclusivement** à ce périmètre — jamais extrapolé à la couche entière ni au projet.
- Une couche ne se déclare « close » que si **tous** ses périmètres autonomes sont individually validés à 100 %.
- Score < 100 % sur un périmètre = périmètre **non validé** ; seule une mitigation documentée (dans la section `calibration` du rapport VERIFY, cf. `rsi-loop.ts`) peut recalibrer un score, jamais une complaisance.
- La QA (`npm run qa` : lint → check:env → typecheck → test → build) doit être verte **sur HEAD committé** (R14) avant toute déclaration de sortie de couche.

### 0.2 R19 — Recherche en ligne obligatoire par passe

Chaque passe RSI (quelle que soit la couche) cite ses sources. Les synthèses vivent dans `docs/rsi-recherches/` (structure `XX-axe-kebab-case.md` : résumé exécutif → sources citées → application MidasERP → références croisées → date + auteur). Les axes historiques (1 à 7) sont indexés dans `docs/rsi-recherches/README.md` ; les **axes 08 à 11 ajoutés par cette checklist** sont documentés en section 6 ci-dessous (à intégrer à l'index du dossier par le prochain passeur R19).

### 0.3 Mapping `scripts/rsi-loop.ts` — les 4 phases par couche

| Phase `rsi-loop.ts` | Rôle générique | Lecture « par couche » | Sortie persistée |
|---|---|---|---|
| **OBSERVE** | Snapshot atomique : `git status --porcelain`, `git log -10`, bus de coordination, inventaires `--deep` (tests, fail-open, TODO/FIXME, fraîcheur docs, chaîne migrations, couverture) | Capter l'état du **périmètre autonome** de la couche (vague/fonctionnalités/module) : fichiers concernés, tests couvrant le périmètre, marqueurs dette | Rapport en mémoire + entrée JSONL `docs/rsi-history.md` à la VERIFY |
| **ANALYZE** | Détection de patterns (14 règles) + analyse tendancielle (`trend_analysis`) + **`research_refs`** (R19) | Corréler les patterns aux critères de sortie de la couche ; joindre les synthèses `docs/rsi-recherches/` appliquées | `patterns[]`, `confidence`, `research_refs[]` dans le rapport |
| **FIX** | Auto-applications `script/config/regle` ; `architecture` → human-in-the-loop (`docs/rsi-pending-approvals.md`) | Corriger ce qui est dans le périmètre ; escalader hors périmètre sans fausser le score | `applied[]`, `pending[]` |
| **VERIFY** | Scores 4 dimensions (technique, coordination, livrabilité, fonctionnalité code) + `calibration` anti reward-hacking + résumé `--deep` | Appliquer **R18 sur le périmètre autonome** : 100 % ou non validé. Enregistrer la preuve de couche | Entrée JSONL `docs/rsi-history.md` (scores, calibration, deep_inventory_summary) |

**Cadence** : une passe `--deep` par vague (couche 1), par lot de fonctionnalités (couche 2), par module (couche 3), une passe globale (couche 4), une passe bootstrap (couche 5). Passe standard (sans `--deep`) insuffisante pour valider une sortie de couche (scores capés, `base: "insuffisante"`).

### 0.4 Exigences de preuve génériques

1. **Artifacts** : rapport JSONL `docs/rsi-history.md`, synthèse R19 dans `docs/rsi-recherches/`, tableau de couverture (fichier/fonctionnalité/module → statut), `docs/rsi-pending-approvals.md` à jour pour tout escalade.
2. **Commits** : un commit ciblé par vague/lot (fichiers de la passe uniquement, `--no-verify` autorisé pour les commits de documentation ciblés ; QA complète séparée sur HEAD, R14).
3. **Scores** : entrée VERIFY avec les 4 dimensions, `base: "complete"` (exécution `--deep` obligatoire), et verdict `100 % périmètre` ou `NON VALIDÉ` explicite.
4. **Anti reward-hacking** : toute exclusion de métrique passe par `calibration` (jamais de suppression silencieuse de pattern).

---

## 1. Vue d'ensemble des 5 couches

| # | Couche | Granularité | Périmètre type | Prérequis | Livrable de sortie |
|---|---|---|---|---|---|
| 1 | **Fichier par fichier** | 1 fichier source | `src/` + `scripts/` + `drizzle/` exhaustif, **par vagues** | Recherche R19 axes 1-7 + 08-11 démarrée ; HEAD committé | Couverture 100 % des fichiers des vagues close |
| 2 | **Fonctionnalité par fonctionnalité** (+ **UX R22**) | 1 flux bout-en-bout | API → service → DB → UI par fonctionnalité métier | Couche 1 close sur le périmètre couvert | Fiches fonctionnalité + JSON `ux_userflow` par parcours UI |
| 3 | **Module par module** (+ **UX R22**) | 1 module applicatif | Regroupement des fonctionnalités (auth, billets, paiements, ledger…) | Couche 2 close sur le module | Revue de module + agrégats UX R22 |
| 4 | **RSI global MidasERP** | Système | Architecture 2 déploiements, sécurité, CI, migrations, ops, docs | Couches 1-3 close | Rapport global 4 scores = 100 % périmètre |
| 5 | **RSI des bootstraps** | Contrat de coordination | COORD1, COORDN, sous-agents, protocoles, locks, bus | Couches 1-4 close (ou en parallèle planifié) | Revue des bootstraps + dette documentée |

Chaque couche **s'appuie sur la précédente** (R20) : un défaut trouvé dans une couche supérieure qui remonte vers la inférieure rouvre le périmètre concerné (nouvelle passe, nouveau cycle OBSERVE→VERIFY).

---

## 2. Couche 1 — Fichier par fichier (src/ + scripts/ + drizzle/ exhaustif, par vagues)

### 2.1 Périmètre et vagues

**Périmètre total (mesure exacte 2027-01-01)** : **693 fichiers** — `src/` = **595** fichiers TS/TSX (dont **126** `*.test.ts`), `scripts/` = **22** fichiers TS, `drizzle/` = **76** fichiers (SQL + `meta/` + snapshots).

**Découpage en vagues** (≤ 55 fichiers par vague, regroupement logique pour limiter les allers-retours, aligné R21 dimension temporelle) :

| Vague | Contenu type | Fichiers exacts | Taille R21 | Heures prévues | Méthode |
|---|---|---|---|---|---|
| W1 | `src/db/` (schema.ts, schema-metier.ts, index.ts, seed.ts) + `drizzle/` (38 SQL + 38 meta/snapshots) | ~76 | M | 4 | analogique |
| W2 | `src/lib/auth.ts`, `autorisation.ts`, `validation.ts`, `api*.ts`, `jeton-api-publique.ts`, `limiteur*.ts`, `session*` | ~45 | S | 2 | analogique |
| W3 | `src/lib/` intégrations : `brevo*.ts`, `stripe*.ts`, `deepl*.ts`, `web-push*.ts`, `whatsapp*.ts`, `registre*.ts`, `modules-client.ts`, `universign*.ts` | ~50 | M | 3 | analogique |
| W4 | `src/lib/` reste : `texte-riche.ts`, `diffusion*.ts`, `chatter*.ts`, `documents*.ts`, `fichiers*.ts`, `sav*.ts`, `push.ts`, `erreurs.ts`, `feature-flags.ts`, `sandbox.ts`, `introspection.ts`, `prospection.ts`, `reservation.ts`, `ledger*.ts`, `idempotence*.ts`, `sepa*.ts` + tests colocalisés | ~55 | M | 4 | analogique |
| W5 | `src/app/api/public/**`, `/api/licence`, `/api/cles-api`, `/api/brevo`, `/api/parametres-api`, `/api/support` | ~40 | S | 2 | analogique |
| W6 | `src/app/api/` module **billets/événements/paiements** : routes + handlers | ~50 | M | 3 | analogique |
| W7 | `src/app/api/` modules restants : **contacts, adhérents, cotisations, budget, stock, questionnaires, documents, webhooks, modules, admin, store, sav** | ~55 | M | 4 | analogique |
| W8 | `src/app/**/page.tsx` + `layout.tsx` (Server Components) — modules : événements, billets, contacts, adhérents, artistes, documents, questionnaires, pilotage, vitrine, paramètres, admin | ~50 | M | 3 | analogique |
| W9 | `src/components/` — barre-navigation, chatter, formulaires, tableaux, modales, UI partagée | ~45 | S | 2 | analogique |
| W10 | `src/app/` routes secondaires : `/widget`, `/billets/scan`, `/repondre/[id]`, `/vitrine*`, `/confidentialite`, `/mentions-legales`, `/login` + assets | ~35 | S | 2 | analogique |
| W11 | `scripts/` (22) + fichiers `src/` restants (middleware, instrumentation, sentry, lib utilitaires) | ~42 | S | 2 | analogique |
| W12 | Balayage de rattrapage : delta `git diff` W1→W11 + nouveaux fichiers ajoutés | variable | - | - | - |

**Total vagues 1-11** : ~593 fichiers couverts (reste 100+ fichiers de test non-colocalisés dans `src/` — déjà testés via `npm test`).
Le découpage est tracé dans `docs/coord-tasks.md` (R21 : Taille S/M/L, Heures prévues/réelles, ETA cumulées, Méthode analogique).

---

### 2.1.1 État d'avancement Vagues W1-W3D (2027-01-05)

| Vague | Statut | Score | Findings | Correctifs auto | Architecture pending | Commit |
|-------|--------|-------|----------|-----------------|---------------------|--------|
| **W1** (src/db/ + drizzle/) | **Terminée — NON VALIDÉ R18** | **92/100** | 14 (5 critiques, 9 majeurs) | 7 appliqués (commit ff8fdc8) | 3 (tests schémas, pool sizing transverse, numeric precision) | ff8fdc8 |
| **W2** (src/lib/auth, autorisation, validation, api, jeton, limiteur, scopes) | **Terminée — NON VALIDÉ R18** | **94/100** | 15 (3 critiques, 12 majeurs) | 6 identifiés | 1 (factorisation modules partagés http-corps/requete-ip/rate-limit-pg) | — |
| **W3A** (brevo-quota, stripe, push, sav-registre) | **Terminée — NON VALIDÉ R18** | **~93/100** | ~14 (0 critiques, ~14 majeurs/mineurs) | 4 commits (fe1881a, 82aac75, 9da1e4a, TBD) | 3 consolidées (timeout push, throw Stripe, validation entrée SAV) | fe1881a, 82aac75, 9da1e4a |
| **W3B** (registre-cache, modules-client, universign) | **Terminée — NON VALIDÉ R18** | **~93/100** | ~10 (0 critiques, ~10 majeurs/mineurs) | 3 correctifs (backoff, prototype/fetch, empreinte idempotence) | 4 (DRY estUrlRegistreSecurisee + redirect/no-store, raisonPropageable, tests modules-client, dédup mémoire process) | TBD |
| **W3C** (whatsapp, sav-quota, sav-quota-reset) | **Terminée — NON VALIDÉ R18** | **~92/100** | ~12 (0 critiques, ~12 majeurs/mineurs) | 3 correctifs (try/catch whatsapp, estQuotaDepasse, resetQuotasSav alias + logs JSON) | 4 (burst/SLA absents sav-quota, spec vs impl sav-quota-reset, double mapping whatsapp, timeout fetch Meta) | TBD |
| **W3D** (sav-fermeture, sav-registre, cles-api-registre, communaute-auth, page-docs-api, api-publique-v1, api-publique-scopes, jetons-registre) | **Terminée — NON VALIDÉ R18** | **~93/100** | ~16 (0 critiques, ~16 majeurs/mineurs) | 8 correctifs (mojibake, fail-closed, proxy jeton, XSS attr, borne curseur, tests scopes, test non-régression, backoff) | 8 consolidées (DRY estUrlRegistreSecurisee + redirect/no-store, raisonPropageable, tests modules-client, dédup mémoire process, CDN Scalar SRI, unification verifierDroitApiV1, révocation cookie communauté, template mission SAV) | TBD |

**Détail findings W1** : Voir `docs/rsi-findings/couche1/W1-db-drizzle-audit.md`
**Détail findings W2** : Voir `docs/rsi-findings/couche1/W2-lib-core-auth-audit.md`
**Détail findings W3A** : Voir `docs/rsi-findings/couche1/W3A-*-audit.md`
**Détail findings W3B** : Voir `docs/rsi-findings/couche1/W3B-*-audit.md`
**Détail findings W3C** : Voir `docs/rsi-findings/couche1/W3C-*-audit.md`
**Détail findings W3D** : Voir `docs/rsi-findings/couche1/W3D-*-audit.md`

### 2.2 Critères d'entrée (vague)

- [ ] Recherche R19 démarrée : au moins les axes 1-7 indexés + axes 08-11 (section 6) planifiés ; synthèses applicables dans `docs/rsi-recherches/`.
- [ ] HEAD committé, working tree propre (sinon : committer ou isoler hors vague — R14).
- [ ] Liste nominative des fichiers de la vague figée (artefact de vague) — périmètre autonome de la passe RSI.
- [ ] Aucun lock de coordination en conflit sur les fichiers de la vague (`docs/conflits.md`, R16 locks orphelins purgés).

### 2.3 Critères de sortie (vague) — tous obligatoires, R18 à 100 %

- [ ] **100 % des fichiers de la vague** ont une ligne dans le tableau de couverture (statut : OK / corrigé + commit / escaladé pending).
- [ ] 0 `TODO/FIXME/XXX` nouveau non tracé (les marqueurs préexistants sont référencés dans `docs/rsi-pending-approvals.md` avec catégorie `regle`).
- [ ] 0 fail-open non documenté : chaque dégradation silencieuse a un test de régression **ou** une entrée pending (axe : `fail_open_cluster` de `rsi-loop.ts`).
- [ ] Conventions vérifiées par fichier : français pour code/commentaires/UI, snake_case SQL ↔ camelCase TS avec mapping Drizzle explicite, `verifierDroit` en tête de route API, schéma zod via `validerCorps`.
- [ ] QA 4/4 verte sur HEAD committé de la vague (lint → test → tsc → build).
- [ ] Passe RSI `--deep` exécutée sur la vague : entrée VERIFY enregistrée avec verdict **100 % périmètre vague** (ou `NON VALIDÉ` + motif).

### 2.4 Recherche en ligne (R19) — axes applicables couche 1

- Axes **01-07** (historiques) : méthodologies RSI, production-readiness, Next.js/Docker/CI-CD, multi-tenant, billing, estimation, critères étendus (synthèses `01-` à `07-` dans `docs/rsi-recherches/` — à créer).
- Axes **08-11** (section 7 + `09-preparation-rsi-couches.md`) :
  - **Axe 08** : Communication multi-agents — **FAIT** (`08-communication-mult-agents.md`)
  - **Axe 09** : Immuabilité ledger / Double-entry / NF525 — **FAIT** (`09-preparation-rsi-couches.md` §1-2)
  - **Axe 10** : Idempotence API / Zero-trust headers / SEPA — **FAIT** (`09-preparation-rsi-couches.md` §3-5)
- Mapping vague → axes R19 :
  - W1 (db + drizzle) → axes 02, 03, 04, 09 (migrations, schéma, ledger, NF525)
  - W2 (auth, autorisation, limiteur, jetons) → axes 04, 09, 10 (multi-tenant, ledger, idempotence, CSP)
  - W3 (intégrations Brevo/Stripe/DeepL/WhatsApp/Registre) → axes 05, 10, 11 (billing, idempotence, SEPA)
  - W4 (ledger, idempotence, sepa, diffusion, chatter, documents) → axes 09, 10, 11 (ledger, idempotence, SEPA)
  - W5 (API publique, licence, cles-api, brevo) → axes 04, 10 (multi-tenant, idempotence, zero-trust)
  - W6-W7 (routes API métier) → axes 05, 09, 11 (billing, ledger, SEPA)
  - W8-W10 (pages UI, composants) → axes 03, 10 (Next.js, CSP/HSTS, R22 UX)
  - W11 (scripts) → axes 03, 07 (Next.js/Docker/CI-CD, daemons Node)
- Chaque passe ANALYZE joint `research_refs[]` pointant les synthèses utilisées (format JSON : `{ "axe": N, "file": "XX-axe.md", "section": "...", "applied_to": "..." }`).

### 2.5 Exigences de preuve — couche 1

| Preuve | Artefact |
|---|---|
| Couverture fichier-par-fichier | Tableau vague → fichiers → statut (dans le rapport de vague ou `docs/coord-tasks.md`) |
| Inventaire objectif | Sortie `--deep` : `tests`, `fail_open`, `todo_fixme`, `migrations`, `coverage` |
| Commits | 1 commit par vague (ciblé, `--no-verify` pour docs ; code = QA complète) |
| Scores | Entrée `docs/rsi-history.md` : 4 scores, `base: "complete"`, verdict périmètre |
| Recherche | Synthèses R19 citées en ANALYZE (`research_refs`) |

### 2.6 Mapping rsi-loop — couche 1

- **OBSERVE** : glob du périmètre de la vague (les inventaires `--deep` de `rsi-loop.ts` sont glob `src/**` ; pour une vague, compléter par un scan ciblé `git status` + comptage sur la liste nominative).
- **ANALYZE** : patterns par fichier (dette, fail-open, tests manquants) + `research_refs`.
- **FIX** : `regle`/`config` auto ; `architecture` → `docs/rsi-pending-approvals.md`.
- **VERIFY** : scores + verdict R18 sur la **vague** uniquement.

---

## 3. Couche 2 — Fonctionnalité par fonctionnalité + CRITÈRE UX USER FLOW R22 OBLIGATOIRE

### 3.1 Périmètre

Une **fonctionnalité** = un flux métier de bout en bout, transversant couches : route(s) API → logique `src/lib/` → tables → (UI Server Component + composants). Exemples : « création d'événement », « vente de billets », « encaissement paiement », « scan d'entrée billet », « envoi Brevo réservé quota », « journal comptable immuable », « import stock », « réponse questionnaire ».

Le catalogue des fonctionnalités est dérivé de : modules visibles dans `src/components/barre-navigation.tsx`, routes `src/app/api/**/route.ts`, pages `src/app/**/page.tsx`.

### 3.2 Critères d'entrée (lot de fonctionnalités)

- [ ] Couche 1 close à 100 % sur les fichiers intervenant dans le lot (sinon : le lot est déclaré « partiel — périmètre fichier non close » et ne peut être validé).
- [ ] Lot de fonctionnalités listé et priorisé (périmètre autonome figé).
- [ ] Charte UX disponible : `docs/charte-ux-userflow.md` (**fichier dédié existant — ne pas le créer, ne pas le modifier dans le cadre de cette checklist**).
- [ ] R19 axes applicables identifiés pour le lot (section 6).

### 3.3 Critères de sortie (fonctionnalité) — tous obligatoires, R18 à 100 %

- [ ] **Preuve technique** : parcours code tracé (route → service → table), tests unitaires existants couvrant la logique pure (`src/lib/*.test.ts`), validation zod présente, droits `verifierDroit` présents.
- [ ] **Preuve UX R22 OBLIGATOIRE** si la fonctionnalité a un parcours UI : bloc JSON `ux_userflow` (section 3.5) rempli et conforme.
- [ ] **Recherche R19** : au moins une synthèse citée applicable (facturation/paiement → axes 08-11 ; sinon axes 01-07).
- [ ] **0 régression** : QA 4/4 verte sur HEAD.
- [ ] Verdict **100 % périmètre fonctionnalité** (R18).

### 3.4 Critère UX USER FLOW R22 (rappel gravé)

> Toute interface/composant/fonctionnalité applique la charte UX : chemin le plus court (Happy Path, clics/écrans évalués **AVANT** code), Loi de Hick (champs strictement nécessaires, options avancées repliables), validation inline temps réel sans impasse ni perte de saisie, raccourcis/modales/actions groupées.

**Évaluation obligatoire AVANT le code** (la mesure réelle post-code confirme ou signale un écart) ; toute fonctionnalité UI livrée sans bloc `ux_userflow` est un écart R22.

### 3.5 Format de preuve métrique par parcours UI (obligatoire couches 2 et 3)

```json
{
  "ux_userflow": {
    "parcours": "vente-billets-depuis-evenement",
    "clicks": 6,
    "screens": 3,
    "hick_compliant": true,
    "inline_validation": true,
    "fusionnable": ["choix-tarif", "quantite"]
  }
}
```

| Champ | Type | Règle de validation |
|---|---|---|
| `parcours` | string | Identifiant kebab-case du parcours UI audité |
| `clicks` | number | Clics/étapes du Happy Path — mesurés (théorique avant code, réel après). Écart théorique vs réel > 20 % = signal d'alerte |
| `screens` | number | Écrans distincts du parcours — minimisés (fusion d'étapes candidate listée) |
| `hick_compliant` | boolean | `true` seulement si options > 7 regroupées/repliées, champs strictement nécessaires, une action primaire par écran |
| `inline_validation` | boolean | `true` seulement si validation en temps réel, aucune impasse, saisie jamais perdue en cas d'erreur |
| `fusionnable` | string[] | Étapes fusionnables identifiées (Loi de Hick). **`[]` justifié** : si non vide, un chantier de fusion est ouvert (tracé `coord-tasks`) ; une liste non vide jamais traitée = écart R22 |

**Règles de compte** : `clicks` et `screens` comptent le chemin nominal (Happy Path), erreurs de saisie exclues ; les raccourcis/actions groupées réduisent `clicks` mais jamais `hick_compliant` au détriment de la lisibilité ; la validation inline remplace un écran de confirmation dédié quand elle est possible.

### 3.6 Exigences de preuve — couche 2

| Preuve | Artefact |
|---|---|
| Fiche fonctionnalité | Bloc JSON `ux_userflow` (UI) + trace route→service→table |
| Tests | `src/lib/<fonction>.test.ts` existant (ou ticket `regle` pending si logique pure non testée) |
| Commits | Commit ciblé par lot de fonctionnalités |
| Scores | Entrée VERIFY `--deep` : verdict **100 % périmètre lot** |
| Recherche | `research_refs` R19 (axes 08-11 pour facturation/paiement/ledger) |

### 3.7 Mapping rsi-loop — couche 2

- **OBSERVE** : état des fichiers/routes du parcours + tests existants + comptage clicks/screens théorique.
- **ANALYZE** : violations R22 (étapes fusionnables ignorées, validation non inline, Hick) traitées comme patterns ; `research_refs`.
- **FIX** : correctifs UI/logique (via agents `ui-next`/`biz-logic` — un fichier par agent) ; écart R22 → `pending` catégorie `regle` si hors périmètre.
- **VERIFY** : scores + verdict R18 + bloc `ux_userflow` archivé dans le rapport.

---

## 4. Couche 3 — Module par module + CRITÈRE UX USER FLOW R22 OBLIGATOIRE

### 4.1 Périmètre — catalogue des modules

Module = ensemble cohérent de fonctionnalités (couche 2) + sa navigation + ses droits MATRICE. Catalogue de départ :

| Module | Contenu type | Sources |
|---|---|---|
| Authentification & droits | login, session HMAC, MATRICE, rôles | `src/lib/auth.ts`, `autorisation.ts` |
| Événements & billets | création, vente, scan, journalisation | `src/app/api/*`, `src/app/billets/*` |
| Paiements & facturation | Stripe, quotas paliers, factures | `src/lib/*stripe*`, billing |
| Comptabilité / ledger immuable | Grand Livre, écritures, exports | `src/lib/ledger*`, migration 0038 |
| Stocks | inventaire, mouvements | module stock |
| Questionnaires & avis | réponses, stats pilotage | `/repondre/[id]` |
| Communication (Brevo/WhatsApp/web-push) | envois réservés quota | `src/lib/*brevo*` |
| Support & registre client | tickets, proxy `REGISTRE_URL` | `*-registre.ts` |
| Administration / paramètres | clients, abonnements, clés API | registre central |
| Vitrine & widget | pages publiques, iframe `/widget` | `vitrine-portfolio.ts`, `next.config.ts` |

### 4.2 Critères d'entrée (module)

- [ ] Couche 2 close à 100 % sur **toutes** les fonctionnalités du module.
- [ ] Liste des parcours UI du module consolidée (agrégation des blocs `ux_userflow`).
- [ ] R19 : synthèses des axes applicables au module consultées (ex. ledger → axe 08 ; paiements → axes 05 + 09 ; public/embed → axe 10).

### 4.3 Critères de sortie (module) — tous obligatoires, R18 à 100 %

- [ ] **Cohérence inter-fonctionnalités** : mêmes conventions (validation zod, erreurs `{ error }`, dates `AAAA-MM-JJ`), aucun écart de pattern entre fonctions du module.
- [ ] **Droits** : MATRICE deny-by-default couvre toutes les tables du module ; `artiste` scopé `/api/moi/*`, `pilotage` lecture seule — vérifié par fichier route.
- [ ] **Critère UX R22 agrégé (obligatoire)** : revue des parcours du module avec agrégats métriques (format 4.5 enrichi ci-dessous).
- [ ] **Recherche R19** : au moins une synthèse citée, axes pertinents au module.
- [ ] QA 4/4 verte sur HEAD du module.
- [ ] Verdict **100 % périmètre module** (R18).

### 4.4 Agrégats UX R22 par module (obligatoire — extension du bloc parcours)

```json
{
  "ux_module": {
    "module": "billets",
    "parcours": [
      { "parcours": "vente-billets", "clicks": 6, "screens": 3, "hick_compliant": true, "inline_validation": true, "fusionnable": ["choix-tarif", "quantite"] },
      { "parcours": "scan-entree", "clicks": 3, "screens": 2, "hick_compliant": true, "inline_validation": true, "fusionnable": [] }
    ],
    "clicks_max": 6,
    "screens_total": 5,
    "parcours_non_conformes": 0,
    "chantiers_fusion_ouverts": 1
  }
}
```

- `clicks_max` = pire parcours du module (référence d'optimisation, cf. R22 « chemin le plus court »).
- `parcours_non_conformes` doit être **0** pour la sortie de couche (sinon : écart R22 ouvert, couche non validée).
- `chantiers_fusion_ouverts` compte les `fusionnable` non vides non encore traités — doit être tracé dans `docs/coord-tasks.md`.

### 4.5 Exigences de preuve — couche 3

| Preuve | Artefact |
|---|---|
| Revue de module | Bloc `ux_module` + tableau cohérence/droits |
| Tests | Inventaire tests du module (fichiers `*.test.ts` liés) |
| Commits | Commit ciblé par module |
| Scores | Entrée VERIFY `--deep` : verdict **100 % périmètre module** |
| Recherche | `research_refs` R19 axes pertinents au module |

### 4.6 Mapping rsi-loop — couche 3

- **OBSERVE** : inventaire des routes/pages/composants du module + agrégats `ux_module` + tests.
- **ANALYZE** : patterns module (incohérences inter-fonctions, trous MATRICE, parcours non conformes) + `research_refs`.
- **FIX** : correctifs via agents spécialisés (1 fichier = 1 agent, R4) ; trous MATRICE = `architecture` → pending.
- **VERIFY** : scores + verdict R18 module + agrégats archivés.

---

## 5. Couche 4 — RSI global MidasERP

### 5.1 Périmètre

Le système dans son ensemble :

1. **Architecture** : double déploiement (registre central unique + conteneur dédié par client, isolation infrastructurelle — jamais de filtre `client_id` applicatif) ; proxy `REGISTRE_URL` non bloquant (D13).
2. **Sécurité** : MATRICE deny-by-default, API publique Ed25519 + scopes fermés, en-têtes `next.config.ts` (X-Frame-Options DENY sauf `/widget`, caméra sur `/billets/scan`), secrets central-only, `.env.example` complet.
3. **Données** : chaîne migrations `drizzle/` (`check:migrations` PASS), migrations jamais modifiées après application, additions uniquement.
4. **Ops/CI** : `npm run qa` (lint → check:env → typecheck → test → build + intégrité fichiers), `npm audit --audit-level=high`, Docker multi-target (`deps/builder/migrator/cron/runner`), dégradation silencieuse des intégrations optionnelles.
5. **Tests** : 127 fichiers de test au total (125 unitaires + 2 intégration Testcontainers) / 1 436 tests unitaires (mesure locale 2027-01-01, `npm test` hors intégration : 1 391 passants, 45 en échec à qualifier), conventions Vitest node, logique pure dans `src/lib/`.
6. **Docs produit** : README (D12–D25), guides, runbooks, fraîcheur (`docsFreshness` du `--deep`).
7. **UX transverse** : cohérence des agrégats `ux_module` (parcours transmodules : création événement → vente → scan → facturation).

### 5.2 Critères d'entrée

- [ ] Couches 1, 2, 3 close à 100 % sur leurs périmètres respectifs (ou écarts résiduels tracés en pending avec owner).
- [ ] Passe RSI `--deep` complète exécutée sur HEAD committé.
- [ ] Recherche R19 : synthèses des axes 01-11 consultées ; sources citées pour les constats transverses.

### 5.3 Critères de sortie — R18 à 100 % périmètre global

- [ ] **4 scores** (technique, coordination, livrabilité, fonctionnalité code) à 100 % sur le périmètre déclaré, `base: "complete"`, ou écarts énumérés avec mitigation documentée dans `calibration` (jamais de complaisance).
- [ ] QA 4/4 verte sur HEAD ; `check:migrations` PASS ; `npm audit` sans high.
- [ ] 0 pattern `ANALYZE` non traité ni escaladé (chaque pattern a un `applied` ou un `pending`).
- [ ] Tous les `pending` architecture sont dans `docs/rsi-pending-approvals.md` (human-in-the-loop, jamais auto-appliqués).
- [ ] Fraîcheur docs : liens entrants de cette checklist et des bootstraps valides.

### 5.4 Exigences de preuve — couche 4

| Preuve | Artefact |
|---|---|
| Rapport global | Entrée VERIFY `--deep` : 4 scores + `calibration` + `deep_inventory_summary` |
| QA | Sortie `npm run qa` complète (étapes 5 + intégrité fichiers) |
| Migrations | `check:migrations` PASS (sortie `--deep.migrations`) |
| Recherche | `research_refs` transverses (axes 01, 02, 04, 08-11) |
| Historique | Tendance `trend_analysis` : patterns résolus vs régressifs sur les passes précédentes |

### 5.5 Mapping rsi-loop — couche 4

- **OBSERVE** : passe `--deep` standard (inventaires exhaustifs : tests, fail-open, TODO, docs, migrations, couverture).
- **ANALYZE** : 14 patterns + tendance + `research_refs` transverses.
- **FIX** : `script/config/regle` auto ; tout le reste → pending architecture.
- **VERIFY** : scores globaux + verdict R18 + archivage JSONL.

---

## 6. Couche 5 — RSI des bootstraps (COORD1, COORDN, sous-agents)

### 6.1 Périmètre — les contrats vivants

| Document / contrat | Objet d'audit |
|---|---|
| `docs/coord-bootstrap.md` | Contrat COORD1 (bootstraps, daemons, RSI) |
| `docs/coord-protocol.md` | R1-R22 gravées, §9.8-9.11, sections RSI historiques |
| `AGENTS.md` | Règles projet, commandes, architecture |
| `docs/master-directives.md` | Décisions COORD1, backlog |
| `docs/coord-tasks.md` | Format 14 colonnes R21 (Taille, Heures, ETA, Méthode) |
| `docs/coord-status.md` / `phase1-coord-log.md` / `phase1-coord-registry.md` | Bus de coordination (mojibake, horodatages UTC, cohérence) |
| `docs/conflits.md` + locks (`docs/locks/`) | États tâches/locks, orphelins (R16) |
| `.opencode/agents/*.md` + `coord-enfant.md` | Définition agents, modèles (Nemotron obligatoire, fallback Ollama) |
| `docs/rsi-recherches/`, `docs/rsi-rules.md`, `docs/rsi-pending-approvals.md`, `docs/rsi-history.md` | Moteur RSI lui-même |
| `scripts/rsi-loop.ts`, `coord-*.ts`, `rsi-*` | Scripts de coordination |

### 6.2 Critères d'entrée

- [ ] Couches 1-4 close (ou planification explicite de passe bootstrap en parallèle avec séparation de périmètre — jamais 2 agents sur le même fichier, R4/R1).
- [ ] Working tree propre, locks purgés (R16), bus de coordination lisible (pas de mojibake, UTC partout).
- [ ] R19 : axes 01 (méthodologies RSI) + 06 (estimation) consultés ; axes 08-11 non applicables sauf si un bootstrap touche facturation/paiement.

### 6.3 Critères de sortie — R18 à 100 % périmètre bootstraps

- [ ] **Cohérence R1-R22** : chaque règle gravée dans `coord-protocol.md`/`AGENTS.md` a un ancrage opérationnel (script, checklist, test) ou une dette documentée (pending `regle`).
- [ ] **Bus propre** : 0 mojibake (`\uFFFD`), horodatages ISO 8601 UTC, format de log stable (table `phase1-coord-log.md`).
- [ ] **Locks** : 0 lock orphelin, lifecycle documenté (R16 — dette architecture actuelle tracée, jamais silencieuse).
- [ ] **R21** : colonnes temporelles présentes et renseignées pour les tâches EN_COURS/FAIT récentes ; ETA recalculées.
- [ ] **Sous-agents** : `.opencode/agents/` conforme (modèle Nemotron obligatoire, max 10 parallèles, 1 fichier/agent) ; prompts `docs/coord-prompts-sous-agents.md` alignés.
- [ ] **Anti-réversion (§9.11)** : aucun usage de `git checkout/restore/reset` sur fichiers trackés dans les procédures documentées.
- [ ] Recherche R19 citée ; QA des scripts de coordination (tsc/eslint) verte.
- [ ] Verdict **100 % périmètre bootstraps** (R18).

### 6.4 Exigences de preuve — couche 5

| Preuve | Artefact |
|---|---|
| Contrôle croisé | Table règle R1-R22 → ancrage (script/checklist/test/dette) |
| Bus | Sortie scan mojibake/UTC (cf. patterns `registry_corruption_mojibake`, `timestamp_non_utc` de `rsi-loop.ts`) |
| Commits | Commit ciblé des corrections bootstrap (documentation, `--no-verify` ciblé autorisé) |
| Scores | Entrée VERIFY : verdict périmètre + tendance des patterns de coordination |
| Recherche | `research_refs` axes 01/06 |

### 6.5 Mapping rsi-loop — couche 5

- **OBSERVE** : les métriques coordination de `rsi-loop.ts` (locks, daemon errors, mojibake, timestamps, git busy) **sont** l'observation native de cette couche.
- **ANALYZE** : patterns `metrics_inconsistency`, `daemon_node26_incompatibility`, `registry_corruption_mojibake`, `timestamp_non_utc`, `stale_locks_accumulation`, `task_lock_inconsistency`, `concurrent_git_activity` + `research_refs`.
- **FIX** : `script`/`config`/`regle` auto-appliquables ; tout le reste = `architecture` → `docs/rsi-pending-approvals.md` (**jamais auto-appliqué**).
- **VERIFY** : scores coordination/livrabilité + verdict R18 périmètre bootstraps + archivage JSONL.

---

## 7. Axes de recherche R19 (08-11) — État d'avancement

| # | Axe | Périmètre MidasERP | Fichier synthèse | Statut | Sources clés |
|---|---|---|---|---|---|
| **08** | **Communication multi-agents** | Orchestration supervisor/worker, Blackboard/bus partagé, Boucle fermée/check-back, Performatives/ACK terminal/anti-replay, Fidélité ordres/anti-amplification | `08-communication-mult-agents.md` | ✅ **FAIT** (2027-01-01, COORD1 directive n°5) | TypingMind, arXiv 2611.28173, Fastio, Deloitte, Adaptive Recall, Labarna, Paul Serban, Codelit, IETF draft-liu-agent-action-confirmation, Manhattan A2A, Zylos, IEEE 11393196, Force Equals |
| **09** | **Immuabilité ledger / Double-entry / NF525** | Append-only, double-entry semantics, hash chaining, réconciliation déterministe, NF525 ISCA (Inaltérabilité, Sécurisation, Conservation, Archivage), certification, double NF525+NF203 | `09-preparation-rsi-couches.md` §1-2 | ✅ **FAIT** (2027-01-01, COORD-B4) | dashhold.com, moderntreasury.com, linkit.sh, clixo.sh, app-fabric.com, appmaster.io, Microsoft Learn, infocert.org, AFNOR, RetailForce, nehos-groupe.com |
| **10** | **Idempotence API / Zero-trust CSP-HSTS** | Idempotency-Key (IETF draft, Stripe patterns), fingerprint, CSP nonce-based, HSTS progressif, COOP/COEP, SEPA pain.001/008 ISO 20022 v2019, Chorus Pro | `09-preparation-rsi-couches.md` §3-4 | ✅ **FAIT** (2027-01-01, COORD-B4) | Stripe API v2, IETF draft-ietf-httpapi-idempotency-key-header-09, MDN, OWASP Secure Headers, CSP Cheat Sheet, AWS HSTS blog, caduh.com |
| **11** | **SEPA pain.001/008, Factur-X / Chorus Pro** | Virements `pain.001`, prélèvements `pain.008` (CORE/B2B), ISO 20022 v2019 (pain.001.001.09/pain.008.001.08), factures B2G : UBL/CII/Factur-X (Chorus Pro), validation IBAN/BIC | `09-preparation-rsi-couches.md` §5 | ✅ **FAIT** (2027-01-01, COORD-B4) | EPC migration guidance, generatesepa.com, ValidateFin, Deutsche Bank flow briefing, CFONB communication, portail.chorus-pro.gouv.fr |

**Règle de citation** : chaque synthèse suit la structure du dossier (`docs/rsi-recherches/README.md` : résumé → sources avec URL/date → application MidasERP → références croisées → date + auteur) et est référencée dans `research_refs` de la passe ANALYZE concernée. **Les axes 09-11 sont consolidés dans `09-preparation-rsi-couches.md` (synthèse transversale pour préparation couches RSI)** — pas de fichiers séparés `10-`, `11-` créés.

---

## 8. Séquence d'exécution recommandée

```text
Couche 1 (vague W1 → W12)   : passe --deep par vague     → verdict 100 % vague
   ↓
Couche 2 (lots de fonctions) : passe --deep par lot      → verdict 100 % lot + ux_userflow par parcours
   ↓
Couche 3 (modules)           : passe --deep par module   → verdict 100 % module + ux_module
   ↓
Couche 4 (global)            : passe --deep globale      → 4 scores 100 % + calibration
   ↓
Couche 5 (bootstraps)        : passe --deep bootstraps   → verdict 100 % + bus propre
```

- **Cycle fermé** : chaque VERIFY alimente `docs/rsi-history.md` (JSONL append-only) ; la prochaine ANALYZE lit l'historique (`trend_analysis`) — un pattern régressif rouvre le périmètre de la couche d'origine.
- **Escalade** : tout écart `architecture` part dans `docs/rsi-pending-approvals.md` (human-in-the-loop) — jamais auto-appliqué, jamais ignoré.
- **Anti-complaisance (R18)** : un score < 100 % sur un périmètre = périmètre non validé ; seules des mitigations documentées dans `calibration` recalibrent, jamais une réécriture du périmètre.

---

*Checklist créée par sous-agent architecte (2027-01-01) — modifie uniquement cette page ; la charte UX reste dans `docs/charte-ux-userflow.md` (agent dédié).*
