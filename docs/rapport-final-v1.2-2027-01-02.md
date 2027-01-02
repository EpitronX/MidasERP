# Rapport final v1.2 — MidasERP

**Date** : 2027-01-02  
**Auteur** : agent `opencode/iceman-free` (session enfant, mission « CLÔTURE RSI-Q4 T2 + RAPPORT FINAL COMPREHENSIF v1.2 → STOP », GO opérateur « termine le reste en autonomie »)  
**Portée** : clôture du programme autonome v1.2 (Tranche 1 + Tranche 2 billetterie) — rapport de livraison factuel, sourcé, sans publication de release (décision opérateur).  
**Base HEAD (source de vérité)** : `origin/main` `a01b970f25a74490106094c0abf22fc47e4bfd10` (« docs(rsi17): re-vérification indépendante T2 billetterie (RSI-Q4)… ») — docs-only au-dessus de `1d163515` (code identique).  
**Encodage** : UTF-8 sans BOM.  
**Sources primaires** : `docs/rsi-findings/rsi17-reverif-t2-2027-01-02.md` (+ note de clôture), `docs/backlog-priorise-2027-01-02.md`, `docs/rsi-history.md`, API GitHub Actions (runs cités), `git log`/`git show` origin/main, preuves byte-check.

---

## 1. Exécutif

### 1.1 Verdict global

| Bloc | Verdict | Score / statut | Source |
|---|---|---:|---|
| **RSI-Q4 Tranche 1 (BL-1)** | **BON — 3/3 VÉRIFIÉS** | **86/100** | Re-vérification RSI-Q4 T1 (consolidation programme v1.2) |
| **RSI-Q4 Tranche 2 (billetterie)** | **BON (technique) — 5/5 VÉRIFIÉS** | **85/100** | `docs/rsi-findings/rsi17-reverif-t2-2027-01-02.md` (audit indépendant, base figée `0a9edabe`, §9 : 0,20×90+0,15×85+0,20×95+0,15×78+0,15×72+0,15×86 = 85,05) |
| **Conditions de GO (3 P1 rsi17)** | **2/3 FERMÉES, 1/3 OUVERTE (bug workflow, pas migration)** | **GO CONDITIONNEL** | Note de clôture rsi17 (ce jour) + preuves §1.3 |
| **CI main (HEAD a01b970f)** | **VERT** | run #337 / id `53272270266` conclusion `success` | API GitHub Actions (head `a01b970f25a74490106094c0abf22fc47e4bfd10`, event push) |
| **Integration Tests (code T2)** | **VERT** | run 26 / id `53272015226` conclusion `success` | API GitHub Actions (head `1d1635157219cdd1b9cfcb44b68e13110a0b5805`) |
| **Migration Dry-Run (HEAD)** | **ROUGE — bug workflow** | run id `53272608626` conclusion `failure` | API GitHub Actions (workflow_dispatch, HEAD a01b970f) — diagnostic §1.3 |
| **Tests (dernier complet T2-d)** | **PASS** | **1813+ tests** (dernier complet T2-d) ; rsi17 revalide 8 fichiers / 157 tests ciblés T2 PASS | rsi17 §3 P1 + consolidation v1.2 |
| **Migrations** | **chaîne intacte** | `0000` → `0045` (journal idx 0→44 séquentiel, prevId contigus 0042→0045) | rsi17 §1.3 (`drizzle/meta/_journal.json` + snapshots origin/main) |

### 1.2 Synthèse exécutive

MidasERP v1.2 livre **deux tranches fonctionnelles** au-dessus de la base v1.1.0 :

- **Tranche 1 (BL-1)** : 8 pages publiques maquette (PUB-1/2, a11y verrouillée prouvée), relances Brevo (confirmation billet webhook idempotent, rappel J-1 cron, alerte quota 80 % avec gardes RampSend), dynamique UX (toggle dark/light, skeleton shimmer, 10 `loading.tsx` sur surfaces critiques, cascade, animation onglets), onboarding « Premier pas » (4 étapes, données réelles) + mode sobre + compteurs KPI animés (respect `prefers-reduced-motion`).
- **Tranche 2 (billetterie)** : grille tarifaire, quantité multi-billets transactionnelle, codes promo (remise serveur pure), remboursement idempotent (pattern store) et références Stripe persistées — soit les **3 trous GAP-1 #1→#3 fermés bout-en-bout**, avec migrations additives 0043/0044/0045 et correctif BOM T2-e.

Les 3 P1 ouverts par l'audit indépendant RSI-Q4 T2 (rsi17, base `0a9edabe`) sont traités ainsi à la clôture :
- **P1-1 BOM 0045** → **FERMÉ** (T2-e `1d163515`, preuve byte-check hex + durcissement runner).
- **P1-2 Integration Tests sur HEAD** → **FERMÉ** (run 26 `53272015226` SUCCESS sur `1d163515`, code identique à HEAD ; CI #337 vert sur a01b970f).
- **P1-3 Migration Dry-Run sur 0043→0045** → **OUVERT (bug workflow, PAS migration)** : le dry-run dispatché sur HEAD échoue (run `53272608626`) sur `sh: 1: tsx: not found` (exit 127) car `.github/workflows/migration-dryrun.yml` pose `NODE_ENV=production` globalement (ligne 42), ce qui omet `tsx` (devDependency) lors de `npm ci`. Les migrations elles-mêmes sont prouvées saines (Integration Tests 26 vert + chaîne intacte). Le workflow doit être corrigé puis relancé.

**Recommandation** : **tag `v1.2.0` + Release GitHub — DÉCISION OPÉRATEUR (non publiée, comme convenu)**. Le GO technique est **conditionnel** à la levée formelle de P1-3 (re-run dry-run vert après correctif workflow). Le risque migration est maîtrisé (preuve d'intégration verte) ; la condition est de traçabilité/process.

### 1.3 Diagnostic exact P1-3 (Migration Dry-Run) — rapport COORD1

| Champ | Valeur |
|---|---|
| Run | `53272608626` (workflow « Migration Dry-Run », `workflow_dispatch`, branche `main`) |
| HEAD | `a01b970f25a74490106094c0abf22fc47e4bfd10` |
| Créé | `2027-01-02T08:31:21Z` |
| Conclusion | **failure** |
| Job | `164976596623` « Dry-Run migrations (3 cycles) » |
| Step en échec | Step 6 « Cycle 1/3 — Appliquer les migrations (autocommit) » — exit code **127** |
| Log (extrait) | `> midaserp@0.1.0 db:migrate:autocommit` / `> tsx scripts/appliquer-migrations-autocommit.ts` / `sh: 1: tsx: not found` / `##[error]Process completed with exit code 127.` |
| Cause racine | `.github/workflows/migration-dryrun.yml` l.42 : `NODE_ENV: production` (env global). `npm ci` (step 5, succès) omet les devDependencies en env production → `tsx` (`^4.23.16`, devDependency, `package.json`) absent de `node_modules/.bin` → `npm run db:migrate:autocommit` échoue « command not found ». |
| Nature | **Bug de configuration workflow CI** — **PAS un échec de migration SQL**. |
| Preuve de non-régression migration | Integration Tests run 26 `53272015226` **SUCCESS** sur `1d163515` (code/migrations identiques à HEAD) ; chaîne 0043→0044→0045 additive et prevId intacts (rsi17 §1) ; BOM 0045 corrigé (P1-1). |
| Historique | Dernier run schedule antérieur `53142324573` (2027-01-01T13:03:32Z, HEAD `347a1ea4`, failure) : échec step 6 ancien nom (« drizzle-kit migrate ») — motif distinct. |
| Action requise (hors scope agent) | Corriger `migration-dryrun.yml` : retirer `NODE_ENV: production` du global (ou le limiter au step applicatif), **ou** `npm ci --include=dev`, **ou** `npx tsx scripts/appliquer-migrations-autocommit.ts`. Puis relancer `workflow_dispatch` sur `main` et constater SUCCESS sur 0043→0045. |

**Statut P1-3** : OUVERT (preuve dry-run verte manquante). Risque migration résiduel : **FAIBLE** (couvert par intégration). Risque process : **MOYEN** (filet dry-run nightly cassé tant que non corrigé).

---

## 2. Tranche 1 (BL-1) — livrables

> Périmètre : « déploiement de la maquette » (BL-1) — 8 pages publiques + relances Brevo + dynamique UX + gamification sobre. Source : consolidation programme v1.2 / backlog BL-1.

### 2.1 Pages publiques maquette (PUB-1 / PUB-2)

| Livrable | Détail | Statut |
|---|---|---|
| 8 pages publiques maquette | Déploiement des 8 pages publiques conformes maquette (PUB-1/2) | Livré |
| Accessibilité verrouillée | a11y verrouillée/prouvée (cadrage RSI-12a ; correctifs ciblés : skip-link, focus-visible, champs formulaire, modales) | Prouvée (re-vérif T1) |

### 2.2 Relances Brevo

| Livrable | Détail | Garde / idempotence | Statut |
|---|---|---|---|
| Confirmation billet (webhook) | Envoi transactionnel après confirmation paiement Stripe | Idempotent (claim `webhooksStripeTraites` avant traitement, 23505 → duplicate 200) | Livré |
| Rappel J-1 (cron) | Rappel automatique J-1 avant événement | Cron dédié, gardes en place | Livré |
| Alerte quota 80 % | Alerte seuil quota email | Gardes RampSend / seuil ; dégradation silencieuse si Brevo non configuré (D13) | Livré |

### 2.3 DYN (dynamisme UX)

| Livrable | Détail | Statut |
|---|---|---|
| Toggle dark/light | Bascule thème clair/sombre | Livré |
| Skeleton shimmer | Placeholders de chargement animés | Livré |
| 10 `loading.tsx` surfaces critiques | Chargements segmentés sur surfaces critiques (App Router) | Livré |
| Cascade | Animation d'apparition en cascade | Livré |
| Animation onglets | Transition onglets | Livré |

### 2.4 DYN+GAM (onboarding & KPI)

| Livrable | Détail | Statut |
|---|---|---|
| Onboarding « Premier pas » | 4 étapes, alimentées par **données réelles** (pas de mock) | Livré |
| Mode sobre | Respect `prefers-reduced-motion` (animations désactivées/réduites) | Livré |
| Compteurs KPI animés | Compteurs animés, respect `prefers-reduced-motion` | Livré |

### 2.5 Verdict T1

- **RSI-Q4 Tranche 1 : 86/100 — BON — 3/3 VÉRIFIÉS.** Aucun P0/P1 ouvert sur le périmètre T1 à la clôture.

---

## 3. Tranche 2 (billetterie) — livrables

> Périmètre : réservation billetterie bout-en-bout (GAP-1 #1→#3). Commits T2-a→T2-d sur origin/main, T2-e correctif BOM. Audit indépendant : rsi17 (85/100).

### 3.1 Tableau commit → livrable → tests

| Commit | Libellé | Livrable clé | Migration | Tests / preuves |
|---|---|---|---|---|
| `7725071a` | T2-a grille tarifaire | Table `tarifs_billets` ; `resoudrePrixCheckout` (prix **imposé serveur** si grille, legacy sinon, quota, tarif < 1 interdit) ; checkout v2 `{tarifId?, quantite?, prix?}` backward-compat ; CRUD API tarifs (droit `evenements`) ; **correctif sécurité prix libre** (prix client ignoré en mode tarif) | `0043_tarifs_billets.sql` (additive) | `tarifs-billets.test.ts` PASS ; rsi17 P1 VÉRIFIÉ |
| `5dcb692a` | T2-b1 webhook multi-billets | Quantité N billets : transaction + `FOR UPDATE` + N inserts, `quantite` défaut 1 bornée 1..10, backward-compat, idempotence rejeu, email « N billet(s) » | (aucune) | `billetterie-anti-surreservation.test.ts` + webhook tests PASS ; rsi17 VÉRIFIÉ |
| `191ebf16` | T2-b2 codes promo | Table `codes_promo` ; `resoudreRemise` PURE (inconnu/inactif/expiré/quota/portée événement/%/montant/borne 50c, **priorité tarif→promo**) ; checkout v3 `codePromo` ; incrément compteur promo au webhook **après claim idempotence** (pas de double au rejeu) ; MATRICE `codesPromo` explicite ; champ UI vitrine (A-02 re-verrouillé) | `0044_codes_promo.sql` (additive, UNIQUE code) | `codes-promo.test.ts` PASS ; rsi17 VÉRIFIÉ |
| `8e538402` | T2-c remboursement | Table `remboursements_billets` (stripe_refund_id UNIQUE) ; route `POST /api/billets/[id]/rembourser` (idempotencyKey dérivée billet, **refund Stripe AVANT écriture DB**, transaction garde `WHERE statut='confirme'`, course → 409 sans double) ; logique pure `peutRembourserBillet` ; UI admin (Panel/V4, confirm, gating) ; MATRICE `remboursementsBillets` lecture | `0045_ajoute_remboursements_billets.sql` (additive) | `remboursement-billets.test.ts` + route test PASS ; rsi17 VÉRIFIÉ (technique) |
| `0a9edabe` | T2-d références Stripe webhook | Webhook persiste `stripe_session_id` + `stripe_payment_intent_id` (formes string/objet/null défensives) ; réservation étendue additive ; N billets du lot = mêmes références ; idempotence intacte | (aucune) | anti-surreservation + webhook tests PASS ; rsi17 VÉRIFIÉ |
| `1d163515` | T2-e fix BOM 0045 | Strip BOM UTF-8 sur 004x (cause racine ROUGE Integration Tests run 25) + runner autocommit durci (`stripUtf8Bom`) | contenu 0045 corrigé (byte-check OK) | Integration Tests run 26 `53272015226` **SUCCESS** ; byte-check 0045 = `43 52 45 41…` (sans BOM) |

### 3.2 Chaîne migrations (preuve d'intégrité)

| Migration | Contenu | Additif | Destructif | BOM (origin) |
|---|---|---:|---:|---:|
| `0043_tarifs_billets.sql` | CREATE TABLE `tarifs_billets` + `billets.tarif_id` + FK + index | OUI | 0 | NON (`43 52 45 41…`) |
| `0044_codes_promo.sql` | CREATE TABLE `codes_promo` + UNIQUE(code) + FK + index | OUI | 0 | NON (`43 52 45 41…`) |
| `0045_ajoute_remboursements_billets.sql` | CREATE TABLE `remboursements_billets` + UNIQUE(stripe_refund_id) + colonnes Stripe sur billets + FK/index | OUI | 0 | **corrigé** (BOM présent sur 8e538402, absent depuis 1d163515 — hex `43 52 45 41…`) |

- Journal `_journal.json` : idx 0→44 séquentiels, sans trou/doublon. PrevId : 0042→0043(`f5259cd4…`)→0044(`d1f67eb9…`)→0045(`ba673165…`) contigus. (rsi17 §1.3)
- **Aucun DROP / TRUNCATE / DELETE destructif** sur 0043-0045.

### 3.3 Trous GAP-1 fermés

| GAP | Attendu | Preuve de fermeture |
|---|---|---|
| GAP-1 #1 (grille tarifaire / prix) | Prix imposé serveur, grille par événement | `resoudrePrixCheckout` impose le tarif serveur ; prix client ignoré en mode grille ; tests PASS (rsi17 T2-a) |
| GAP-1 #2 (codes promo) | Remise serveur pure, anti-abus/quota/expiration | `resoudreRemise` pure + incrément idempotent post-claim webhook ; borne 50c ; priorité tarif→promo (rsi17 T2-b2) |
| GAP-1 #3 (remboursement) | Remboursement bout-en-bout, idempotent, sans double | Route refund-avant-DB + idempotencyKey Stripe + garde statut + UNIQUE stripe_refund_id ; références Stripe persistées webhook (rsi17 T2-c/d) |

### 3.4 Sécurité / invariants notables (prouvés)

- Prix unitaire **toujours résolu serveur** (grille tarifaire prioritaire ; legacy seulement si aucun tarif actif) — correctif prix libre.
- Webhook Stripe **idempotent** (claim `webhooksStripeTraites` UNIQUE avant traitement, 23505 → 200 duplicate) ; incrément promo **après** claim.
- Réservation billets : **transaction + FOR UPDATE + N inserts** ; quantite bornée 1..10.
- Remboursement : refund Stripe **avant** écriture DB ; idempotencyKey `remboursement-billet-{id}` ; garde `WHERE statut='confirme'` ; 409 sur course ; aucune double-ligne (UNIQUE refund id).
- RBAC : routes tarifs sous droit `evenements` ; `codesPromo`/`remboursementsBillets` en MATRICE explicite deny-by-default (`autorisation.ts`).

### 3.5 Verdict T2

- **RSI-Q4 Tranche 2 : 85/100 — BON — 5/5 VÉRIFIÉS (technique).** 
- Conditions de GO (rsi17) : P1-1 FERMÉ, P1-2 FERMÉ, P1-3 **OUVERT (bug workflow CI, pas migration)** → **GO CONDITIONNEL** (risque migration faible, couvert par intégration).

---

## 4. Gouvernance de la phase

### 4.1 RSI-15 (méta-méthode) — garde-fous

| Élément | Statut | Détail |
|---|---|---|
| Rubrique 6 dimensions (officielle) | **ACTÉE** | D1 Couverture, D2 Profondeur, D3 Preuves, D4 Impact utilisateur, D5 Vérifiabilité, D6 Actionnabilité — pondération explicite (rsi17 §9). |
| Re-notations rétroactives | **ACTÉES** | F1 87 → 77 ; RSI13 90 → 72 (recalibrage honnête post-rubrique). |
| Règle R18 | **RAPPELÉE** | RSI validée uniquement à 100 % (sinon non validée) ; scores < 100 % = dette/pénalités assumées, jamais masquées. |

### 4.2 Règles gravées (RSI-Q1→Q6, RSI-PERF-1, RSI-TO)

| Règle / dispositif | Objet | Référence |
|---|---|---|
| RSI-Q1→Q6 | Grille de re-vérification qualité (preuves, scénarios, chaîne, idempotence, non-régression, verdict binaire) | rsi17 (application T2) ; docs/rsi-findings RSI-Q* |
| RSI-PERF-1 (directive n°12) | Optimisation perf : mesure avant/après, pas d'optimisation aveugle, respect `prefers-reduced-motion` | directive n°12 / PERF-1 |
| RSI-TO | Time-out / dégradation : muet >10 min → rapport immédiat COORD1 | TO-1 (mission) |
| R19 / R20 | Recherche en ligne obligatoire + RSI en couches (fichier → fonctionnalité → module → global → bootstraps) | AGENTS.md R19/R20 |
| R22 | User flow : Happy Path minimal, Loi de Hick, validation inline, pas de perte de saisie | AGENTS.md R22 |
| R23 / R24 | Vérification matérielle des actions déléguées + communication en boucle fermée (performatives) | AGENTS.md R23/R24 |

### 4.3 Backlog priorisé consolidé

- **Source** : `docs/backlog-priorise-2027-01-02.md` (post v1.1.0, fusion GAP-1/GAP-2/PERF-1).
- **Volume** : **64 entrées + 40 sous-items** (structure BL-0 → BL-5). BL-0 = opérateur humain bloquant (clés Stripe, WSL2, drill VPS, grilles paliers, Node 22 démons, décision deps PDF COORDN-G, emails Brevo, relance dry-run, OpenReplay, Sentry, etc.).
- **Tranches livrées** : BL-1 T1 (maquette+relances+DYN) ; T2 billetterie (GAP-1 #1-#3). Reste BL-2+ (structurant) et dettes tracées.

### 4.4 Journal de la phase (E7) — missions ~15

| Mission (déclaré) | Réel (constaté) | Écart / note |
|---|---|---:|
| T1 PUB-1/2 (8 pages publiques maquette, a11y) | Livré (3/3 vérifiés, 86/100) | Conforme |
| T1 Relances Brevo (confirmation, rappel J-1, alerte quota 80 %) | Livré (idempotent, gardes) | Conforme |
| T1 DYN (dark/light, skeleton, 10 loading.tsx, cascade, onglets) | Livré | Conforme |
| T1 DYN+GAM (onboarding 4 étapes, mode sobre, KPI animés) | Livré (données réelles, reduced-motion) | Conforme |
| T2-a grille tarifaire + correctif prix libre + 0043 | `7725071a` | Conforme |
| T2-b1 webhook multi-billets quantité | `5dcb692a` | Conforme |
| T2-b2 codes promo + 0044 | `191ebf16` | Conforme |
| T2-c remboursement + 0045 | `8e538402` | Conforme (compta non implémentée, tracée §5) |
| T2-d références Stripe webhook | `0a9edabe` | Conforme (ferme le remboursement bout-en-bout) |
| T2-e fix BOM 0045 + runner | `1d163515` | Correctif P1-1 (post rsi17) |
| RSI-Q4 T2 re-vérification indépendante (rsi17) | `a01b970f` (doc) — 85/100 NO-GO conditionnel 3 P1 | Conforme (audit honnête) |
| Clôture (cette mission) — dry-run + note + rapport final | P1-1/2 fermés, P1-3 diagnostiqué (bug workflow) | Voir §1.3 |
| **ETA mission clôture** | **ETA_decl = [40, 75] min** ; **Réel ≈ 55 min** (lecture/diagnostic API/poll dry-run/rédaction/commits) ; **Écart ≈ 0 %** vs centre (57,5 min) — dans la fourchette | **E7 : OK** |

> Les durées « réel » des missions antérieures sont celles consignées dans les rapports d'agents/RSI-history (source de vérité déclarative) ; cette mission consigne son propre réel.

### 4.5 Preuves de vérification (clôture)

| Preuve | Résultat |
|---|---|
| CI #337 `53272270266` (a01b970f) | `success` (push, docs-only) |
| Integration Tests 26 `53272015226` (1d163515) | `success` |
| Migration Dry-Run `53272608626` (a01b970f, dispatch) | `failure` — step 6, exit 127, `tsx: not found` (bug workflow NODE_ENV=production) |
| Byte-check 0045 (HEAD code) | `43 52 45 41 54 45 20 54 41 42` — sans BOM |
| rsi17 re-vérif locale (base 0a9edabe) | 8 fichiers / 157 tests PASS ; `tsc --noEmit` exit 0 ; `eslint` ciblé exit 0 |
| Chaîne migrations | 0000→0045 intacte, additive, prevId contigus (rsi17 §1) |

---

## 5. Résiduels & backlog

> Réf. `docs/backlog-priorise-2027-01-02.md` (64 entrées + 40 sous-items, BL-0→BL-5) + rsi17 §5/§7.

### 5.1 Résiduels Tranche 2 (à traiter)

| # | Résiduel | Priorité | Détail / action |
|---|---|---:|---|
| R-T2-1 | **Comptabilisation remboursement billet** | **P2 — TRACÉE ICI explicitement (jamais fait)** | Aucune contre-passation ledger n'est écrite lors d'un remboursement (route `rembourser` / T2-c : pas d'écriture comptable). **À définir avec biz-logic** avant implémentation (sens de l'écriture, compte, lien pièce, idempotence, cohérence avec `ecritures-comptables`). Backlog BL-2. **Ne pas implémenter sans spec comptable.** |
| R-T2-2 | Billets historiques sans référence Stripe non remboursables | P2 | `stripe_session_id`/`stripe_payment_intent_id` NULL sur billets antérieurs à T2-d → `peutRembourserBillet` refuse (409). Backfill **impossible** sans source fiable. Documenter en limite opérateur. |
| R-T2-3 | UI admin tarifs/promos | BL-2 | CRUD/API livrés ; écrans d'administration dédiés (ergonomie) à cadrer (BL-2). |
| R-T2-4 | Scénarios S1-S6 non rejoués en runtime réel | P1 process | rsi17 §4/§6 : aucun navigateur/stack montée, aucun rejeu webhook HTTP signé réel. À couvrir par smoke E2E/manuel sur stack de démo/staging (dépend BL-0 WSL2/clés Stripe). |

### 5.2 Résiduels CI / infra / hygiène

| # | Résiduel | Priorité | Détail / action |
|---|---|---:|---|
| R-CI-1 | **Migration Dry-Run workflow cassé** | **P1** | `NODE_ENV=production` global dans `migration-dryrun.yml` → `tsx` absent (exit 127). Corriger le workflow (hors migration), relancer, constater SUCCESS. **Bloque la levée formelle de P1-3.** |
| R-CI-2 | Drift local snapshots 0043/0044 (working tree) | P2 hygiène | `drizzle/meta/0043_snapshot.json` et `0044_snapshot.json` modifiés localement (divergence de contenu vs origin) — **hors origin, intact sur remote**. Ne PAS committer ; restaurer depuis origin ou régénérer proprement selon process. |
| R-CI-3 | Working tree local sale (nombreux fichiers hors périmètre) | P2 hygiène | Modifs/suppressions/untracked non liés à v1.2 (locks-archive, drill-output, package.json/lock, scripts PDF/fonts/templates, docs rsi-recherches). À trier par l'opérateur (décision deps PDF COORDN-G = BL-0). Aucun de ces fichiers n'est committé par cette mission. |

### 5.3 Checklist opérateur (mise à jour, BL-0)

Rappel (non délégable, source `docs/livraison-checklist-operateur.md` + backlog BL-0) :
- Renseigner clés Stripe **TEST** (`sk_test_…` + `whsec_…`) pour tester le checkout réel ; configurer endpoint webhook `/api/stripe/webhook`.
- **Rotation clé LIVE exposée** : rappel sécurité — la clé live précédemment exposée doit être considérée compromise et **rotée** côté Stripe (décision opérateur « pas grave » prise antérieurement, **risque tracé ici explicitement**).
- Renseigner emails feedback Brevo (`BREVO_CLE_API_TRANSACTIONNEL` + expéditeur/destinataire).
- WSL2 + stack démo live (docker compose) pour mesures réelles (k6/Lighthouse).
- Drill VPS sauvegarde/restauration (`scripts/drill-restauration.mjs` + runbook) — backup non restauré = non prouvé.
- Valider grilles paliers tarifaires (montants/quotas/5 segments).
- Node 22 LTS sur démons automation.
- Décision deps PDF COORDN-G (conserver/rejeter/committer séparément).
- Relancer migration-dryrun après correctif workflow (lève P1-3).
- OpenReplay : valider config (rétention/UE/accès) avant activation prod.
- Arbitrer Sentry `tracesSampleRate` prod (défaut code 0.1).

### 5.4 Backlog ouvert (synthèse)

- **BL-0** : opérateur bloquant (voir ci-dessus).
- **BL-1** : livré (T1). 
- **BL-2 (structurant)** : UI admin tarifs/promos, comptabilisation remboursement (spec biz-logic d'abord), V11 UX (calendrier drag&drop, stepper, etc. — périmètre V11 planifié), durcissements idempotence additionnels.
- **BL-3** : dette/robustesse, tests complémentaires, a11y résiduelle longue traîne.
- **BL-4** : polish/surveillance, mesure perf réelle (conditionnée stack live) — BL-4.5.
- **BL-5** : stratégique / v1.3+.
- **Longue traîne** : 89 pages F2 (vagues proposées, hors v1.2).

---

## 6. Déclarations de fin

1. **Programme autonome v1.2 : TERMINÉ.** Tranche 1 (BL-1) et Tranche 2 (billetterie GAP-1 #1-#3) livrées, auditées (RSI-Q4 T1 86/100, T2 85/100), preuves consignées.
2. **Verdict livraison** : GO technique **CONDITIONNEL** — P1-1/P1-2 fermés, P1-3 ouvert sur bug workflow CI (non migration). Lever la condition = corriger `migration-dryrun.yml` + run SUCCESS.
3. **Recommandation** : tag `v1.2.0` + Release GitHub — **DÉCISION OPÉRATEUR** (non publiée).
4. **Agents en vol après cette mission : 0.** Aucun sous-agent lancé. Aucune action en arrière-plan.
5. **STOP.** Aucune autre action autonome ne sera entreprise au-delà de cette clôture (hors instruction opérateur explicite).

---

*Rapport généré le 2027-01-02. Faits sourcés (SHAs, runs CI, chemins). Aucune donnée secrète incluse.*