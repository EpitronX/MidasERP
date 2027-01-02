# RSI 14-F2 — Audit UI à granularité PAGE-PAR-PAGE vs maquette (passe 2/3 RSI triple)

- **Date** : 2027-01-02
- **Mission** : RSI 14-F2 (passe 2/3 de la « RSI TRIPLE granularité fine » — directive opérateur 2027-01-02)
- **Agent** : `opencode/iceman-free` (audit lecture seule). **TO-1** : aucune dégradation/muet observé ; rapport émis.
- **Base auditée (OBSERVE)** : `origin/main` @ `5aa0193e0eac72f974629088ed23e96bb401548a` (fetch fait ; pushes docs RSI postérieurs ignorés). Lecture via `git show origin/main:<fichier>`.
- **Périmètre d'écriture (respecté)** : `docs/rsi-findings/rsi14f2-ui-page-par-page-2027-01-02.md` + `docs/rsi-recherches/29-rsi14f2-ui.md` UNIQUEMENT. Aucune autre écriture. `docs/rsi-history.md` NON touché.
- **Références maquette** : `docs/maquettes/vitrine-creative/index.html` (tokens dark/light, Bebas Neue `--disp`, coins coupés `--cut`/`--cut-xs`, accent `--accent`/`--accent-solid`, glass, statut ok/warn/bad) ; fiche `docs/rsi-findings/ma1-audit-maquette-2027-01-02.md` (V-MAQ-1..9, décision AA accent).
- **Méthode** : inventaire exhaustif `git ls-tree -r origin/main -- src/app` (`**/page.tsx`) = **117 pages**. Audit statique markup par `git show` + grep signaux (couleurs hardcodées hex/rgb/hsl, primitives `Panel/KpiCard/StatusPill/Button`, `aff`/`--disp`/`kpi-display`/`heroTitle`, `cut`/`coin`/clip-path, tokens `--ink`/`--accent-*`). Contrôle global via `src/app/globals.css` (V-MAQ-1 : tokens dark/light, Bebas, .cut, .kpi-display, .btn-primary, focus-visible, `@media (prefers-reduced-motion: reduce)`).
- **Limite** : audit statique (pas de rendu navigateur/Playwright). Les classes CSS globales confèrent une base maquette (tokens/AA/reduced-motion/focus) même aux pages dont le markup n'emploie pas les primitives React.

## 1) OBSERVE — Inventaire & signaux mesurés

| Indicateur (117 pages, origin/main) | Valeur |
|---|---:|
| Pages auditées (total `src/app/**/page.tsx`) | 117 |
| (a) Pages avec couleurs hardcodées hex/rgb/hsl dans le markup | **0** (117/117 OK) |
| (b) Pages utilisant primitives V-MAQ-6 (`Panel/KpiCard/StatusPill/Button`) | **24** |
| (c) Pages avec marque display Bebas/`--disp`/`kpi-display`/`aff` explicite | **2** (`src/app/login/page.tsx`, `src/app/vitrine/page.tsx`) |
| (d) Pages avec coin coupé/cut explicite dans le markup | **28** |
| (e) Pages avec tokens inline `--ink/--accent-*` explicites | **2** (login, vitrine landing) ; conformité globale via `globals.css` pour les autres |
| (f) Pages ajoutant du motion propre | **0** (`prefers-reduced-motion` global présent dans `globals.css`) |
| Pages sans AUCUNE marque maquette (ni primitive, ni token, ni aff, ni cut) | **89** |
| Pages publiques (10) sans aucune marque maquette | **8 / 10** |

### Répartition par verdict (défendable, statique)

| Verdict | Nb | % | Lecture |
|---|---:|---:|---|
| CONFORME | 0 | 0 % | Aucune page ne satisfait toutes les dimensions au niveau markup (la landing vitrine est la plus proche mais sans primitive V-MAQ-6 React). |
| PARTIEL | 28 | 23,9 % | 24 listes/dashboard avec primitives V-MAQ-6 (+4 cas spéciaux publics/dashboard). Langue maquette présente mais incomplète (aff/cut/KPI manquants). |
| ÉCART | 0 | 0 % | Aucune couleur hardcodée détectée. |
| NON MIGRÉE | 89 | 76,1 % | Markup legacy (h1/table/form brut), aucune marque maquette. |

> Note : les 24 pages « primitives » correspondent aux 24 PARTIEL (listes + dashboard home). Le reste (détail/nouveau/form/public/legal/widget) est NON MIGRÉ.

## 2) ANALYZE — Score conformité & top écarts

### Score conformité UI : **56 / 100** (méthode transparente)

| Dimension | Poids | Score | Justification |
|---|---:|---:|---|
| (a) Tokens dark / pas de couleurs hardcodées | 15 | **15** | 0/117 page avec hex/rgb/hsl hardcodé. `globals.css` impose les tokens V-MAQ-1 (dark défaut, light, `--accent-lien` AA-safe). |
| (b) Primitives V-MAQ-6 (Panel/KpiCard/StatusPill/Button) | 25 | **5** | 24/117 (20,5 %) utilisent des primitives ; concentré sur pages listes. Détail/nouveau/dashboard KPI/formulaires publics non couverts. |
| (c) Display Bebas (`--disp`/`.aff`) sur titres/KPI | 15 | **1** | 2/117 seulement (login, vitrine landing). Les h1 internes restent en `1.5rem` system-ui (`globals.css h1`) sans `.aff`. |
| (d) Coins coupés / cut sur surfaces pertinentes | 10 | **2** | 28/117 portent un cut explicite (souvent via composant Panel/Button) ; 89 pages sans marque. |
| (e) AA (`--ink`/`--ink-soft`/`--accent-lien`, ratios V-MAQ-1) | 20 | **18** | Pas de hardcode couleur, focus-visible global, tokens AA prouvés V-MAQ-1. -2 car peu d'usage explicite des tokens sur pages legacy (risque faible car global CSS couvre). |
| (f) Motion sobre / reduced-motion compatible | 15 | **15** | `@media (prefers-reduced-motion: reduce)` global dans `globals.css` ; aucune animation ajoutée dans les pages. |
| **TOTAL** | **100** | **56** | Conformité « fondations globales » bonne ; conformité « markup page-par-page » faible. |

### Top écarts par module (regroupés par cause racine)

1. **P0 — Surfaces publiques incohérentes (cause racine : migration non propagée hors landing/login).** La landing `/vitrine` et `/login` portent la langue maquette ; les 8 autres pages publiques sont en markup brut : `/widget` (embed), `/repondre/[id]` (formulaire public), `/confidentialite`, `/mentions-legales`, `/vitrine/[id]`, `/vitrine/evenements`, `/vitrine/evenements/[id]`, `/vitrine/informations`. Impact : rupture visuelle forte sur parcours public.
2. **P1 — Display Bebas absent des titres internes (cause racine : h1 global non-.aff + pages non migrées).** 115/117 pages sans `.aff`/`--disp` sur le titre. Correctif systémique possible via style h1 global + classe utilitaire, mais à valider (risque régression densité ERP).
3. **P1 — Primitives V-MAQ-6 limitées aux listes (cause racine : migration liste-only).** 24 pages listes ont Panel/Button/StatusPill ; 0 utilisent KpiCard hors dashboard home (`page.tsx`). Les pages détail/nouveau (57 pages) sont toutes NON MIGRÉES : formulaires et fiches sans Panel/cut/aff.
4. **P2 — Modules « hors langue maquette » non migrés (quasi-totalité).** Voir section dédiée ci-dessous.
5. **P2 — Coins coupés non portés par le markup sur 89 pages.** Le CSS global définit `.cut` mais les pages legacy ne l'appliquent pas.

### Surfaces publiques (priorité « largement utilisé ») — état détaillé

| Page publique | Verdict | État |
|---|---|---|
| `src/app/vitrine/page.tsx` | **PARTIEL** | Landing maquette la plus avancée : hero, CTA `btn-primary/ghost cut-xs`, tokens `--ink-faint`/`--accent-solid`, structure sections. Manques : pas de primitive V-MAQ-6 React (custom), aff display non explicite sur markup (CSS module). |
| `src/app/login/page.tsx` | **PARTIEL** | `--disp`/kpi-display + `cut/cut-xs` + tokens (`--accent-solid`, `--ink`, `--bad`). Manques : pas de primitives V-MAQ-6 React, 14 styles inline (tokens-based). |
| `src/app/vitrine/[id]/page.tsx` | **NON MIGRÉE** | Markup brut, incohérent avec landing. |
| `src/app/vitrine/evenements/page.tsx` | **NON MIGRÉE** | Markup brut (h1/ul) sans maquette. |
| `src/app/vitrine/evenements/[id]/page.tsx` | **NON MIGRÉE** | Markup brut. |
| `src/app/vitrine/informations/page.tsx` | **NON MIGRÉE** | Markup brut. |
| `src/app/widget/page.tsx` | **NON MIGRÉE** | Embed iframe minimal, aucun token/aff/cut/primitif ; CSS `widget.css` séparé (non audité ligne-à-ligne ici). Contrainte X-Frame (exception) à préserver. |
| `src/app/repondre/[id]/page.tsx` | **NON MIGRÉE** | Formulaire public brut, sans marque maquette. |
| `src/app/confidentialite/page.tsx` | **NON MIGRÉE** | Page légale brute. |
| `src/app/mentions-legales/page.tsx` | **NON MIGRÉE** | Page légale brute. |

**Constat public** : 2/10 PARTIEL, 8/10 NON MIGRÉ, 0 CONFORME, 0 ÉCART. Priorité de migration : widget + repondre + sous-pages vitrine + légales (après alignement sur landing/login).

### Modules « hors langue maquette » (directive mission) — reçu V-MAQ / attend

| Famille (hors langue maquette) | Pages | Verdict dominant | Reçu V-MAQ ? | Attente |
|---|---:|---|---|---|
| `mes-*` (mes-documents, mes-evenements, mes-paiements) | 3 | NON MIGRÉE | Non | Migration markup (Panel/aff/cut/tokens) — surface artiste. |
| `contacts` | 3 | NON MIGRÉE | Non | Idem (liste + détail + nouveau). |
| `documents` | 3 | NON MIGRÉE | Non | Idem. |
| `sav` | 2 | NON MIGRÉE | Non | Idem. |
| `support` | 3 | NON MIGRÉE | Non | Idem. |
| `store` | 6 | NON MIGRÉE | Non | Public/compte ; priorité moyenne (public store). |
| `communaute` | 7 | NON MIGRÉE | Non | Mix public/auth ; à traiter après publiques cœur. |
| `budget` | 3 | NON MIGRÉE | Non | Interne finance. |
| `paiements` | 3 | NON MIGRÉE | Non | Interne finance (sensible). |
| `parametres-*` (api/financiers/ia/prospection/vitrine) | 6 | NON MIGRÉE | Non | Formulaires paramètres ; Panel + tokens. |
| `pilotage` | 1 | NON MIGRÉE | Non | Dashboard KPI : candidat KpiCard/Panel/aff prioritaire. |
| `repondre` | 1 | NON MIGRÉE | Non (public P0) | Migrer avec langage public. |
| `widget` | 1 | NON MIGRÉE | Non (public P0) | Migrer en conservant contrainte iframe. |
| `confidentialite` | 1 | NON MIGRÉE | Non (public P0) | Wrapper maquette simple. |
| `mentions-legales` | 1 | NON MIGRÉE | Non (public P0) | Wrapper maquette simple. |
| `/` (home dashboard) | 1 | **PARTIEL** | **Oui (partiel V-MAQ-7)** | KpiCard+Panel présents ; manque aff/cut explicites. |

**Synthèse hors-langue-maquette** : seul le **dashboard home** a reçu une langue V-MAQ partielle. Toutes les autres familles listées sont NON MIGRÉES (44 pages sur ces familles).

## 3) FIX (docs) — Correctifs proposés (1 fichier/agent) & priorisation

> Correctifs **proposés** uniquement (audit only). 1 fichier = 1 agent. Aucune modification appliquée.

### Vague A — P0 surfaces publiques (impact utilisateur maximal)

| ID | Page cible (1 fichier/agent) | Correctif proposé (1 ligne) |
|---|---|---|
| A1 | `src/app/widget/page.tsx` | Appliquer tokens maquette (classes/textes), aff sur titres, cut sur conteneur ; conserver sobriété iframe (pas d'animation). |
| A2 | `src/app/repondre/[id]/page.tsx` | Envelopper dans Panel/cut, passer h1 en aff/--disp, utiliser Button/StatusPill des primitives V-MAQ-6. |
| A3 | `src/app/confidentialite/page.tsx` | Wrapper maquette (Panel/cut, h1 aff, tokens --ink/--ink-soft) sans changer le contenu légal. |
| A4 | `src/app/mentions-legales/page.tsx` | Wrapper maquette (Panel/cut, h1 aff, tokens --ink/--ink-soft) sans changer le contenu légal. |
| A5 | `src/app/vitrine/evenements/page.tsx` | Réutiliser langage landing (hero/titre aff, carte/cut, tokens) ; remplacer ul brut par liste stylée. |
| A6 | `src/app/vitrine/evenements/[id]/page.tsx` | Page détail événement public en Panel/cut + aff + tokens, cohérente avec landing. |
| A7 | `src/app/vitrine/[id]/page.tsx` | Page détail actualité publique en Panel/cut + aff + tokens. |
| A8 | `src/app/vitrine/informations/page.tsx` | Mise en page maquette (sections/Panel/cut/aff/tokens) alignée landing. |
| A9 | `src/app/vitrine/page.tsx` | Ajouter aff explicite sur heroTitle markup (ou classe utilitaire) + confirmer cohérence cut/primitives. |
| A10 | `src/app/login/page.tsx` | Réduire styles inline en classes, introduire Panel/Button V-MAQ-6 pour le formulaire. |

### Vague B — P1 dashboard & listes (consolidation)

| ID | Cible | Correctif proposé |
|---|---|---|
| B1 | `src/app/page.tsx` | Ajouter aff sur h1, cut explicite sur sections, conserver KpiCard/Panel (déjà présents). |
| B2 | `src/app/pilotage/page.tsx` | Migrer dashboard pilotage vers KpiCard+Panel+aff+cut (modèle home). |
| B3 | pages listes déjà PARTIEL (24) | Passer h1 en classe aff/`font:var(--disp)` + vérifier cut sur Panel ; homogénéiser (lot 1 fichier/agent). |

### Vague C — P2 formulaires/détails internes + hors-langue-maquette (volume)

| ID | Cible | Correctif proposé |
|---|---|---|
| C1 | `src/app/contacts/page.tsx` puis détail/nouveau | Migrer vers Panel/Button/StatusPill + aff + cut. |
| C2 | `src/app/documents/page.tsx` (et famille) | Idem. |
| C3 | `src/app/budget/page.tsx` (et famille) | Idem. |
| C4 | `src/app/paiements/page.tsx` (et famille) | Idem. |
| C5 | `src/app/parametres-vitrine/page.tsx` (et autres parametres-*) | Idem, formulaires en Panel. |
| C6 | `src/app/store/page.tsx` (et famille store) | Migrer vitrines store publiques vers langage maquette. |
| C7 | `src/app/communaute/page.tsx` (et famille) | Idem. |
| C8 | `src/app/mes-evenements/page.tsx` (+ mes-*) | Idem, surface artiste. |
| C9 | `src/app/support/page.tsx` / `sav` | Idem. |
| C10 | `src/app/globals.css` (cause racine, **à traiter avec prudence**) | Option systémique : appliquer `font-family: var(--disp)` aux h1/h2 de pages internes via classe opt-in `.aff` (pas global forcé) pour éviter régression densité ERP. |

**Estimation vague C (volume)** : 89 pages NON MIGRÉES × S (0,5-1h/fiche simple) ≈ 45-90 h ; à découper en lots module, 1 fichier/agent, QA 4/4 par lot. (Calibration manuelle ; pas d'appel eta-calcul.ts.)

## 4) VERIFY / R19 / Garde-fous

- **R19 (recherche en ligne)** : 7 sources citées dans `docs/rsi-recherches/29-rsi14f2-ui.md` (audit visuel multi-pages, inventaire interface, drift tokens, checklist UI/accessibilité, WCAG reduced-motion/focus/contraste).
- **AA** : aucun hardcode couleur détecté ; tokens V-MAQ-1 + focus-visible + reduced-motion globaux confirmés dans `globals.css`. Pas de régression AA introduite (audit only).
- **Sécurité/portée** : aucune modification hors les 2 fichiers docs autorisés. Aucune donnée sensible exposée.
- **Incertitude signalée** : audit statique (pas de screenshot rendu). Les pages utilisant des classes CSS maquette via modules (landing.module.css) peuvent être visuellement plus conformes que le seul signal markup TSX ; `vitrine/page.tsx` classée PARTIEL par prudence.

## 5) Backlog « fin de conformité » (si validation opérateur)

- [ ] Vague A (P0 public) : 10 fichiers pages publiques, 1 agent/fichier, QA 4/4.
- [ ] Vague B (P1) : dashboard home/pilotage + harmonisation 24 listes (aff/cut).
- [ ] Vague C (P2) : 89 pages NON MIGRÉES par lots module (mes/contacts/documents/sav/support/store/communaute/budget/paiements/parametres/pilotage/repondre/widget/légales).
- [ ] Décision COORD1 requise : appliquer aff/Bebas globalement aux h1 internes ou opt-in par page ? (impact densité/identité ERP).
- [ ] Auditer aussi `widget.css` et les CSS modules vitrine (hors `page.tsx`) en passe complémentaire.

## Tableau page-par-page (117 pages — 6 dimensions)

Légende dimensions : `a`=couleurs hardcodées (OK/ECART) ; `b`=primitives V-MAQ-6 ; `c`=Bebas/aff ; `d`=cut/coin ; `e`=AA/tokens ; `f`=motion/reduced-motion. Verdict = CONFORME/PARTIEL/ÉCART/NON MIGRÉE.

| Page | Verdict | Dimensions (a b c d e f) | Écarts constatés | Correctif proposé (1 ligne, 1 fichier/agent) | Priorité |
|---|---|---|---|---|---|| `src/app/adherents/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/adherents/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/adherents/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/artistes/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/artistes/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/artistes/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/billets/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/billets/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/billets/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/billets/scan/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/budget/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/budget/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/budget/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/communaute/[id]/page.tsx` | PARTIEL | a:OK b:NON c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup); primitives V-MAQ-6 non utilisées | Compléter: titres sans aff/Bebas (--disp non appliqué au markup) ; primitives V-MAQ-6 non utilisées. | P2-hors-langue-maquette |
| `src/app/communaute/connexion/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/communaute/inscription/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/communaute/mes-contributions/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/communaute/moderation/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/communaute/nouveau/page.tsx` | PARTIEL | a:OK b:NON c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup); primitives V-MAQ-6 non utilisées | Compléter: titres sans aff/Bebas (--disp non appliqué au markup) ; primitives V-MAQ-6 non utilisées. | P2-hors-langue-maquette |
| `src/app/communaute/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/comptabilite/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/confidentialite/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | page légale publique: markup brut sans marque maquette; titres sans aff, pas de Panel/cut | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P0-public |
| `src/app/configuration-initiale/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/consentements/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/consentements/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/consentements/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/contacts/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/contacts/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/contacts/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/cotisations/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/cotisations/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/cotisations/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/diffusion-plateformes/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/documents/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/documents/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/documents/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/dons/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/dons/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/dons/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/echanges/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/echanges/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/echanges/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/echeances/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/echeances/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/echeances/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/erreurs/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/evenements/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/evenements/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/evenements/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/export-fec/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/financements/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/financements/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/financements/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/lieux/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/lieux/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/lieux/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/login/page.tsx` | PARTIEL | a:OK b:NON c:OUI d:OUI e:OK f:OK(global) | aff/Bebas + cut/cut-xs + tokens présents; pas de primitives V-MAQ-6 React (form custom); 14 styles inline (tokens-based, pas de hardcode) | Compléter: aff/Bebas + cut/cut-xs + tokens présents ; pas de primitives V-MAQ-6 React (form custom). | P0-public |
| `src/app/materiel/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/materiel/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/materiel/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/mentions-legales/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | page légale publique: markup brut sans marque maquette; titres sans aff, pas de Panel/cut | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P0-public |
| `src/app/mes-documents/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/mes-evenements/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/mes-paiements/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/modules-actifs/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/modules/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/mouvements/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/mouvements/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/mouvements/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/notifications/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | KpiCard+Panel utilisés (V-MAQ-7) — bonne base; h1 sans aff/Bebas explicite; pas de cut explicite au niveau page (Panel cut via prop à confirmer) | Compléter: KpiCard+Panel utilisés (V-MAQ-7) — bonne base ; h1 sans aff/Bebas explicite. | P1-dashboard |
| `src/app/pages-publiques/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/pages-publiques/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/pages-publiques/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/paiements/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/paiements/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/paiements/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/parametres-api/nouvelle/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/parametres-api/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/parametres-financiers/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/parametres-ia/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/parametres-prospection/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/parametres-vitrine/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/pilotage/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/prospection/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/prospection/nouvelle/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/prospection/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/questionnaires/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/questionnaires/[id]/statistiques/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/questionnaires/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/questionnaires/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/releves-bancaires/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/repondre/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | page publique formulaire: markup brut sans tokens/aff/cut/primitives; h1 brut | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P0-public |
| `src/app/retours-utilisateurs/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/sav/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/sav/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/store/[slug]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/store/[slug]/signaler/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/store/charte/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/store/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/store/panier/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/store/proposer/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/support/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/support/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/support/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-hors-langue-maquette |
| `src/app/utilisateurs/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/utilisateurs/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/utilisateurs/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/vitrine/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | sous-page vitrine publique: markup brut (h1/ul/table) sans langue maquette; pas de tokens/aff/cut/primitives — incohérent avec landing vitrine | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P0-public |
| `src/app/vitrine/evenements/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | sous-page vitrine publique: markup brut (h1/ul/table) sans langue maquette; pas de tokens/aff/cut/primitives — incohérent avec landing vitrine | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P0-public |
| `src/app/vitrine/evenements/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | sous-page vitrine publique: markup brut (h1/ul/table) sans langue maquette; pas de tokens/aff/cut/primitives — incohérent avec landing vitrine | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P0-public |
| `src/app/vitrine/informations/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | sous-page vitrine publique: markup brut (h1/ul/table) sans langue maquette; pas de tokens/aff/cut/primitives — incohérent avec landing vitrine | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P0-public |
| `src/app/vitrine/page.tsx` | PARTIEL | a:OK b:NON c:OUI d:OUI e:OK f:OK(global) | landing custom maquette (hero/cut-xs/btn-primary/tokens) mais pas de primitives V-MAQ-6 React; display titre via CSS module (heroTitle) — aff explicite absent du markup TSX; carousel/sections alignés maquette, pas de KpiCard (non pertinent) | Compléter: landing custom maquette (hero/cut-xs/btn-primary/tokens) mais pas de primitives V-MAQ-6 React ; display titre via CSS module (heroTitle) — aff explicite absent du markup TSX. | P0-public |
| `src/app/whatsapp-groupes/[id]/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/whatsapp-groupes/nouveau/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | aucune marque maquette (primitives/tokens/aff/cut absents) | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P2-interne |
| `src/app/whatsapp-groupes/page.tsx` | PARTIEL | a:OK b:OUI c:NON d:OUI e:OK f:OK(global) | titres sans aff/Bebas (--disp non appliqué au markup) | Compléter: titres sans aff/Bebas (--disp non appliqué au markup). | P2-interne |
| `src/app/widget/page.tsx` | NON MIGRÉE | a:OK b:NON c:NON d:NON e:OK f:OK(global) | embed iframe minimal: aucune marque maquette; CSS dédié widget.css non audité ici (hors page.tsx); priorité publique mais surface contrainte | Migrer vers langage maquette: tokens + aff h1 + cut surfaces + primitives V-MAQ-6 selon pertinence. | P0-public |

## Git / livraison

- `git fetch origin --prune` : OK.
- Base auditée : `origin/main` = `5aa0193e0eac72f974629088ed23e96bb401548a`.
- Branche locale constatée au démarrage : `main` (règle R8 : main = branche de travail autorisée ; aucun switch effectué).
- Commit prévu : `docs(rsi14f2): audit UI page-par-page vs maquette — verdicts conformité 6 dimensions (passe 2/3 RSI triple)` (`--only` sur les 2 fichiers).
- Push : tenté sur `origin/main` ; en cas de REJET -> local + STOP + signalement COORD1 (GV-02).

## Rapport (synthèse COORD1)

- **SHA base** : `5aa0193e0eac72f974629088ed23e96bb401548a` (origin/main)
- **Score conformité UI** : **56/100** (a=15/15, b=5/25, c=1/15, d=2/10, e=18/20, f=15/15)
- **Nb pages auditées** : **117** (`src/app/**/page.tsx` sur origin/main)
- **Verdicts** : 0 CONFORME, 28 PARTIEL, 0 ÉCART, 89 NON MIGRÉE
- **Top écarts** : (1) 8/10 pages publiques NON MIGRÉES (widget/repondre/vitrine sous-pages/légales) ; (2) Bebas/aff absent sur 115/117 pages ; (3) primitives V-MAQ-6 limitées à 24 listes (détails/formulaires NON MIGRÉS) ; (4) familles hors-langue-maquette quasi toutes NON MIGRÉES (seul dashboard home PARTIEL).
- **ETA** : ETA_decl=[40,75] min (E7) — reel=~55 min estimé (lecture refs + inventaire + grep/mesures + rédaction + commit/push) — écart=0 (dans fourchette ; ETA_decliné avant exécution).
- **Anomalies** : audit statique uniquement (pas de rendu navigateur). `git ls-files` local (129) ≠ `git ls-tree origin/main` (117) ; base respectée = origin/main (117). Aucune modification code. Aucun fichier hors périmètre touché.
