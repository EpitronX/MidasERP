# MA1 — Audit conformité UI vs maquette « vitrine-creative »

- **Date** : 2027-01-02
- **Agent** : sous-agent `opencode/iceman-free` (mission audit maquette, lecture seule hors ce doc)
- **Branche** : `main` (HEAD local au moment du fetch : `5cd0fc85`, post V4-b) ; `git fetch origin` effectué (origin/main = `13eeb790` au fetch, voir section Git)
- **Périmètre d'écriture** : ce fichier uniquement (`docs/rsi-findings/ma1-audit-maquette-2027-01-02.md`). Aucune autre écriture. `docs/rsi-recherches/25-*.md` non créé (aucune source externe citée).
- **Contrainte COORDN-G** : le dossier maquette est dans le repo (`docs/maquettes/`) ; pas d'indice explicite « templates/output COORDN-G », mais par prudence **LECTURE SEULE STRICTE** appliquée à tout le contenu maquette (aucune modification/commit de ces fichiers).

---

## Étape 0 — Localisation de la maquette

### Recherche
- Scan racine `C:\projets\MidasERP` (profondeur 1) : dossiers constatés = `.coord, .github, .husky, .next, .opencode, docs, drizzle, e2e, fonts, infra, loadtests, monitoring, node_modules, public, scripts, src, templates` (+ sous-dossiers `.next/*`, `node_modules/*`).
- Scan récursif profondeur 3 (excl. `node_modules/.next/.git`) filtré `maquette|mockup|design` : **1 correspondance** → `C:\projets\MidasERP\docs\maquettes` (nom `maquettes`, pluriel — correspond au motif).
- Emplacements plausibles vérifiés : racine, `docs/`, `public/`, `design/` (inexistant), `templates/` (existe mais contient des `.tex`, pas une maquette UI web). Aucun autre dossier `maquette/mockup`.

### Emplacement retenu
`C:\projets\MidasERP\docs\maquettes\vitrine-creative/`

### Inventaire (fichiers, tailles, types)

| Fichier | Taille (octets) | Type | Rôle déduit |
|---|---:|---|---|
| `index.html` | 138 409 | HTML | Maquette mono-page complète (vitrine + écran interne démo) |
| `assets/polices/polices.css` | 293 | CSS | Déclaration `@font-face` Bebas Neue auto-hébergée |
| `assets/polices/bebas-neue.ttf` | 56 136 | TTF | Police display Bebas Neue (SIL OFL 1.1, mentionnée dans le CSS) |
| `assets/font-awesome/css/all.min.css` | 103 009 | CSS | Icônes Font Awesome (local) |
| `assets/font-awesome/webfonts/fa-solid-900.woff2` | 156 400 | WOFF2 | Webfont FA solid |
| `assets/font-awesome/webfonts/fa-solid-900.ttf` | 420 332 | TTF | Webfont FA solid |
| `assets/font-awesome/webfonts/fa-regular-400.woff2` | 25 392 | WOFF2 | Webfont FA regular |
| `assets/font-awesome/webfonts/fa-regular-400.ttf` | 67 860 | TTF | Webfont FA regular |
| `assets/font-awesome/webfonts/fa-brands-400.woff2` | 117 852 | WOFF2 | Webfont FA brands |
| `assets/font-awesome/webfonts/fa-brands-400.ttf` | 209 128 | TTF | Webfont FA brands |
| `assets/js/gsap.min.js` | 72 214 | JS | Animation (GSAP) |
| `assets/js/ScrollTrigger.min.js` | 43 380 | JS | Animation scroll |
| `assets/js/lenis.min.js` | 12 790 | JS | Smooth scroll |

**Aucune image PNG/JPG/SVG/WEBP** dans le dossier (les visuels sont CSS/SVG inline/canvas/placeholders texte). Pas de PDF, pas d'export Figma.

**Note d'encodage** : le HTML présente du mojibake visible (ex. `Vitrine crAcative`, `A%vAcnements`, `RAcserver`, `�,�`) — artefact d'encodage du fichier, pas une intention de design. Les intentions sont reconstituées depuis la structure/les classes/les tokens.

---

## Étape 1 — Fiche « système de design de la maquette »

Source lue en profondeur : `docs/maquettes/vitrine-creative/index.html` (2160 lignes, structure + CSS inline + sections + JS), `assets/polices/polices.css`.

### 1.1 Palette (tokens observés)

| Token | Thème sombre (défaut `:root`) | Thème clair (`:root[data-theme="light"]`) | Usage |
|---|---|---|---|
| `--bg` | `#000000` | `#ffffff` | Fond page |
| `--bg-soft` | `#161616` | `#f2f2f1` | Surfaces secondaires / CTA band / cartes fallback |
| `--ink` | `#f3efe9` | `#191918` | Texte principal |
| `--ink-soft` | `#c9beae` | `#55564f` | Texte secondaire |
| `--ink-faint` | `#ab9f93` | `#86867d` | Texte discret / légendes |
| `--line` | `rgba(243,239,233,0.12)` | `rgba(20,20,18,0.1)` | Bordures / séparateurs |
| `--accent` | `#ff2e63` | `#c4134f` | Accent principal (actions, marque, détails) |
| `--accent-h` | `343` | (hérité) | Teinte HSL pour dérivés |
| `--accent-ink` | `#ffffff` | `#ffffff` | Texte sur accent |
| `--accent-solid` | `linear-gradient(135deg,#c4134f,#8a0f35)` | idem | Fond bouton primaire / marque / delta |
| `--glow-orange` | `#e8903a` | — | Halo décoratif |
| `--glow-purple` | `#7c3aed` | — | Halo décoratif |
| `--glass-bg` | `rgba(243,239,233,0.08)` | `rgba(255,255,255,0.6)` | Surface verre |
| `--glass-border` | `rgba(243,239,233,0.18)` | `rgba(20,20,18,0.12)` | Bord verre |
| `--glass-shadow` | `rgba(0,0,0,0.5)` | `rgba(0,0,0,0.12)` | Ombre verre |
| `--ok` | `#8CBF8A` | `#1f5a34` | Statut confirmé / delta positif |
| `--warn` | `#e8903a` | `#6e4610` | Statut en attente |
| `--bad` | `#D98C8C` | `#8a3324` | Statut annulé / delta négatif |

Autres couleurs notables (hors tokens) : bouton dark CTA `#fff` sur accent-solid, bordure top CTA band `2px solid var(--accent)`, grille fine/anneaux `rgba(...)`, ombres noires.

### 1.2 Typographie

| Rôle | Valeur |
|---|---|
| Display (titres, marque, chiffres KPI) | `--disp: 'Bebas Neue', system-ui, sans-serif` (`.aff` = font-family + `letter-spacing:.01em`) |
| Corps / UI | `--body: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` |
| Chargement police | `@font-face` local `assets/polices/bebas-neue.ttf`, `font-display: swap`, poids 400, SIL OFL 1.1 |
| H1 hero | Bebas Neue, très grand (`clamp(...)`), uppercase implicite par police, line-height serré, `text-shadow` sombre (désactivé en light) |
| H2 section | Bebas Neue, uppercase (`Prochains événements`, CTA, titres panels) |
| H3 panneau/info | Bebas Neue (`.panel-head h3.aff`, `.info-block h3.aff`) |
| Corps | system-ui, `line-height: 1.5` |
| Labels/kickers | petits, uppercase/espacés (`kicker-badge`, labels KPI, table th) |
| Chiffres KPI | Bebas Neue (`.val.aff`), grands |

### 1.3 Grille / layout / mise en page

- Conteneur principal : `.wrap{max-width:1200px;margin:0 auto;padding:0 64px;}` (mobile `padding-left/right:20px`).
- Hero : 2 colonnes (copy + visuel glass badge/orbite/canvas wave), fond scène avec gradient + blobs animés + vignette.
- Sections : `.section` verticales espacées (programme, feature, CTA band, info-grid, footer).
- Carousel événements : `.events-grid` flex horizontal scroll-snap (`overflow-x:auto`, `scrollbar-width:none`, drag cursor), cartes `flex:0 0 clamp(230px,31%,320px)`.
- Feature : bloc 2 colonnes (`.features/.two-col`) avec disque statistique verre + liste arguments.
- CTA band : bande pleine largeur marginée (`margin:0 56px 56px`), fond `--bg-soft`, bord top accent, glow radial.
- Info grid : flex wrap (`.info-grid`) 2 blocs (photo placeholder + texte 3 sous-blocs lieu/troupe/social).
- Interne (app) : shell avec `app-rail` fixe gauche (40px, expand 240px au hover/open) + `app-main`; top-bar (tabs + recherche); KPI row; two-col (panel table + resizer + panel timeline).
- Responsive : breakpoints observés `@media (prefers-reduced-motion: reduce)`, `@media (prefers-reduced-transparency: reduce)`, règles mobile (padding 20px, grids 1fr). 
- Direction visuelle forte : **coins coupés** (clip-path polygon), jamais de coins arrondis. `--cut:16px` (grandes surfaces) / `--cut-xs:8px` (petites puces/boutons). Classes génériques `.coin/.coin-s/.coin-xs/.coin-br` + sélecteurs appliqués globalement.

### 1.4 Composants (inventaire)

| Composant | Description maquette | Classes/indices |
|---|---|---|
| Nav vitrine | Marque « M » (carré coupé accent-solid) + « MIDAS. » + liens + CTA « Réserver » | `.p-nav`, `.p-brand-mark.coin-xs`, `.p-nav-links`, `.btn-primary` |
| Hero | Kicker badge, H1 Bebas Neue multi-ligne, lede, 2 CTA (primaire/ghost), visuel glass badge + orbite + glow + canvas wave | `.hero`, `.kicker-badge`, `.glass-badge`, `#hero-wave` |
| Boutons | Primaire accent-solid, ghost bordure coupée, magnétique (JS), tailles sm | `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-sm`, `.magnetic`, `.coin/.coin-s/.coin-xs` |
| Carte événement (vitrine) | Carte coupée bas-droite, barre couleur top, date pill, titre, meta lieu/heure, hover lift | `.evt-card.coin-br`, `.evt-bar`, `.evt-date`, `.evt-title`, `.evt-meta` |
| Carousel | Scroll horizontal snap + flèches prev/next + piste/thumb de progression | `.events-grid`, `.prog-arrow`, `.prog-track/.prog-thumb` |
| Disque statistique | Disque verre dépoli (backdrop-filter + SVG liquid-glass) avec grand chiffre + libellé | `.feat-disc`, `.feat-stat-num.aff`, `.feat-stat-lbl` |
| Liste features | Icône dans puce coupée + titre + description | `.feat-list`, `.feat-idx` |
| CTA band | Bande fond soft + glow accent + H2 + bouton dark/accent | `.cta-band.coin` |
| Info grid | Photo placeholder + 3 blocs info (icône FA + h3 + texte) + liens sociaux | `.info-grid`, `.info-photo`, `.info-text`, `.info-block` |
| Footer vitrine | Ligne discrète « Fait avec MIDAS ERP. Page de démonstration… » | `.footer` |
| Rail latéral interne | Rail fixe 40px, expand au hover, marque M, nom vertical→horizontal, menu profil, nav icônes | `.app-rail`, `.app-rail-mark`, `.app-rail-menu` |
| Onglets internes | Tabs coupés xs, état actif accent | `.int-tab.coin-xs`, `.app-int-tabs` |
| Barre de recherche | Trigger « Rechercher Ctrl K » (style bouton coupé) + palette Cmd+K (overlay) | `.search-trigger`, cmdk (JS) |
| KPI | Carte coupée, label+icône, valeur Bebas Neue, delta up/down, sparkline barres avec tooltip `data-v` | `.kpi`, `.delta.up/.down`, `.spark` |
| Panneau | Conteneur coupé avec head (h3 + lien action) | `.panel`, `.panel-head` |
| Table données | Filtres (recherche + dropdown custom), table scroll, lignes cliquables, statuts pills, état vide | `.table-filters`, `.cdd`, `table.data`, `.status-pill`, `.empty-state` |
| Statut pill | Puce coupée xs avec point couleur (confirmé/attente/annulé) | `.status-pill.confirme/.attente/.annule` |
| Timeline activité | Heure + point + texte | `.timeline`, `.t-item` |
| Drawer détail | Ouverture sur clic ligne (mentionné `openDrawer(...)`) | JS `openDrawer` (détail non lu exhaustivement) |
| Dock démo | Panneau flottant personnalisation (thème, accent swatches, zoom) | `.demo-dock` (démo, hors produit) |
| Switch vue | Bascule Vitrine / Interne | `.demo-view-switch` (démo) |

### 1.5 Pages / écrans couverts par la maquette

| Écran | Couverture |
|---|---|
| Vitrine publique (landing) | **Oui, riche** : nav, hero, liste événements à venir (carousel), section « Pourquoi MIDAS », CTA réservation, infos lieu/troupe/social, footer |
| Écran interne ERP — Tableau de bord / Événements | **Oui** : KPIs, table prochains événements, activité récente |
| Écran interne ERP — Réservations | **Oui** : KPIs, table réservations |
| Écran interne ERP — Trésorerie | **Oui (partiel visible)** : KPIs + amorce tableau (fichier long ; structure identique) |
| Écran interne ERP — Membres | Onglet présent (`int-tab-mem`) — contenu non inspecté ligne à ligne jusqu'au bout |
| Écran interne ERP — RGPD / Maintenance | Onglets présents (`int-tab-rgpd`, `int-tab-maint`) — contenu non inspecté exhaustivement |
| Login / auth | **Non** |
| Formulaires CRUD métier | **Non** (pas de formulaire de saisie ERP, seulement recherche/filtre) |
| Pages listes ERP réelles (contacts, billetterie détaillée, compta, etc.) | **Non** (maquette = démo conceptuelle) |
| Vitrine « actualités » (liste pages publiques réelle) | **Non** (la maquette montre un hero + carousel événements, pas la page `/vitrine` actuelle) |

### 1.6 Structure de navigation impliquée par la maquette

- **Vitrine (public)** : barre top `MIDAS.` + ancres `Événements / Billetterie / Informations` + CTA `Réserver` + lien retour site. Navigation ancre mono-page.
- **Interne (ERP)** : rail latéral gauche (marque + menu profil + nav icônes) + top bar avec onglets de module (`Événements / Réservations / Trésorerie / Membres / RGPD / Maintenance`) + recherche globale `Ctrl+K`.
- **Bascule de contexte** : switch Vitrine/Interne (dans la démo). Dans un produit réel, cela correspondrait à deux surfaces (site public vs back-office).
- **Pattern d'action** : boutons primaires en tête de panneau (« Nouvel événement », « Exporter »), lignes de table cliquables ouvrant un drawer.

---

## Étape 2 — Audit de conformité UI actuelle vs maquette

### Références actuelles inspectées
- `src/app/globals.css` (14 083 octets) — tokens, reset, layout, nav, tableaux, formulaires, boutons, cartes tableau-bord, vitrine publique, badges, chatter, palette commande, assistant.
- `src/app/layout.tsx` — shell HTML, skip-link, nav conditionnelle session, suivi UX/erreurs, PWA, feedback, consentement.
- `src/components/barre-navigation.tsx` — nav principale role-based (liens plats), menu mobile details/summary, palette commande.
- `src/components/badge-midaserp.tsx`, `pied-page-legal.tsx`, `selecteur-langue.tsx`, `palette-commande.tsx`, `bouton-deconnexion.tsx` (inventaire composants).
- `src/app/page.tsx` (home), `src/app/login/page.tsx` (login), `src/app/vitrine/page.tsx` (vitrine publique actualités), `src/app/vitrine/informations/page.tsx`, `src/app/evenements/page.tsx` (liste).

### Points déjà alignés récemment (à NE PAS re-signaler comme oublis)
- **Accent** : `--couleur-accent` passé de `#ff2e63` à `#d61f50` pour contraste AA (WCAG 1.4.3) — commit V4-b `5cd0fc85` (noté dans `globals.css` L10-L13). La maquette utilise `#ff2e63` (dark) / `#c4134f` (light) ; l'actuel `#d61f50` est dans la même famille rose/rouge et plus proche du token light maquette `#c4134f`, mais le choix a été fait pour l'AA (contrainte d'accessibilité, pas un oubli).
- **Skip link** : lien d'évitement WCAG 2.4.1 ajouté (`.skip-link`, `layout.tsx` L54-L56) — récent.
- **Focus visible** : `:focus-visible` global WCAG 2.4.7 ajouté (`globals.css` L57-L64) — récent.
- **Nav active / mobile / déconnexion** : présents (R4/RST-TO/PG-01 en cours/parallèle per instruction) — non re-audité en profondeur ici, on note seulement qu'ils évoluent.

### Tableau de conformité par dimension

| Dimension | Verdict | Écarts concrets (actuel `fichier:ligne` vs maquette) | Effort rapprochement |
|---|---|---|---|
| **Couleurs** | **ÉCART (structurel)** | `globals.css:4-16` définit une palette light-only utilitaire (`--couleur-fond:#f7f7f8`, `--couleur-structure:#1f2937`, `--couleur-accent:#d61f50`, `--couleur-danger:#b91c1c`, bordure `#d1d5db`) vs maquette bi-thème dark/noir `#000` + light `#fff` avec tokens riches (`--accent-solid` gradient, `--glow-orange/purple`, `--ok/warn/bad`, `--glass-*`). Pas de `color-scheme` dark, pas de tokens glow/glass/gradient. Accent actuel proche famille mais mono-valeur (pas de dégradé, pas de variante dark). | **L** (refonte tokens + thème + propagation) |
| **Typographie** | **ÉCART** | `globals.css:24-33` : `system-ui` uniquement, `h1` 1.5rem simple (`:72-75`). Aucune police display. Maquette : Bebas Neue display auto-hébergée (`polices.css`, `.aff`) pour H1/H2/H3/KPI/marque + system-ui body ; hiérarchie très expressive (uppercase, grands clamps). Aucun `@font-face` ni usage Bebas Neue dans `src/`. | **M** (ajout police + tokens typo + application titres/composants) |
| **Layout** | **ÉCART (structurel)** | `globals.css:67-71` : `main{max-width:960px;margin:0 auto;padding:...}` — colonne unique centrée. `layout.tsx:60-72` : shell linéaire skip-link → nav → contenu → bannière. Maquette : wrap 1200px, hero 2 colonnes, sections pleine largeur (CTA band marginée), carousel horizontal, grille info 2 blocs, shell interne rail + main + topbar. Aucune structure hero/rail/section-band dans l'app actuelle. | **L** (re-layout pages clés + shell interne) |
| **Composants** | **ÉCART (structurel)** | Boutons `globals.css:123-149` : arrondis `--rayon:6px`, bouton primaire plein accent / bouton[type=button] ghost rouge destructif. Maquette : boutons coins coupés, primaire gradient accent-solid, ghost bordure découpée, magnétique, tailles. Nav `globals.css:156-237` / `barre-navigation.tsx` : barre plate gris foncé liens texte. Maquette : nav marque « M » coupée + liens + CTA, rail latéral interne icônes. Tableaux `globals.css:77-100` : table HTML plain. Maquette : panneaux + filtres recherche/dropdown custom + table data + status-pill + lignes cliquables + drawer + empty state. Cartes `globals.css:285-327` : bordure gauche accent 3px, radius 6px. Maquette : cartes/kpi coins coupés, sparklines, deltas, verre. Aucun glassmorphism, aucun clip-path cut-corner, aucun sparkline, aucun rail, aucun onglet interne stylé maquette. Palette commande existe (`palette-commande.tsx`) mais style différent de la maquette. | **L** (système de composants à recréer/adapter) |
| **Navigation** | **ÉCART** | `barre-navigation.tsx:23-148` : liste plate de ~35 liens filtrés par rôle + Scan/Notifications/Déconnexion, menu mobile `<details>`. Pas de hiérarchie visuelle, pas de regroupement, pas d'icônes, pas de rail. Maquette : vitrine = 3 ancres + CTA ; interne = rail latéral + onglets module (6 onglets max par vue) + recherche globale. L'info-archi réelle (beaucoup de modules) est plus complexe que la démo maquette — la maquette ne couvre pas cette densité. | **L** (refonte nav, à concilier avec périmètre fonctionnel réel) |
| **Pages** | **ÉCART** | `src/app/page.tsx:110-145` : home texte + liste de liens « Prochaines étapes » (fonctionnel, non visuel). Maquette : hero immersif + carousel événements + feature disc + CTA band + info grid. `login/page.tsx:52-88` : form centré minimal sans branding visuel maquette. `vitrine/page.tsx:64-89` : h1 « Actualités » + liste liens + selecteur langue + badge/pied légal — structure fonctionnelle, pas le hero/carousel/sections de la maquette. `evenements/page.tsx:83-156` : h1 + liens texte filtres + table plain — pas de KPIs/panneaux/onglets/drawer maquette. Les pages internes réelles n'ont pas l'écran dashboard maquette. | **L** (redesign page par page) |

### Synthèse des écarts majeurs (top)

1. **Identité visuelle globale absente (L, structurel)** — la maquette définit un langage fort (dark/noir, Bebas Neue, coins coupés, glassmorphism, halos, gradient accent). L'UI actuelle est un ERP utilitaire light neutre (system-ui, arrondis 6px, gris/marine). Ce n'est pas un écart ponctuel mais un changement de direction design.
2. **Système de tokens incomplet vs maquette (L)** — pas de thème dark/light, pas de tokens `glass/glow/accent-solid/ok/warn/bad` maquette, pas de cut tokens. L'accent actuel `#d61f50` est AA-compatible (alignement récent, à conserver comme contrainte).
3. **Typographie display manquante (M)** — Bebas Neue absent du code (`src/` ne référence pas Bebas Neue ; la police n'existe que dans `docs/maquettes/...`). Hiérarchie titres/chiffres à refondre.
4. **Composants de surface non implémentés (L)** — coins coupés (clip-path), kpi+sparkline, panneaux two-col, status-pill maquette, rail latéral, onglets internes, drawer, carousel, CTA band, hero glass. L'existant (table plain, nav plate, cartes border-left) ne les reproduit pas.
5. **Vitrine publique sans landing créative (L)** — `/vitrine` actuelle = liste d'actualités fonctionnelle (`vitrine/page.tsx:64-89`) vs maquette = landing marketing (hero, programme, preuve sociale 30+, CTA, infos lieu). Écart de contenu/structure, pas seulement de style.
6. **Navigation interne inadaptée au langage maquette (L)** — 35+ liens plats (`barre-navigation.tsx`) vs rail+onglets compacts de la maquette. La maquette ne démontre pas une navigation à 35 modules : contrainte de transposition réelle.
7. **A11y déjà traitée partiellement (aligné récent, à préserver)** — skip-link, focus-visible, contrastes accent AA. La maquette dark `#ff2e63` sur fond noir doit être revalidée contraste si reprise (le choix actuel `#d61f50`/light a été fait pour AA).

### Ce que la maquette NE permet PAS de trancher (ambiguïtés / limites)

- La maquette est une **démo vitrine créative mono-fichier** (données simulées, mentionnée comme telle dans le footer/meta). Elle ne spécifie pas : les écrans CRUD, les formulaires, les états d'erreur/validation, les 35+ modules ERP, les règles responsive détaillées par page métier, ni le comportement mobile de la nav interne.
- Le mojibake du fichier rend certains libellés incertains à la lettre près (mais la structure est lisible).
- L'intention « l'interface utilisateur doit se baser sur la maquette » (directive opérateur) donne la direction, mais le niveau d'application (vitrine seule ? vitrine + ERP interne ? tous les écrans ?) n'est pas précisé. Je ne l'invente pas.

---

## Étape 3 — « Éventuels RSI » / plan de mise en conformité

### Constat
Les écarts sont **structurels et transverses** (tokens + typo + layout + composants + pages + nav). Ce n'est pas un lot de micro-correctifs : c'est un changement de design system + refonte progressive des surfaces.

### Verdict « RSI formelle justifiée » : **OUI (conditionnelle)**
- **OUI** pour cadrer la transposition (quelles surfaces, quel niveau de fidélité, comment concilier 35 modules ERP avec le langage maquette, dark mode oui/non, contrainte AA à préserver). La décision est d'architecture/UI de direction (humaine / COORD1) — pas un refactor mécanique.
- **NON** pour « tout recoder d'un coup » sans arbitrage : risque de régression accessibilité (focus/skip/contraste déjà corrigés), de casse fonctionnelle ERP, et de conflit avec les vagues parallèles (V4a nav/RST-TO/PG-01 en cours).
- Prérequis avant exécution : arbitrage COORD1/opérateur sur le périmètre (vitrine publique d'abord ? shell interne ? tous modules ?) et sur le conflit accent AA (`#d61f50` actuel AA) vs accent maquette (`#ff2e63/#c4134f`).

### Plan de mise en conformité proposé (vagues, 1 fichier/agent)

> Estimation manuelle calibrée (pas d'invocation `eta-calcul.ts` pour cette tâche doc-only ; matrice de référence : S=0.5-1h, M=1-3h, L=3-8h par fichier/surface, validation QA incluse). Total indicatif : **~28-45 h** selon périmètre retenu.

| Vague | Priorité | Cible (1 fichier/agent par unité) | Action | Effort | Dépendance / risque |
|---:|---|---|---|---:|---|
| V-MAQ-0 | P0 (décision) | (doc arbitrage, hors code) | Figer périmètre : surfaces couvertes, dark mode, règle accent (conserver AA #d61f50 ou définir paire dark/light AA), stratégie police (Bebas Neue auto-hébergée comme maquette). | S | **Validation humaine requise** (architecture/design). |
| V-MAQ-1 | P1 | `src/app/globals.css` (+ éventuel `src/app/fonts/` / `public/fonts/`) | Introduire tokens maquette (dark/light, accent-solid, ok/warn/bad, glass, cut) en conservant compat noms existants ; ajouter `@font-face` Bebas Neue auto-hébergée (reprendre `docs/maquettes/vitrine-creative/assets/polices/`). | M | Risque régression contraste AA → revalider. |
| V-MAQ-2 | P1 | `src/app/layout.tsx` | Activer `color-scheme`/thème (data-theme), charger police, conserver skip-link/focus-visible/bannière. | S | Coordonner avec shell existant. |
| V-MAQ-3 | P1 | `src/app/vitrine/page.tsx` (+ composants vitrine dédiés) | Recomposer la vitrine publique sur le langage maquette (hero, sections, cartes événement, CTA, info) en gardant données réelles/pages publiques. | L | Contenu réel ≠ démo ; SEO/données dynamiques. |
| V-MAQ-4 | P1 | `src/app/login/page.tsx` | Appliquer identité maquette (branding, surface, typo, bouton) sans casser auth. | S | Ne pas toucher logique auth. |
| V-MAQ-5 | P2 | `src/components/barre-navigation.tsx` | Transposer nav vers langage maquette (marque, CTA, traitement visuel) tout en conservant le filtrage rôle et la densité fonctionnelle (contrainte 35 modules). | M/L | Conflit avec V4a nav en cours ; attendre stabilisation. |
| V-MAQ-6 | P2 | composants UI partagés (1 fichier chacun : nouveau `ui/button`, `ui/panel`, `ui/kpi-card`, `ui/status-pill`, `ui/data-table`) | Créer primitives réutilisables coins coupés/statuts/panneaux/KPI. | L (découpé) | 1 fichier = 1 agent (R4). |
| V-MAQ-7 | P2 | `src/app/page.tsx` (home/dashboard) | Recomposer accueil en dashboard maquette (KPIs, panneaux, activité) avec données réelles/rôle. | M | Dépend V-MAQ-6. |
| V-MAQ-8 | P3 | pages listes internes (ex. `src/app/evenements/page.tsx` puis autres, 1 par agent) | Migrer progressivement tables vers panneau+filtres+status-pill+drawer. | L (lot) | Volume élevé ; faire par vagues module. |
| V-MAQ-9 | P3 | composants rail/onglets internes | Rail latéral + onglets module (si retenu au V-MAQ-0). | M | À concilier avec nav actuelle et mobile. |
| V-MAQ-10 | P3 (QA) | QA visuelle + a11y | Revalider AA contraste (accent dark/light), focus-visible, skip-link, reduced-motion/transparency, responsive. | M | Gate avant merge final. |

**Ordre recommandé** : V-MAQ-0 (arbitrage) → V-MAQ-1/2 (fondations tokens) → V-MAQ-4 (login, petit gain visible) → V-MAQ-3 (vitrine publique, plus forte valeur) → V-MAQ-6 → V-MAQ-5/7 → V-MAQ-8/9 par vagues → V-MAQ-10.

---

## Git / exécution

- `git fetch origin` exécuté (réussi). `git status` au démarrage : working tree très sale (nombreux fichiers modifiés/supprimés non liés, dont `docs/maquettes/vitrine-creative/index.html` en modified dans le worktree — **non touché par moi**). HEAD local observé : `5cd0fc85` (récent, cohérent post V4-b). La consigne demandait « HEAD courant ≥ 13eeb790 » ; `13eeb790` est sur `origin/main` (atteint par fetch) ; HEAD local est en avance (`5cd0fc85`).
- Aucun `git switch` effectué (R8).

## ETA (E7)
- `ETA_decl = [40, 60]` minutes (fourchette déclarée).
- `ETA_reel` ≈ 35 minutes (lecture maquette + lectures code + rédaction).
- `écart` = -5 à -25 min (dans la fourchette / plutôt sous borne haute) — pas de dépassement.

## Anomalies / limites honnêtes
- Maquette trouvée sous le nom pluriel `docs/maquettes/...` (pas `maquette/` singulier) — correspondance de motif confirmée.
- Encodage mojibake dans le HTML maquette (lecture structurelle faite quand même ; libellés cités tels que vus quand pertinent).
- Le fichier maquette apparaît `modified` dans le worktree actuel (constaté au `git status`) — je ne l'ai pas modifié et je ne le committerai pas.
- Je n'ai pas lu les ~600 dernières lignes du HTML (onglets Trésorerie/Membres/RGPD/Maintenance en détail + JS complet) faute de besoin pour la fiche de design system ; la structure/les tokens/composants principaux sont établis par les sections lues.
- Aucune source externe citée → pas de fichier `docs/rsi-recherches/25-ma1-audit-maquette.md` (conforme consigne).
- Pas de délégation.
- Cette mission est un **audit** ; aucune correction de code n'a été appliquée (lecture seule).
