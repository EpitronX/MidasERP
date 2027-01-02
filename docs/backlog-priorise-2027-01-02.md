# Backlog priorisé MidasERP — 2027-01-02 (post v1.1.0)

**Date** : 2027-01-02  
**Auteur** : agent général « backlog » (sous-agent, modèle `opencode/iceman-free`, session dédiée)  
**Statut** : document de pilotage — backlog vivant. Fusion GAP-1/GAP-2/PERF-1 intégrée (2027-01-02).**Périmètre** : consolidation post-v1.1.0 (démo GO, 0 P0 sur RSI14-F1/F2/F3). Aucune action d'implémentation dans ce document.

---

## Préambule

### Méthode de priorisation (5 niveaux)
Le backlog est séparé en **6 tranches de priorité** (BL-0 → BL-5), de la plus bloquante à la plus stratégique :

| Niveau | Nom | Règle |
|---|---|---|
| **BL-0** | OPÉRATEUR (humain bloquant) | Actions/décisions humaines. **Rien d'autre ne les remplace.** Jamais délégué à un agent. |
| **BL-1** | P0 MÉTIER/QUALITÉ MAJEURE | Quick wins S/M + priorité « largement utilisé ». Tranche v1.2.1. |
| **BL-2** | P1 STRUCTURANT | Chantiers L + fonctionnalités structurantes. Tranche v1.2.2/3. |
| **BL-3** | P2 DETTE/ROBUSTESSE | Dette technique, tests, ops, a11y/UX résiduels. En parallèle si capacité. |
| **BL-4** | P3 POLISH/SURVEILLANCE | Polish, monitoring, mesures réelles conditionnées. |
| **BL-5** | STRATÉGIQUE / VERSIONS SUIVANTES | v1.3+. Décisions produit et chantiers lourds. |

**Convention effort** (réf. `docs/eta-matrice-calibration.md` v1.0, RSI9, règles E1-E8/U1-U5) :
- **S** (small) : ~15-30 min nominal (base « fix chirurgical ≤5 fichiers sans QA globale » [15,30] ou audit borné [15,25]). 1 fichier = 1 agent.
- **M** (medium) : ~30-70 min nominal (base « fix multi »/« docs+script » [25,70] selon type + QA globale +10 min si suite ≥1600 tests).
- **L** (large) : >70 min, à découper en lots (règle R4 : 1 fichier/agent, séquentiel par lot avec QA 4/4). Wall-clock vague parallèle = max(membres)×[1.2,1.5] + [10,20] min coordination (jamais la somme).
- **Risque quota/modèle** : majoration ×2-3 en **risque uniquement**, jamais en nominal (U2/TO-1). ETA déclaré en fourchette `[optimale, probable]` ; planning sur la borne probable.

### Sources (lecture seule)
- `docs/rapport-final-programme-2027-01-02.md` (bilan STOP, checklist §6, backlog §7)
- `docs/livraison-checklist-operateur.md` (QCM #4, sections A–F)
- `docs/eta-matrice-calibration.md` (v1.0, RSI9)
- RSI findings : `docs/rsi-findings/rsi12a-accessibilite-2027-01-02.md`, `rsi12b-navigation-menus-2027-01-02.md`, `rsi12c-couverture-modules-2027-01-02.md`, `rsi12d-onboarding-activation-2027-01-02.md`, `rsi13-revalidation-qualite-2027-01-02.md`, `rsi14f1-code-fichier-fichier-2027-01-02.md`, `rsi14f2-ui-page-par-page-2027-01-02.md`, `rsi14f3-process-infra-rgpd-2027-01-02.md`, `pg1-point-graphique-2027-01-02.md`, `ma1-audit-maquette-2027-01-02.md`, `don1-tracking-rgpd-2027-01-02.md`, `rsi10-revalidation-demo-2027-01-02.md`
- Recherches R19 associées (rsi12a-d, pg1, don1, rsi13, rsi14f1-f3)

### Mise à jour GAP-1 / GAP-2 / PERF-1 (fusion réalisée 2027-01-02)
Les audits **GAP-1** (couverture fonctionnelle), **GAP-2** (qualité) et **PERF-1** (optimisation) ont été reçus et fusionnés (sources : `docs/rsi-findings/gap1-coverage-fonctionnelle-2027-01-02.md`, `gap2-qualite-v12-2027-01-02.md`, `perf1-optimisation-2027-01-02.md` ; commits source `6a579a00`, `de88be9e`, `41362f32`). Reclassification par impact×effort appliquée ; doublons pointés vers les items BL existants. Seul placeholder restant : **BL-4.5** (mesure perf réelle) — **JUSTIFIÉ : stack live requise (WSL2/VPS, BL-0 ②)**.

---

## BL-0 — OPÉRATEUR (humain bloquant — rien d'autre ne les remplace)

> Règle : BL-0 **jamais délégué**. Hors dénominateur R18 autonome (validation/action humaine requise). Sources : `rapport-final-programme-2027-01-02.md` §6, `livraison-checklist-operateur.md`.

| # | Item | Détail / preuve | Source | Statut |
|---:|---|---|---|---|
| ① | Clés Stripe (test puis prod) | Renseigner `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` (canal sûr). Endpoint webhook : `/api/stripe/webhook`. Checkout réel A-01/A-02 testable dès réception. Sans clés : refus propre 503/500 JSON (confirmé RSI10). | rapport final §6 #1 ; checklist opérateur §1 #1 ; rsi10 (paiements sans clés 92/100) | ☐ |
| ② | WSL2 + stack démo live | Installer WSL2 (admin) + reboot → stack démo live (`docker compose` démo) → mesures k6/Lighthouse possibles (localhost:3000). | rapport final §6 #2 ; checklist opérateur §5 #8/#9 | ☐ |
| ③ | Drill VPS sauvegarde/restauration | Exécuter `scripts/drill-restauration.mjs` + runbook `docs/runbooks/backup-restore-test.md` sur VPS. Bloqué localement (Docker indisponible). Doctrine : backup jamais restauré ne compte pas. | rapport final §6 #3 ; checklist opérateur §5 #8 | ☐ |
| ④ | Validation grilles paliers tarifaires | Valider montants/quotas/limites par palier × segment (association/auto_entrepreneur/comedy_club/autre/entreprise). `db:seed` = 20 paliers (5×4), répliques association provisoires pour 3 segments. | rapport final §6 #4 ; checklist opérateur §2 | ☐ |
| ⑤ | Node 22 LTS sur démons | Démons automation Node v26 incompatibles (dette tracée). Aligner runtime démons sur Node 22.x. | rapport final §6 #5 ; rsi14f3 (dette maîtrisée) | ☐ |
| ⑥ | Décision deps PDF COORDN-G | Working tree contient deps/scripts PDF en cours (package.json/lock + scripts generate/edit-pdf). **Décision opérateur** : conserver / rejeter / committer séparément. Ne pas mélanger. | rapport final §6 #6 ; pg1 G-01/G-06 (désync deps PDF, P1) ; checklist opérateur (contexte dette) | ☐ |
| ⑦ | Emails feedback Brevo | Renseigner `BREVO_CLE_API_TRANSACTIONNEL` + destinataire/expéditeur validé (vars vides par défaut). | rapport final §6 #7 ; checklist opérateur §1 #2 | ☐ |
| ⑧ | Rétention `audit_log` | **DÉCIDÉ PAR OPÉRATEUR 2027-01-02 : « pas de purge auto audit_log »** (statut officiel, décision tracée). `webhooks_stripe_traites` : purge 180 j déjà en place (V-COMP). `demandes_amelioration` : sans purge (confirmé). Item clos côté décision ; implémentation purge audit_log = NON REQUISE. | rapport final §6 #8 ; don1 (P1) ; rsi14f3 R-04 ; décision opérateur 2027-01-02 | ☑ DÉCIDÉ (pas de purge auto) |
| ⑨ | Relancer migration-dryrun sur HEAD | Dernier run migration-dryrun échec sur ancien SHA `347a1ea4` (run 53142324573). Relancer `workflow_dispatch` sur main HEAD et tracer résultat. | rapport final §6 #9 | ☐ |
| ⑩ | OpenReplay activer/désactiver | Valider config (rétention, auto-hébergé UE, accès) avant activation prod. Activer uniquement avec consentement + clé projet ; sinon rester désactivé (défaut sûr, gaté consentement+DNT). | rapport final §6 #10 ; don1 (0 P0 certain : OpenReplay gaté consentement+DNT ; P2 rétention replays à valider) | ☐ |
| ⑪ | Arbitrer Sentry traces défaut | Défaut code aligné à **0.1** (polish `cb5164eb`, conforme minimisation). `.env.example`/demo à 1.0 = démo uniquement — **confirmer** la valeur prod = 0.1 (ou justifier). | rapport final §6 #11 ; don1 P1 soldé par `cb5164eb` R-02 ; rsi14f3 R-02 | 🔄 EN VOL v1.2 T1 (polish code fait `cb5164eb` ; confirmation valeur prod opérateur restante) |

### Décisions produit en attente (BL-0 décisionnel)
| # | Décision | Détail | Source |
|---:|---|---|---|
| D1 | GO vague 89 pages F2 | Valider le lancement des vagues A/B/C de migration maquette (89 pages NON MIGRÉES, score F2 56/100). | rsi14f2 §4 (vagues A/B/C) ; rapport final §7.a |
| D2 | GO tranche DYN | Valider les quick wins dynamiques (dark mode, compteurs, skeletons, cascaded, soulignement onglet) — décision produit dark mode aussi notée MA1 V-MAQ-0. | pg1 G-15/G-05 (dark mode absent) ; ma1 §5 V-MAQ-0 (« dark mode oui/non » = décision humaine) |
| D3 | GO DYN+GAM onboarding | Valider le module « Premier pas » gamifié (checklist + anneau + 4 badges + toggle mode sobre). | rsi12d (A-05 P1 : aucun guidage in-app ; S1 M&SOM : +46,6 % usage, churn S1 ÷2) ; rapport final §7 |
| D4 | Sort du fichier `docs/apercu-plateforme.html` | Fichier untracked : **committer ou supprimer** (décision opérateur, hors périmètre agent). | [COORD1] constat mission ; rapport final §8 (apercu-plateforme.html temp) |

---

## BL-1 — P0 MÉTIER/QUALITÉ MAJEURE (v1.2 tranche 1 — quick wins S/M + priorité « largement utilisé »)

> Règle : 1 item = 1 fichier/agent (R4). QA 4/4 par lot. ETA via `scripts/eta-calcul.ts` à l'attribution (E1-E8).

| # | Item | Détail | Effort | Source |
|---:|---|---|:---:|---|
| 1 | **8 pages publiques en langue maquette** (F2 P0) — 🔄 **EN VOL v1.2 T1** (PUB-1/PUB-2, agent T1) | Migrer vers langage maquette (tokens + `aff` h1 + surfaces `cut` + primitives V-MAQ-6) : `src/app/widget/page.tsx`, `src/app/repondre/[id]/page.tsx`, `src/app/confidentialite/page.tsx`, `src/app/mentions-legales/page.tsx`, `src/app/vitrine/evenements/page.tsx`, `src/app/vitrine/evenements/[id]/page.tsx`, `src/app/vitrine/[id]/page.tsx`, `src/app/vitrine/informations/page.tsx`. 1 fichier/agent, séquentiel par lot. | S/M chacune (8 fichiers = ~8 lots S/M ; vague wall-clock = max×[1.2,1.5]+[10,20]) | rsi14f2 §2/§4 Vague A ; ma1 ; GAP-2 U-01 (H/M, P0 UX) |
| 2 | **Logo binaire + OG image dédiée** | (a) Déposer le binaire `public/brand/logo-midas-vert.png` (asset existant `docs/rsi-recherches/logo-midas-vert.png` 223×223 RGBA, source SVG absente du repo — PG1 G-10). (b) Remplacer les 3 TODO code : `src/app/layout.tsx:33`, `src/app/login/page.tsx:69`, `src/app/vitrine/page.tsx:400` (`TODO: Remplacer par <img /brand/logo-midas-vert.png>… branding V4.5-B`). (c) Créer une image OG dédiée 1200×630 (l'icône 512×512 ne convient pas au ratio OG 1.91:1). (d) Ajouter `metadata.openGraph`/`twitter` dans `layout.tsx`. | S (a+b) + S (c+d) | pg1 PG-01-C03 (P1, logo non propagé), PG-01-C04 (P1, OG/Twitter absent), G-02/G-03/G-04/G-05/G-10 ; rapport final §8 « TODO branding » ; grep source `src/app/layout.tsx:33`, `login/page.tsx:69`, `vitrine/page.tsx:400` |
| 3 | **DYN quick wins (CSS-first, reduced-motion)** | 5 micro-lots indépendants : (3a) toggle dark/light (tokens prêts à doubler, `localStorage`) — **décision produit D2 préalable** (MA1 V-MAQ-0). (3b) compteurs animés KPI. (3c) entrées cascaded listes. (3d) skeletons shimmer (12 `loading.tsx`). (3e) soulignement onglet actif animé. Chaque lot = S, 1 fichier/agent quand possible, respecter `prefers-reduced-motion` (déjà présent globalement — rsi12a/rsi14f2). | S chacun (5 lots) | [COORD1] (items DYN quick wins) ; pg1 G-15 (dark mode, P3/décision produit), PG-01-C06 (P2 absence dark mode) ; ma1 V-MAQ-0 (dark mode = décision humaine) ; rsi14f2 (motion/reduced-motion 8/15) |
| 4 | **Onboarding « Premier pas » gamifié (DYN+GAM)** | Checklist progression données réelles (branchée sur `metrics-adoption` existantes) + anneau de progression + 4 badges + toggle mode sobre. Conditionnel (affiché si activation incomplète). Sans bloquer l'usage (anti-pattern paywall). | M | rsi12d A-05 (P1 : aucun guidage in-app/checklist) ; rsi12d recherche S1 M&SOM 2015 (+46,6 % usage fonctionnalités, churn S1 divisé par 2) ; `src/lib/metrics-adoption.ts` (8 métriques WAU/MAU — rapport final phase 14) ; [COORD1] |
| 5 | **Relances Brevo basiques** — 🔄 **EN VOL v1.2 T1** (REL-BREVO, agent T1) | Billet émis (confirmation), rappel J-1/J-7, alerte quota 80% (paliers). Couvre GAP-1 #4 confirmation billet + #5 rappel J-1. Canaux Brevo actifs ; dégradation silencieuse si clé absente (AGENTS.md). | S/M | [COORD1] ; rsi12c ; checklist opérateur §1 #2 ; don1 ; GAP-1 #4/#5 |
| 6 | **Quick wins GAP-2 (qualité/sécurité CI) — Vague 1** | Pack S, risque faible, 1 fichier/agent : (a) **GAP-2 Q-07** pinner actions GitHub par SHA complet (`.github/workflows/ci.yml`, `migration-dryrun.yml`) — supply chain (H/S, P2). (b) **Q-01** retirer `console.log` prorata `src/app/api/abonnements/[id]/route.ts:116` + tracer TODO compta L115 (cf. BL-2.5). (c) **Q-02** corriger 4×U+FFFD `src/lib/limiteur-api-publique.test.ts` (L5/L24/L29/L36). (d) **Q-05** relancer `migration-dryrun` sur HEAD main + verrouiller vert (CI). (e) **Q-06** formaliser idempotence `db:seed` (contrat no-op clair / doc / garde). (f) **Q-04** dead-code `src/lib/sepa.ts`, `src/lib/devises.ts` — supprimer après confirmation Knip/grep (0 import). | S chacun | GAP-2 Q-01/Q-02/Q-04/Q-05/Q-06/Q-07 ; rsi14f1 ; rsi14f3 R-04 ; = BL-3.2-3.6 |
| 7 | **Quick wins UX/A11y résiduelle** | **GAP-2 U-02a** micro-fixes a11y isolés : `banniere-consentement-suivi.tsx` (focus/structure, P1-03 RSI12A), `bouton-feedback` (P1-09), contraste `--couleur-accent` #d61f50 borderline (P1-06 / PG-01-C14), `bouton-suppression` P2-09, `chatter`/widget/vitrine P2 — 1 composant = 1 lot. Revalider `repondre-form.tsx` (`role="alert"` déjà présent) avant de toucher. | S par composant | GAP-2 U-02/U-02a ; rsi12a P1/P2 ; pg1 PG-01-C14 ; = BL-3.12 |
| 8 | **Quick wins PERF (S, front)** | (a) **PERF-1 #7** font Bebas Neue : convertir TTF→WOFF2 + `font-display:swap` conservé + `<link rel="preload" as="font" crossorigin>` (`public/fonts/bebas-neue.ttf` 56 Ko, `src/app/globals.css:36-42`). (b) **PERF-1 #9** headers cache `Cache-Control` assets/fonts/static + policy uploads ; vérifier compression derrière Traefik/standalone (`next.config.ts`). | S chacun | PERF-1 #7, #9 ; perf1 §2.3/2.6/5 |

---

## BL-2 — P1 STRUCTURANT (v1.2 tranche 2/3 — chantiers L + fonctionnalités)

> Règle : chantiers L découpés en lots (1 fichier/agent). Contrat API/schema validé avant implémentation (R6/R11).

| # | Item | Détail | Effort | Source |
|---:|---|---|:---:|---|
| 1 | **Billetterie tarifs réels** | Types de billets/tarifs, quantités/panier, codes promo, liste d'attente (409 existe déjà côté API), remboursements billets/dons/cotisations (store seul today). **Attention** : refaire le contrat checkout (billetId/quantité) — chantier structurant (schema + API + UI + Stripe). | L | rsi12c (module billetterie partiel : « panier côté store ; pas d’écran admin liste commandes/revenus » P1 ; billetterie tarifs/quantités non couverts) ; rsi10 (checkout Stripe sans clés = 503/500 propre) ; [COORD1] |
| 2 | **Espace adhérent** | Portail self-service : cotisations, documents, données RGPD, profil. ~80% infra existe (rôle/utilisateurs, RGPD, documents, cotisations). | M | rsi12c (couverture modules : portail adhérent/self-service absent côté UX) ; [COORD1] (« 80% infra existe ») |
| 3 | **Gestion bénévoles** | Créneaux/postes/confirmation/relances — module absent. | M | rsi12c (gestion bénévoles absente) ; [COORD1] |
| 4 | **Calendrier/agenda unifié** | Vue mois/semaine par lieu (événements/réservations). | S/M | rsi12c (calendrier/agenda unifié absent) ; [COORD1] |
| 5 | **Comptabilité en écriture UI** | Validation/prorata via API existante + **back-office store** (commandes/revenus) + **écran abonnements registre**. (3 sous-chantiers, 1 par lot.) | M chacun | rsi14f1 (`src/app/api/abonnements/[id]/route.ts` : TODO « écriture comptable / facture d'avoir ou de complément », `console.log` prorata à retirer) ; rsi12c (pas d'écran admin commandes/revenus/abonnements registre) ; [COORD1] |
| 6 | **Check-in portes renforcé** | Mode hors-ligne scan, stats throughput par poste. Scan caméra = contrainte HTTPS/localhost documentée (non-code). | M | rapport final §1 (GO scan caméra = OUI sous HTTPS ou localhost, B13 doc) ; rsi10 (scan caméra 88/100) ; [COORD1] |
| 7 | **Campagnes email/newsletter** | Brevo + consentements existants. Dégradation silencieuse sans clé. | S/M | rsi12c (campagnes/newsletter partiel) ; don1 (consentements) ; checklist opérateur §1 #2 | 
| 8 | **GAP-1 — TOP 15 couverture fonctionnelle (fusion 2027-01-02)** | Voir sous-table BL-2.8. Items #4/#5 déjà en vol (REL-BREVO, BL-1.5) ; doublons BL-2.1/2.5 signalés. | S→L | GAP-1 §3.2 (`gap1-coverage-fonctionnelle-2027-01-02.md`) |
| 9 | **GAP-2 — TOP 15 qualité (fusion 2027-01-02)** | Voir sous-table BL-2.9. U-01 déjà en vol (PUB-1/PUB-2, BL-1.1) ; doublons BL-3.1-3.7/3.12/3.15/BL-0 #3/#8/#9 signalés. | S→L | GAP-2 §Volet 5 (`gap2-qualite-v12-2027-01-02.md`) |
| 10 | **PERF-1 — TOP 10 optimisation (fusion 2027-01-02)** | Voir sous-table BL-2.10. **Contrainte** : tout index DB = migration Drizzle additive (`npm run db:generate`), SQL vérifié, **aucune migration appliquée modifiée** ; **validation opérateur/COORD1 avant application**. Mesures réelles conditionnées stack live (BL-4.5). | S→M | PERF-1 §5 (`perf1-optimisation-2027-01-02.md`) |

#### BL-2.8 — GAP-1 TOP 15 (couverture fonctionnelle)

| Pri | # | Item | Impact/Effort | Dédoublonnage / statut | Source |
|---:|---:|---|:---:|---|---|
| P1 | 1 | **Grille tarifaire billets** (types/prix fixes) + quantité (remplacer prix libre) | H/M | = BL-2.1 (billetterie tarifs réels). Même chantier (contrat checkout à refaire). | GAP-1 #1 |
| P1 | 2 | **Codes promo / remises billetterie** | H/M | = BL-2.1. | GAP-1 #2 |
| P1 | 3 | **Remboursement billet** (Stripe refund + statut + contrepassation compta) | H/M | Extension BL-2.1/2.5 ; endpoint dédié `/api/billets/[id]/rembourser` (pattern store). | GAP-1 #3 |
| P1 | 4 | **Confirmation billet / notification post-paiement** (email + push) | H/S | 🔄 **EN VOL v1.2 T1** (REL-BREVO, agent T1) = BL-1.5. | GAP-1 #4 |
| P1 | 5 | **Rappel J-1 événement** (email/push, cron) | M/S | 🔄 **EN VOL v1.2 T1** (REL-BREVO, agent T1) = BL-1.5. | GAP-1 #5 |
| P1 | 6 | **Renouvellement/relance cotisations adhésion** (génération N+1, relances, statut expiré) | H/M | Nouveau (lié BL-2.2 espace adhérent). | GAP-1 #6 |
| P2 | 7 | **Campagnes de dons** (objectif/progression) + reçu fiscal | M/M | Nouveau (reçu = PDF + conformité ; lier DA cabaret-midas). | GAP-1 #7 |
| P2 | 8 | **Remboursement don** (Stripe refund si session + statut) | M/S | Nouveau, pattern store réutilisable. | GAP-1 #8 |
| P1 | 9 | **Back-office admin commandes/revenus store** | M/S | = BL-2.5 (écran commandes/revenus). UI sur API existante. | GAP-1 #9 |
| P2 | 10 | **UI gestion webhooks sortants** | M/S | Nouveau (MATRICE+API CRUD existent ; page `/parametres-webhooks` absente). | GAP-1 #10 |
| P2 | 11 | **Saisie guidée d'écriture comptable en UI** | M/M | = BL-2.5 (validation/prorata via API existante + saisie guidée). | GAP-1 #11 |
| P2 | 12 | **Export/analytique réponses questionnaires** (CSV + filtres) | M/S | Nouveau. | GAP-1 #12 |
| P2 | 13 | **Récurrence événements** (séries/occurrences) | M/M | Nouveau (modèle + logique + UI). | GAP-1 #13 |
| P2 | 14 | **SEO/slug vitrine + analytics basiques** | M/S | Nouveau (`pagesPubliques` sans slug ; compteur vues). | GAP-1 #14 |
| P2 | 15 | **Scopes API publique étendus** (dons/cotisations/paiements, lecture d'abord) + doc webhooks | M/S | Nouveau (`api-publique-scopes.ts` 6 scopes). | GAP-1 #15 |

#### BL-2.9 — GAP-2 TOP 15 qualité

| Pri | # | Item | Impact/Effort | Dédoublonnage / statut | Source |
|---:|---:|---|:---:|---|---|
| P2 | 1 | Pin SHA actions GitHub (supply chain) | H/S | = BL-1.6a / BL-3.6. | GAP-2 Q-07 |
| P2 | 2 | Retirer `console.log` prorata + tracer TODO compta | M/S | = BL-1.6b / BL-3.3. | GAP-2 Q-01 |
| P2 | 3 | Corriger 4×U+FFFD `limiteur-api-publique.test.ts` | M/S | = BL-1.6c / BL-3.2. | GAP-2 Q-02 |
| P2 | 4 | Formaliser idempotence `db:seed` | M/S | = BL-1.6e / BL-3.5. | GAP-2 Q-06 |
| P2 | 5 | Relancer migration-dryrun sur HEAD + verrouiller vert | H/S | = BL-1.6d / BL-0 #9. | GAP-2 Q-05 |
| P1 | 6 | Statuer rétentions (audit_log/webhooks/demandes) | H/S | = BL-0 #8 **DÉCIDÉ 2027-01-02** (« pas de purge auto audit_log » ; webhooks 180 j ; demandes sans purge). Clos. | GAP-2 D-02 |
| P2 | 7 | Tests libs sensibles `chiffrement.ts` / `idempotence.ts` / `cles-api-registre.ts` | H/M | = BL-3.1 (priorité P2). | GAP-2 Q-03a |
| P0 UX | 8 | Vague A UX publique : 8 pages publiques maquette | H/M | = BL-1.1. 🔄 **EN VOL v1.2 T1** (PUB-1/PUB-2, agent T1). | GAP-2 U-01 |
| P2 | 9 | Metrics-adoption actionnable (3 KPI agrégés + seuils + vue pilotage, sans PII) | H/M | Nouveau. | GAP-2 D-01 |
| P1 | 10 | Alerting réel (Alertmanager receivers réels hors repo + test alerte) | H/M | = BL-3.7 (partiel). | GAP-2 O-01 |
| P2 | 11 | Benchmark k6 léger endpoints clés + seuils p95 + CI optionnel | M/M | Nouveau (harness `loadtests/` existe). | GAP-2 Q-10 |
| P1 | 12 | Drill restauration backup RÉEL VPS (RTO/RPO prouvés) | H/M | = BL-0 #3 (opérateur). | GAP-2 D-04 |
| P2 | 13 | A11y résiduels P1/P2 (bannière consentement, bouton-feedback, palette contraste, chatter/widget/bouton-suppression) | M/S-M | = BL-1.7 / BL-3.12. | GAP-2 U-02 |
| P2 | 14 | Point d'entrée exercice droits RGPD (formulaire + procédure/runbook) | M/M | = BL-3.15. | GAP-2 D-03 |
| P2 | 15 | Vague B+C UX interne : stratégie `.aff` titres + migration détail/nouveau par module + skeleton factorisé | M/L | = BL-3.10/11/13/14 (lots). | GAP-2 U-03 |

#### BL-2.10 — PERF-1 TOP 10 optimisation

> **Contrainte migrations (RÈGLE)** : tout ajout d'index DB = migration Drizzle additive (`npm run db:generate`), SQL vérifié, **aucune migration appliquée modifiée** (AGENTS.md) ; **validation opérateur/COORD1 avant application**. Mesures réelles = stack live uniquement (BL-4.5).

| Pri | # | Item | Impact/Effort | Dédoublonnage / statut | Source |
|---:|---:|---|:---:|---|---|
| P1 | 1 | **Index DB filtres/FK chaudes** (evenements(date,archive,statut), billets(evenement_id,statut,date_achat), mouvements(date), paiements(evenement_id,artiste_id), pages_publiques(publie,created_at), erreurs_application(horodatage), FK chaudes) — valider EXPLAIN avant/après | Élevé/S | Nouveau. **⚠️ Migration Drizzle requise — validation opérateur/COORD1 avant application.** | PERF-1 #1 |
| P1 | 2 | **Paginer listes non bornées** (`/api/mouvements`, `/api/pages-publiques`, `/api/artistes` + autres sans `lirePagination`) ; encadrer `?all=1` | Élevé/S-M | Nouveau. | PERF-1 #2 |
| P2 | 3 | **Éliminer N+1 ledger** `listerEcritures`/`annulerEcrituresOrigine` (fetch groupé `WHERE ecriture_id IN (...)`) — `src/lib/ledger.ts:510-514,425-429` | Moyen-Élevé/M | Nouveau. | PERF-1 #3 |
| P1 | 4 | **Dashboard : agréger en SQL** (count distinct utilisateurs, série billets) au lieu de 5000/20000 lignes en JS — `src/app/page.tsx:157-188` | Moyen/S | Nouveau. | PERF-1 #4 |
| P1 | 5 | **Shimmer skeletons + loading.tsx surfaces critiques** (dashboard root, login, pilotage, vitrine subpages — 105/117 pages sans loading ; 12 existants = texte+blocs gris, pas de shimmer) ; vague A critiques puis B listes puis C détails | Moyen/S-M | = BL-3.14 (étendu). Créer composant Skeleton réutilisable (`prefers-reduced-motion`). | PERF-1 #5 + §0 |
| P2 | 6 | **Images vitrine optimisées** : `next/image` ou `loading="lazy" decoding="async"` + dimensions/variants ; éviter photos originales (`src/app/vitrine/[id]/page.tsx:62` img brut) | Moyen-Élevé/M | Nouveau. | PERF-1 #6 |
| P2 | 7 | **Font Bebas Neue WOFF2 + preload** (swap conservé) | Faible-Moyen/S | = BL-1.8a. | PERF-1 #7 |
| P2 | 8 | **k6 scénarios manquants** (dashboard/pilotage auth, checkout POST billet, ramp/stress/soak) + seuils p95/p99 calibrés sur baseline — plan prêt (perf1 §4) | Élevé (pilotage)/M | = GAP-2 Q-10 (étendu) / BL-4.5 exécution. | PERF-1 #8 |
| P2 | 9 | **Cache/headers assets & public** (Cache-Control immutable fonts/static, policy uploads) + compression vérifiée derrière Traefik/standalone | Moyen/S | = BL-1.8b. | PERF-1 #9 |
| P3 | 10 | **Réduire coût hydration** : audit 85 `"use client"`, extraire îlots interactifs, lazy-load composants lourds (scanner, formulaires) — mesurer bundle analyzer | Moyen/M-Élevé | Nouveau (mesure préalable requise). | PERF-1 #10 |

---

## BL-3 — P2 DETTE/ROBUSTESSE (après BL-1/BL-2 ou en parallèle si capacité)

### Tests (dette P2/P3 — rsi14f1)
| # | Item | Détail | Effort | Source |
|---:|---|---|:---:|---|
| 1 | Tests libs sensibles prioritaires | `src/lib/chiffrement.ts`, `src/lib/idempotence.ts`, `src/lib/cles-api-registre.ts` (P2). Puis P3 : `stripe.ts`, `push.ts`, `ia/*`, `sepa.ts` etc. (21 libs sans test au total). | S/M chacun | rsi14f1 §5.2 (« 21 libs sans test » ; priorité P2 sensibles, P3 infra/clients), §7.2 item 5 |

### Code / hygiène (rsi14f1)
| # | Item | Détail | Effort | Source |
|---:|---|---|:---:|---|
| 2 | Encodage `limiteur-api-publique.test.ts` | Restaurer 4 commentaires UTF-8 (U+FFFD → « Requête… sérialisé… annoncé au-delà… l'en-tête… »). Seul P2 encodage réel confirmé (F1). | S | rsi14f1 §1 (4 U+FFFD réels, L5/L24/L29/L36), §7.2 item 1 ; rsi13 (faux positifs console cp1252) |
| 3 | `console.log` prorata abonnements | `src/app/api/abonnements/[id]/route.ts:116` : remplacer `console.log` (donnée sensible) par log structuré minimal ou retrait ; tracer TODO compta en backlog produit. | S | rsi14f1 §4.2 P3, §7.2 item 2 |
| 4 | Dead-code à confirmer | `src/lib/sepa.ts`, `src/lib/devises.ts` — confirmer usage réel (Knip/grep) puis supprimer ou couvrir par tests. | S | rsi14f1 §4.2 P3, §7.2 item 4 |

### Ops / CI / infra (rsi14f3)
| # | Item | Détail | Effort | Source |
|---:|---|---|:---:|---|
| 5 | `db:seed` idempotent | Rendre le seed paliers/comptes Brevo idempotent (upsert/onConflict). | S/M | rsi14f3 (dette maîtrisée) ; checklist opérateur §2 (seed 20 paliers) ; rapport final §7.c |
| 6 | CI actions pin SHA/digest | Pinning progressif des actions CI par SHA (supply-chain). | S/M | rsi14f3 (dette maîtrisée) ; rapport final §7.c |
| 7 | Alertmanager receivers réels + blackbox branché | Remplacer config alertmanager statique/null ; brancher blackbox exporter ; clarifier packaging monitoring. | M | rsi14f3 (monitoring/alerting incomplet) ; rapport final §7.c (« monitoring/docker-compose.monitoring.yml absent du repo ») |
| 8 | Dashboards Grafana vérifiés en prod | Vérifier dashboards en environnement réel (dépend BL-0 ② stack live). | S (vérif) | [COORD1] ; rsi14f3 |
| 9 | `docs/coord-protocol.md` UTF-16 LE BOM | Reconversion UTF-8 sans BOM sous contrôle (garde-fou GV-07 ; préférer écriture Node/Buffer UTF-8, pas `Add-Content`). **P1 gouvernance** (seul P1 F3). | S | rsi14f3 R-01 (P1) ; rapport final §5 leçon 7 ; AGENTS.md leçons BOM |

### UX / a11y / design résiduels (rsi12a, rsi14f2, pg1, ma1)
| # | Item | Détail | Effort | Source |
|---:|---|---|:---:|---|
| 10 | Bebas display global (Vague B) | 1 fichier `src/app/globals.css` : règle h1/`.aff` display + classe utilitaire, puis valider densité ERP. Gain : couvre 115 titres sans display. | S (fichier unique) mais impact large (validation visuelle requise) | rsi14f2 §4 Vague B (P1, effet massif) ; ma1 (typo display Bebas) |
| 11 | 24 listes PARTIEL + dashboard home/pilotage | Appliquer `.aff`/tokens sur listes PARTIEL restantes + dashboard home/pilotage. | M (lots) | rsi14f2 §4 Vague B |
| 12 | A11y P2 résiduelle | `banniere-consentement`, `palette-commande`, `bouton-feedback`, `widget`/vitrine, `chatter`, `bouton-suppression` (P2-09). | S/M par lot | rsi12a (accessibilité 61/100 ; P0 traités, P2 résiduels) ; rsi13 (a11y 22/25) |
| 13 | ~15 états vides restants | `grep "Aucun"` ciblé → migrer vers composant état vide V4.5. | S/M | rsi12d (états vides traités V4.5 partiellement) ; rapport final §7 |
| 14 | `loading.tsx` longue traîne | Compléter skeletons/chargements sur routes restantes (hors 12 déjà couverts en DYN). | S/M | [COORD1] ; rsi14f2 (motion/états) |
| 15 | RGPD — formulaire exercice droits | Outiller formulaire exercice des droits (accès/rectif/effacement/portabilité). | M | don1 (P2 droits non outillés) ; rsi14f3 R-05 (politiques déclarées, exercice droits à outiller) |
| 16 | Tokens design incomplets | Ajouter tokens typographiques/espacement/rayons/ombres/z-index/transitions (tokens couleur déjà en place V-MAQ-1). | S/M | pg1 PG-01-C05 (P2 tokens incomplets) ; ma1 |
| 17 | `installateur-pwa.tsx` styles inline | Migrer styles inline vers tokens/classes. | S | rsi14f2 (dette inline/contournements) |
| 18 | SVG source logo versionné | Rattacher `logo-midas-vert.png` à une source SVG versionnée (source `docs/LOGO/Association MIDAS 1.svg` introuvable — `scripts/convert-logo-midas.mjs` orphelin). | S (asset/doc) | pg1 G-10, §4 « source SVG absente » |

---

## BL-4 — P3 POLISH/SURVEILLANCE

| # | Item | Détail | Effort | Source |
|---:|---|---|:---:|---|
| 1 | Monitoring compose chemin réel | R-08..R-11 : clarifier/aligner `monitoring/docker-compose.monitoring.yml` (absent du repo, nom cité), doc packaging. | S | rsi14f3 R-08..R-11 ; rapport final §7.c |
| 2 | Fallback Ollama modèle indisponible | `ollama/qwen2.5-coder:14b-instruct-q3_K_M` « model not found » au démarrage — réinstaller le modèle ou retirer/corriger la référence dans les bootstraps. | S | rsi14f3 (dette) ; rsi12-model-timeout (fallback Ollama indisponible) ; rapport final §5 leçon 4 |
| 3 | Contournements inline primitives V-MAQ-s redondants | Migrer les contournements inline restants vers primitives V-MAQ-6 (refactor opportuniste, par composant). | S/M | rsi14f2 (contournements inline) ; rapport final §7.c |
| 4 | Binaires ~15 Mo racine COORDN-G | Artefacts lourds (PDF, polices, binaires logo) en racine/worktree — décision leur chantier (voir BL-0 ⑥ pour les deps PDF). Ne pas committer aveuglément. | S (tri) | [COORD1] ; pg1 PG-01-C01 (P1 binaires racine ~15 Mo) ; rapport final §6 #6 |
| 5 | ⏳ Mesures perf réelles (condition stack live) — **JUSTIFIÉ** | k6 p95/p99, Lighthouse CWV 6 pages, EXPLAIN ANALYZE — exécuter le plan PERF-1 prêt (perf1 §4 : scénarios/seuils/commandes). **Placeholder conservé volontairement : stack live requise (WSL2/VPS, BL-0 ②).** | M (exécution + rapport) | PERF-1 §4/§6 ; checklist opérateur §5 #9 ; BL-0 ② |

---

## BL-5 — STRATÉGIQUE / VERSIONS SUIVANTES (v1.3+)

> Items non planifiés en v1.2. Dépendent de décisions produit et/ou de la complétion BL-1/BL-2.

| # | Item | Détail | Effort | Source |
|---:|---|---|:---:|---|
| 1 | **PDF/DA productisé** | Certificats, cartes adhérent QR, faire-part — condition : décision deps PDF (BL-0 ⑥) + DA `cabaret-midas` v1.2 (`docs/da/`, registre `docs/da/README.md`). | L | [COORD1] ; pg1 G-01/G-06 (désync deps PDF) ; AGENTS.md § « DA graphiques » |
| 2 | **CRM sponsors approfondi** | Contreparties, relances, pipeline. | L | rsi12c (CRM sponsors partiel) ; [COORD1] |
| 3 | **Ventes groupées / B2B** | Parcours B2B, facturation groupée. | L | [COORD1] |
| 4 | **SLO/uptime mesuré** | Définition SLO, mesure uptime, alerting bout-en-bout. | M/L | rsi14f3 (observabilité partielle) ; [COORD1] |
| 5 | **Badges adhérent/bénévoles** (gamification destination) | Upon portails adhérent (BL-2.2) et bénévoles (BL-2.3). | M | rsi12d (gamification) ; [COORD1] |
| 6 | **Stock/matériel DIR** (jours avant rupture) | Jauge stock / jours avant rupture (direction). | M | [COORD1] |
| 7 | **Sell-out/pace + objectifs conversion** | **REPORTÉS** par directive opérateur 2027-01-02 (ne pas implémenter sans réactivation explicite). | — (reporté) | [COORD1] « REPORTÉS par directive opérateur 2027-01-02 » |
| 8 | **ETA produit v1.1 support** | Fourchettes + disclosures statiques + alertes pro (plan déjà gravé rsi11 §Volet 4). | M | rsi11 (volet 4 ETA produit) ; `docs/eta-matrice-calibration.md` ; [COORD1] |

---

## Règles de tenue à jour du backlog

1. **1 item = 1 fichier/agent (R4).** Aucun agent ne travaille sur le même fichier qu'un autre. Découper les chantiers L en lots fichier.
2. **ETA à l'attribution.** Toute prise en charge déclare `ETA_decl=[optimale,probable]` (base type + coefficients, `docs/eta-matrice-calibration.md` v1.0 / `scripts/eta-calcul.ts`). Planning sur la borne probable (U2). Risque quota ×2-3 en sus, jamais en nominal.
3. **Écart E7 consigné à chaque clôture.** `[ETAT-FIN]` : `ETA_decl=[a,b] reel=R écart=%` (bus/finding). Recalibrage médiane glissante N=5 (U3) ; revue de matrice si écart > ±50 % vs probable (U4).
4. **Mise à jour upon GAP-1/GAP-2/PERF-1.** Fusion réalisée 2027-01-02 (voir journal). Pour futures mises à jour : compléter les sections réservées, fusionner les TOP 15/10 dans BL-1/BL-2 (ou BL-3) par impact×effort, dater la fusion, citer la source.
5. **Priorités P0 > P1 > P2 > P3.** Un BL-n ne démarre qu'après décision/traitement des bloqueurs BL-(n-1) pertinents (sauf parallélisme explicite sans conflit de fichiers).
6. **BL-0 jamais délégué.** Actions/décisions opérateur = humaines uniquement. Un agent peut préparer un livrable d'aide, jamais cocher/valider un BL-0.
7. **Preuve matérielle (R23).** Toute clôture d'item = commit hashé, QA 4/4 sur HEAD committé (R14), référence de finding. Pas de conformité déclarée sans preuve.
8. **Encodage.** Fichier UTF-8 sans BOM (GV-07). Ne pas utiliser `Add-Content` PowerShell pour ce document.
9. **Scope git.** Commit limité à `docs/backlog-priorise-2027-01-02.md` (`--only`/pathspec). Jamais `git add -A` sur working tree sale.

---

## Journal des mises à jour

| Date | Auteur | Changement |
|---|---|---|
| 2027-01-02 | agent backlog (iceman-free) | Création initiale. Fusion BL-0..BL-5 depuis rapport final + checklist opérateur + RSI12a-d/13/14f1-f3/PG1/MA1/DON1. Sections GAP-1/GAP-2/PERF-1 réservées (placeholder, depuis fusionné). |
| 2027-01-02 | agent backlog (iceman-free) | **Fusion 3 audits** GAP-1/GAP-2/PERF-1 dans BL-1.6-8 et BL-2.8/9/10 (TOP 15/15/10) ; dédoublonnage vs BL existants ; marquage en vol T1 (PUB-1/PUB-2 U-01 = BL-1.1, REL-BREVO #4/#5 = BL-1.5, polish D-02 = BL-0 #11). Sources : `gap1-coverage-fonctionnelle-2027-01-02.md` (commit `6a579a00`), `gap2-qualite-v12-2027-01-02.md` (`de88be9e`), `perf1-optimisation-2027-01-02.md` (`41362f32`). **Décision opérateur 2027-01-02 : rétentions — « pas de purge auto audit_log »** (webhooks 180 j purgés V-COMP ; demandes_amelioration sans purge) → BL-0 #8 clos. BL-4.5 conservé (placeholder justifié : stack live requise WSL2/VPS). |
