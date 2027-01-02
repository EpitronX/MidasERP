# PG-01 — Point graphique MidasERP (inventaire & cohérence visuelle)

- **Date** : 2027-01-02
- **Mission** : PG-01 « point graphique » (directive opérateur : aucune revue visuelle/branding auditée par COORD1 auparavant)
- **Auteur** : sous-agent `opencode/iceman-free` (modèle imposé ; audit read-only)
- **Périmètre écriture** : ce fichier + `docs/rsi-recherches/24-pg1-point-graphique.md` uniquement. **Aucune autre modification.** `docs/rsi-history` non touché (COORD1 consolide).
- **Contrainte** : artefacts COORDN-G (racine) traités en **lecture seule stricte** (aucun commit, aucune modif).

## Score « santé graphique » : 52 / 100

| Sous-score | Note | Max | Justification synthétique |
|---|---:|---:|---|
| Inventaire des actifs | 10 | 20 | Actifs présents mais éparpillés/racine, non versionnés, doublons de variantes, pas de source de vérité unique. |
| Cohérence tokens / design system | 13 | 25 | Noyau `:root` correct (palette 60/30/10) mais incomplet (pas de tokens typo/espacement/ombre/états), valeurs magiques, 1 variable référencée manquante. |
| Branding bout-en-bout | 13 | 25 | Nom « MIDAS ERP » cohérent, badge vitrine/widget, set d'icônes PWA OK ; mais logo non câblé dans l'app/emails/PDF, pas d'OG/Twitter image, brand asset non gouverné. |
| Surfaces publiques (perception) | 12 | 20 | Sobre/fonctionnel, états vides présents, pied légal ; mais aucune image/hero, login sans marque, cartes événements textuelles, pas d'OG. |
| Coordination COORDN-G | 4 | 10 | Direction utile (DA registry, templates) mais hygiène produit cassée (untracked, deps désynchronisées, mojibake, root clutter, hors CI/QA). |
| **TOTAL** | **52** | **100** | |

---

## Volet A — Inventaire des actifs graphiques

### A1. Racine (artefacts COORDN-G, tous UNTRACKED sauf mention)

| Actif | Type | Taille | Détails (vérifiés) |
|---|---|---:|---|
| `logo-midas-vert.png` | PNG | 8 131 o | 223×223 px, RGBA. Logo géométrique vert (M). **Non référencé** dans `src/`. |
| `fonts/Hibernate.ttf` | TTF | 29 828 o | Police display (utilisée par scripts overlay PDF). |
| `fonts/Oswald.ttf` | TTF | 86 068 o | Police display (utilisée par scripts overlay PDF). |
| `templates/da-midas.tex` | LaTeX | 1 504 o | Template DA MIDAS (MG=#4F8F53, MD=#1F2A22, ML=#EEF4EE, GR=#5F665F, Carlito, bandeau 52mm). |
| `templates/da-pesto.tex` | LaTeX | 890 o | Template DA PESTO (orange #F89828, rouge #F16868). |
| `templates/da-cabaret.tex` | LaTeX | (présent) | Template DA CABARET (violet+vert, per registry). |
| `PestoComedyClub3_direct.pdf` | PDF | 3 186 173 o | Variante « direct » affiche Pesto Comedy Club #3. |
| `PestoComedyClub3_direct_page1.png` | PNG | 1 650 747 o | Preview 3125×3124. |
| `PestoComedyClub3_final.pdf` | PDF | 3 228 353 o | Variante « final ». |
| `PestoComedyClub3_final_page1.png` | PNG | 1 670 736 o | Preview 3125×3124. |
| `PestoComedyClub3_overlay.pdf` | PDF | 3 166 880 o | Variante « overlay ». |
| `PestoComedyClub3_overlay_page1.png` | PNG | 1 729 766 o | Preview 3125×3124. |
| `CommuniquePresse_2027-01-02.tex/.pdf/.aux/.log/.out` | LaTeX/PDF | 6.4Ko/15Ko/… | Communiqué de presse (compilation). |
| `CommuniquéPresse_2027-01-02.tex/.pdf/_page1.png/_page2.png` | LaTeX/PDF/PNG | 6.4Ko/16.6Ko/531Ko/105Ko | Variante nom accentué (doublon de nommage avec la version non accentuée). |
| `photos/` | — | **ABSENT** | Répertoire cité dans la mission : non présent à la racine (ni ailleurs hors `node_modules/.next`). |
| `output/` | — | **ABSENT (racine)** | Seuls `node_modules/*/dist/build/output` existent (artefacts build Next). Aucun `output/` métier. |

**Constat A1** : racine polluée par des livrables graphiques volumineux (~15 Mo de binaires) non suivis, avec doublons de variantes (3 Pesto, 2 Communiqués) et nommage incohérent (accentué vs non). Pas de convention de rangement (`assets/`, `docs/visuels/`, etc.).

### A2. Scripts PDF / image (COORDN-G, UNTRACKED)

| Script | Dépendances importées | Rôle réel | État |
|---|---|---|---|
| `scripts/generate-pdf.mjs` | `pdfkit`, `node:fs/path` | Génère `RepartitionRecettes_v1-9c.pdf` (A4, DA MIDAS codée en dur : palette MG/MD/ML/GR, bandeau, sections). Contenu métier « Répartition des recettes » hardcodé. | **Mojibake/encodage corrompu** dans les chaînes (ex. `RAcpartition`, `�,�`) + caractères de puce cassés → PDF généré potentiellement invalide visuellement. Dépend de `pdfkit`. |
| `scripts/pdf-to-png.mjs` | `pdf-to-png-converter` | Convertit un PDF en PNG (dpi param). | Dépend de `pdf-to-png-converter` (non listée en dep propre actuellement fiable, cf. Volet E). |
| `scripts/read-pdf.mjs` | `pdf-parse` | Extrait texte + métadonnées d'un PDF. | Dépend de `pdf-parse`. |
| `scripts/edit-pdf-direct.mjs` | `ts-pdf-edit` (deep import `../node_modules/ts-pdf-edit/dist/...`), `fs` | Remplacements texte dans content streams PDF (monkey-patch ContentInterpreter). | **Fragile** (imports profonds dans `dist/`, couplage version interne) ; dépendance `ts-pdf-edit` absente de `package.json`. |
| `scripts/edit-pdf-final.mjs` | `layout-safe-pdf` | Édition « finale » PestoComedyClub3 par remplacements (chemins Windows hardcodés). | Dépend de `layout-safe-pdf` absent de `package.json` ; chemins absolus `C:\projets\MidasERP\...`. |
| `scripts/edit-pdf-overlay-original.mjs` | `pdf-lib` | Overlay rectangles blancs + texte à positions fixes (polices `fonts/`). | Dépend de `pdf-lib` absent de `package.json` ; chemins absolus ; texte mojibaké. |
| `scripts/convert-logo-midas.mjs` | `node:fs` (fallback `svg2img` optionnel) | Convertit le SVG source MIDAS (`docs/LOGO/Association MIDAS 1.svg`) en PNG 512×512. | Source SVG référencée **absente du repo** (échec ENOENT attendu) ; docstring mentionne `npm install svg2img` hors package.json. |

### A3. Favicon / app icons / manifest (produit, TRACKÉ)

| Actif | Taille | Détails |
|---|---:|---|
| `public/favicon-32.png` | 1 974 o | 32×32 PNG. |
| `public/icons/icon-dark-192.png` | 11 795 o | 192×192. |
| `public/icons/icon-dark-512.png` | 11 430 o | 512×512. |
| `public/icons/icon-light-192.png` | 12 224 o | 192×192. |
| `public/icons/icon-light-512.png` | 11 801 o | 512×512. |
| `public/icons/icon-maskable-192.png` | 8 184 o | 192×192 maskable. |
| `public/icons/icon-maskable-512.png` | 8 426 o | 512×512 maskable. |
| `public/icons/apple-touch-icon-dark.png` | 11 098 o | 180×180. |
| `public/icons/apple-touch-icon-light.png` | 11 484 o | 180×180. |
| `public/manifest.webmanifest` | 735 o | name/short_name « MIDAS ERP », theme/background `#1F2937`, display standalone, icônes dark + maskable (pas de variantes light déclarées). |
| `src/app/layout.tsx` metadata.icons | — | favicon-32 + apple-touch light/dark (media prefers-color-scheme) déclarés. **Pas d'`icon.png`/`apple-icon.png` App Router** dans `src/app/`. |

**Constat A3** : set d'icônes PWA complet et cohérent (dark/light/maskable/apple-touch). Bon point. Mais : (1) le manifest ne référence que les variantes dark+maskable (les light existent sur disque mais non déclarées) ; (2) aucune relation avec `logo-midas-vert.png` (asset différent, non dérivé).

### A4. Images vitrine / public

- `public/uploads/` : présent (dossier, contenu runtime). Aucune image statique de marque.
- Vitrine (`src/app/vitrine/[id]/page.tsx`) : rend des photos via `<img src={url}>` pour `photoUrls` (URLs externes fournies par client, validées http/https à l'enregistrement) — pas d'image locale/placeholder de marque. Alt = titre (basique).
- Événements vitrine : **aucune image**, cartes textuelles (date/nom/lieu). Pas de visuel placeholder.
- `next.config.ts` : `images.remotePatterns` vide (`[]`) — cohérent (pas de `next/image` distant), mais confirme qu'aucune image distante n'est optimisée.

---

## Volet B — Charte visuelle de l'app

### B1. Tokens (`src/app/globals.css`)

Variables déclarées (`:root`) :
- Couleurs : `--couleur-fond` #f7f7f8, `--couleur-structure` #1f2937, `--couleur-structure-claire` #374151, `--couleur-accent` #d61f50 (assombri pour AA, commentaire documenté), `--couleur-accent-texte` #ffffff, `--couleur-danger` #b91c1c, `--couleur-texte` #111827, `--couleur-texte-discret` #6b7280, `--couleur-bordure` #d1d5db.
- Rayon : `--rayon` 6px (unique).
- Espacement : `--espace` 1rem (unique).
- **Absents** : tokens typographiques (famille/taille/poids/line-height en variables), échelle d'espacement, échelle de rayons, ombres, couleurs de succès/warning/info, z-index, transitions. **Aucun dark mode** (`prefers-color-scheme` absent, pas de thème alternatif).

**Anomalie constatée (bug visuel)** : `.badge-diffusion--vert` utilise `background: var(--couleur-succes);` (globals.css L360) mais `--couleur-succes` **n'est défini nulle part** dans `:root` (seules 9 couleurs définies). Le vert « Complète » du badge diffusion se rend donc avec un fond invalide (fallback transparent) → badge potentiellement illisible. (Le rouge/bleu/gris du même composant sont définis.)

### B2. Cohérence d'usage

- **Positif** : palette 60/30/10 explicitement documentée en commentaire ; accent contrasté AA documenté (calcul WCAG en commentaire) ; focus-visible global (WCAG 2.4.7) ; skip-link (2.4.1) ; réutilisation des variables sur la majorité des composants (nav, boutons, cartes, chatter, palette, assistant).
- **Valeurs magiques / hardcodées** (échantillon) : `#ffffff` (x6), `#e5e7eb` (x2), `rgba(17,24,39,0.4/0.5/0.25)`, `3px` (border-left, outline), `999px` (pilules), `15vh`, `50vh`, `560px`, `90vw`, `10px 40px` shadow, tailles de police en rem directes sans échelle, `line-height: 1.5` inline body. Monolithique : 1 fichier ~566 lignes mélangeant base + composants + écrans.
- **Inline styles** : `src/components/selecteur-langue.tsx` utilise `style={{ padding: "0.25rem 0.375rem", display: "inline-block" }}` (x2) au lieu d'une classe.
- **Typo** : pile système (`system-ui, -apple-system, Segoe UI, Roboto, sans-serif`) — sobre et performant, mais aucune typographie de marque. Les polices COORDN-G (Hibernate/Oswald) ne sont référencées nulle part dans l'app.
- **Composants** : conventions BEM-ish cohérentes (`tableau-bord__*`, `chatter__*`, `bouton-feedback__*`, `assistant-midas__*`). Pas de bibliothèque de composants / pas de variantes bouton formalisées au-delà de `button`/`button[type=button]`.

### B3. Pages de référence visuelles

- **Home (`/`)** : texte + liste de CTAs, pas de hero, pas de logo, pas d'illustration. Hiérarchie typographique minimale (h1/h2/h3).
- **Login (`/login`)** : formulaire centré minimal (2 champs + bouton), pas de logo/marque, pas de fond distinct, pas de lien « mot de passe oublié » visible (fonctionnel, pas graphique ici) — sobre mais générique.
- **Vitrine (`/vitrine`)** : liste d'actualités textuelle + liens événements/informations + badge + pied légal. Aucune image. Correct mais peu engageant.

---

## Volet C — Branding bout-en-bout

| Point de contact | Logo | Nom « MIDAS ERP » | Couleurs de marque | OG/Twitter image | Constat |
|---|:---:|:---:|:---:|:---:|---|
| Layout/app (`src/app/layout.tsx`) | Non (aucun logo rendu) | Oui (title, appleWebApp.title) | themeColor #1F2937 (structure) | **Non** (aucune propriété openGraph/twitter) | [P2] |
| Barre de nav | Non (texte « MIDAS ERP » lien home) | Oui | fond structure #1f2937 | n/a | Sobre, pas de marque graphique |
| Login | Non | Non (juste « Connexion ») | hérite global | n/a | [P2] page d'entrée sans identité |
| Vitrine / événements / infos / détail | Non | Via `BadgeMidasErp` uniquement | héritage global | **Non** | [P1] |
| Widget (iframe) | Non | Via `BadgeMidasErp` | héritage global (variables CSS) | n/a | OK minimal |
| Emails (Brevo/notifications `src/lib/notification*`) | **Aucune référence logo** (grep `logo` dans src/lib → aucun logo email ; seulement enrichissement domaine favicon/logo Clearbit) | À vérifier par contenu template (non audité ligne à ligne) | n/a | n/a | [P1] pas de logo dans les emails transactionnels |
| PDF générés | `generate-pdf.mjs` dessine un **carré vert + texte « MIDAS »** (placeholder), pas le logo PNG/SVG | « Association MIDAS » en pied | palette DA codée en dur | n/a | [P2] logo réel non utilisé |
| Manifest PWA | icônes dédiées (cohérentes) | Oui | #1F2937 | n/a | OK |
| Mentions légales | Non | Oui (« plateforme MIDAS ERP ») | n/a | n/a | OK textuel |
| Meta partage vitrine | — | — | — | **Absent** | [P1] aucun `openGraph`/`twitter` dans layout ni pages vitrine |

**Nommage** : « MIDAS ERP » cohérent dans le code (layout, nav, manifest, badge, home, mentions légales). Le badge pointe vers `https://midaserp.com` (domaine à confirmer côté infra, hors périmètre). Le sous-titre home « Plateforme de gestion pour MIDAS (spectacle vivant, Strasbourg) » est spécifique instance (ok).

**Couleurs de marque** : déclarées uniquement dans `globals.css` (tokens) + `manifest.webmanifest` (theme/background #1F2937) + `layout.tsx` viewport themeColor #1F2937. Pas de fichier de brand guidelines dans le produit (le `da-registry.md` COORDN-G est un début, mais non relié au produit web).

---

## Volet D — Qualité perçue des surfaces publiques

- **/vitrine** : sobre, lisible, fonctionne sans JS riche. Mais aspect « liste brute » (ul/li), aucun visuel, aucune hiérarchie d'engagement (pas de carte événement avec image/date mise en avant), pas d'aperçu contenu. État vide géré (« Aucune actualité pour l'instant. ») — OK.
- **/vitrine/evenements** : text-only, bon formatage date/lieu ; aucun visuel. État vide OK.
- **/vitrine/evenements/[id]** : fiche minimale (nom/date/lieu/CTA achat). Pas d'image, pas de description riche, pas de map. CTA achat affiche proprement l'indisponibilité Stripe (`role="status"`, bouton désactivé) — bon.
- **/widget** : compact, réutilise les variables CSS (bonne idée), liens ouvrent en nouvel onglet (`rel="noopener"`). Rendu très brut (listes). Pas de logo.
- **/login** : formulaire accessible (labels, autocomplete, aria-label, role=alert) — bon socle A11Y. Visuellement générique, aucune identité (pas de logo, pas de nom produit affiché hors `<h1>Connexion</h1>` qui ne dit pas MIDAS). Première impression « outil interne nu ».
- **États vides/chargement** : `loading.tsx` présents pour 12 pages back-office (billets, comptabilité, configuration-initiale, cotisations, diffusion-plateformes, dons, evenements, lieux, pages-publiques, parametres-ia, questionnaires, utilisateurs) — **lot V4 partiellement en place** (back-office), mais **aucun `loading.tsx` pour les surfaces publiques** (`vitrine`, `widget`, `login`) ni pour beaucoup d'autres modules. À ne pas modifier (V4 en cours) ; constater seulement.
- **A11Y visuel (déjà connu)** : accent #d61f50 corrigé vers #d61f50→#d61f50? (non : corrigé en #d61f50 commenté → valeur effective #d61f50 dans :root ?). Vérification : `--couleur-accent: #d61f50;` (L10) avec commentaire indiquant que #ff2e63 était trop clair et #d61f50 donne ~4.7:1 sur fond — **cohérent et documenté** (P2 résiduel : vérifier le ratio réel sur fond #f7f7f8 reste AA borderline 4.70:1, juste au seuil).

---

## Volet E — Travaux COORDN-G (lecture seule, résumé factuel)

**Ce que le chantier produit (état observé, non exécuté) :**
1. **Pipeline PDF « Répartition des recettes » (Pesto/MIDAS Comedy Night)** : `scripts/generate-pdf.mjs` (pdfkit) génère un PDF A4 DA MIDAS avec contenu métier hardcodé (règles de répartition, exemples) ; scripts satellites `read-pdf.mjs` (pdf-parse, extraction texte), `pdf-to-png.mjs` (rendu PNG) pour contrôle/QA visuel.
2. **Chaîne d'édition PDF affiche Pesto Comedy Club #3** : 3 scripts d'édition (direct `ts-pdf-edit` monkey-patch, overlay `pdf-lib` + polices locales, final `layout-safe-pdf`) produisant 3 variantes PDF+PNG (direct/overlay/final) — approche itérative/expérimentale.
3. **Template communiqué de presse** : `CommuniquePresse_2027-01-02.tex` (+ variante accentuée) compilé en PDF/PNG (2 pages).
4. **Design assets** : `logo-midas-vert.png` (223×223, vert #4F8F53-like), `fonts/Hibernate.ttf` + `Oswald.ttf`, `scripts/convert-logo-midas.mjs` (conversion SVG→PNG, source SVG absente du repo).
5. **Système de DA (Design Authority) multi-marques** : `docs/rsi-recherches/da-registry.md` + 3 templates LaTeX (`templates/da-midas/pesto/cabaret.tex`) formalisant palettes/marges/bandeau par marque.
6. **Gouvernance coordination (docs recherche, untracked)** : 6 docs (`agent-communication-standard`, `communication-directe`, `coord-optimization-rsi`, `coordn-g-rsi-001`, `coordn-rsi-self`, `da-registry`) proposant standard messages inter-agents, RSI auto-COORDN, optimisations (evidence-conditioned, trajectoire).

**État apparent** : chantier exploratoire/local, **non intégré au produit**. Artefacts nombreux à la racine, non rangés, non trackés git (sauf modifs de travail hors périmètre), encodage mojibaké dans plusieurs scripts/docs générés, dépendances non déclarées ou désynchronisées, chemins Windows hardcodés, aucune couverture test/lint/CI.

---

## Constats classés (P0-graphique / P1 / P2 / P3)

| ID | Sév. | Constat | Preuve |
|---|---|---|---|
| PG-01-C01 | **P1** | `--couleur-succes` utilisée (`.badge-diffusion--vert`) mais **non définie** dans `:root` → badge « Complète » potentiellement sans fond. | `globals.css` L360 vs L3-L18 (pas de `--couleur-succes`). |
| PG-01-C02 | **P1** | **Aucune meta OpenGraph/Twitter image** (ni layout ni vitrine) → partages sociaux sans aperçu de marque. | `src/app/layout.tsx` metadata sans `openGraph`/`twitter`. |
| PG-01-C03 | **P1** | **Logo non propagé** aux points de contact : absent login/nav/vitrine/widget/emails/PDF (PDF = placeholder carré vert). Le logo `logo-midas-vert.png` existe mais n'est référencé nulle part dans `src/`. | grep `logo` src/ (0 usage du logo vert) ; scripts PDF dessinent un rectangle. |
| PG-01-C04 | **P1** | **Désync dépendances COORDN-G / build** : commit `feee6f30` a retiré `pdfkit`, `pdf-parse`, `pdf-to-png-converter` de `package.json` (pour débloquer `npm ci`) MAIS le working tree actuel a `package.json` + `package-lock.json` modifiés et ces 3 deps de nouveau présentes dans `package.json` (L57-59). Les scripts COORDN-G en dépendent ; d'autres scripts importent aussi `ts-pdf-edit`, `layout-safe-pdf`, `pdf-lib`, `svg2img` absents de `package.json`. | `git show feee6f30` ; `git status` (M package.json/lock) ; `package.json` L57-59. |
| PG-01-C05 | **P2** | **Pas de système de tokens complet** : pas de tokens typo/échelle d'espacement/ombres/z-index/états ; nombreuses valeurs magiques hardcodées ; 1 seul fichier CSS monolithique. | `globals.css` (566 lignes, valeurs #fff/rgba/px dispersées). |
| PG-01-C06 | **P2** | **Aucun dark mode / thème alternatif** alors que des icônes dark+light existent déjà (incohérence d'intention). | `:root` unique, pas de `prefers-color-scheme`; icônes light présentes. |
| PG-01-C07 | **P2** | **Surfaces publiques sans identité visuelle forte** : login sans logo/nom marque, vitrine/événements text-only sans image/hero/placeholder, widget brut. Première impression « outil nu ». | pages `login`, `vitrine/*`, `widget`. |
| PG-01-C08 | **P2** | **Mojibake/encodage corrompu** dans les scripts COORDN-G et certains docs/tex générés (`RAcpartition`, `�,�`, `dY",`) → livrables PDF/texte non fiables. | `generate-pdf.mjs`, `edit-pdf-*.mjs`, `RepartitionRecettes.tex`/`.aux` (noms/texte). |
| PG-01-C09 | **P2** | **Actifs graphiques COORDN-G non rangés, non trackés, volumineux** (~15 Mo binaires à la racine : 3 PDF + 3 PNG Pesto, 2 communiqués, logo, fonts) + doublons de nommage (accentué/non). Aucun `photos/` ni `output/` métier. | racine repo (git status `??`). |
| PG-01-C10 | **P2** | **Manifest incomplet** : ne déclare que icônes dark+maskable alors que light 192/512 existent aussi dans `public/icons/`. | `public/manifest.webmanifest` vs fichiers présents. |
| PG-01-C11 | **P2** | **Inline styles** résiduels (`selecteur-langue.tsx`) au lieu de classes/tokens. | `selecteur-langue.tsx` L24/L37. |
| PG-01-C12 | **P3** | **Couverture loading/empty states hétérogène** : 12 `loading.tsx` back-office, 0 pour surfaces publiques ; (V4 en cours — constater seulement). | glob `loading.tsx`. |
| PG-01-C13 | **P3** | **`convert-logo-midas.mjs` référence une source SVG absente** (`docs/LOGO/Association MIDAS 1.svg`) et une dep optionnelle `svg2img` non déclarée. | script L14/L24-26. |
| PG-01-C14 | **P3** | **Contraste accent borderline** : #d61f50 sur #f7f7f8 = ~4.70:1 (AA normal juste au seuil, documenté) — à revalider avec mesure outillée. | `globals.css` L7-L10. |
| PG-01-C15 | **P0-graphique** | **Aucun constat P0-graphique** (rien de cassant bloquant le rendu produit). Les risques sont P1 (désync deps / incohérences de marque / variable CSS manquante). | — |

---

## Point de coordination COORD1 ← COORDN-G

> Section demandée explicitement. **Aucune action corrective effectuée** (read-only).

1. **Désync deps PDF (risque CI/build)** : `feee6f30` (HEAD~4) a retiré `pdfkit/pdf-parse/pdf-to-png-converter` du `package.json` car ajoutés sans lock (commit contaminé 3478eb36) et pour débloquer `npm ci`. **Mais** le working tree local a réintroduit ces 3 deps dans `package.json` ET modifié `package-lock.json` (M). Décision requise COORD1 : soit (a) ré-retirer ces deps et garder les scripts hors build (scripts outillés à part / deps dev optionnelles), soit (b) les ré-ajouter proprement avec lock régénéré (`npm install` contrôlé) — mais alors assumer la surface de deps. Tant que c'est indécis, `npm ci` peut diverger du lock committé.
2. **Dépendances fantômes des scripts COORDN-G** : `edit-pdf-direct.mjs` importe `ts-pdf-edit` (deep import dist), `edit-pdf-final.mjs` importe `layout-safe-pdf`, `edit-pdf-overlay-original.mjs` importe `pdf-lib`, `convert-logo-midas.mjs` importe optionnellement `svg2img`. **Aucune** de ces deps n'est dans `package.json`. Les scripts sont donc inexécutables sur un environnement propre.
3. **Artefacts untracked & hors QA** : tous les fichiers COORDN-G listés (scripts, fonts, templates, PDFs/PNGs/tex, 6 docs recherche, logo) sont **non trackés** → non couverts par CI, lint, tests, ni par la politique « 1 fichier = 1 agent / QA sur HEAD committé ». Ils polluent `git status` (bruit) et la racine.
4. **Risque d'écrasement / mélange** : le working tree contient déjà des modifs d'autres vagues (M sur pages app, globals.css, layout, package.json/lock, docs). Un commit maladroit COORDN-G pourrait embarquer des fichiers hors périmètre. Rappel : COORDN-G doit committer sur des chemins explicitement alloués, jamais en lot racine.
5. **Encodage/mojibake** : les scripts et tex COORDN-G contiennent des séquences corrompues (cp1252/UTF-8) — les PDFs générés risquent d'être fautifs. À corriger avant toute utilisation « officielle ».
6. **Source SVG logo absente** : `convert-logo-midas.mjs` pointe vers `docs/LOGO/Association MIDAS 1.svg` introuvable dans le repo. Le logo PNG vert (`logo-midas-vert.png`) est donc un orphelin sans source vectorielle versionnée.
7. **Recommandation COORD1 (non exécutée)** : (i) trancher la stratégie deps PDF (a ou b) ; (ii) déplacer les assets graphiques dans un répertoire dédié tracké (`docs/assets-graphique/` ou `assets/brand/`) avec un README ; (iii) ne PAS committer les binaires lourds de variantes (garder 1 source + script de regen) ; (iv) corriger l'encodage des scripts avant commit ; (v) rattacher `logo-midas-vert.png` à une source SVG versionnée + décliner favicon/OG depuis une source unique ; (vi) isoler le chantier COORDN-G sur un périmètre de fichiers clair dans le registre de coordination.

---

## Backlog graphique proposé (1 fichier / 1 agent, priorisé)

| Prio | ID | Action | Fichier(s) cible (1 agent) | Effort |
|---:|---|---|---|---|
| P1 | G-01 | Définir `--couleur-succes` (+ texte associé) dans `:root` (aligné palette) | `src/app/globals.css` | S |
| P1 | G-02 | Ajouter `openGraph` + `twitter` metadata (titre, description, image) par défaut | `src/app/layout.tsx` | S |
| P1 | G-03 | Créer une image OG par défaut brandée (1200×630) et la référencer | `public/og-default.png` (+ ref layout) | S (asset) |
| P1 | G-04 | Intégrer le logo (SVG/PNG) dans la barre de nav (remplacer/compléter texte) | `src/components/barre-navigation.tsx` (+ asset `public/`) | S |
| P1 | G-05 | Intégrer le logo sur `/login` (identité à l'entrée) | `src/app/login/page.tsx` | S |
| P1 | G-06 | Trancher+régler la désync deps PDF (`package.json`/lock) selon décision COORD1 | `package.json` (+ lock) | M (coord) |
| P2 | G-07 | Extraire tokens (typo/espacement/ombres/couleurs succès-warning) en section `:root` documentée | `src/app/globals.css` | M |
| P2 | G-08 | Remplacer inline styles par classe `.selecteur-langue__lien` | `src/components/selecteur-langue.tsx` (+ globals.css) | S |
| P2 | G-09 | Ajouter favicons/manifest variantes light déclarées (cohérence set existant) | `public/manifest.webmanifest` | S |
| P2 | G-10 | Créer gabarit email HTML brandé (logo + couleurs tokens) pour notifications | `src/lib/notification-email.ts` (ou nouveau template) | M |
| P2 | G-11 | Ajouter image/placeholder hero ou carte visuelle sur vitrine événements | `src/app/vitrine/evenements/page.tsx` (+ css) | M |
| P2 | G-12 | Ranger/normaliser assets COORDN-G (répertoire dédié, noms ASCII, source SVG versionnée) | (périmètre coord COORD1, multi-fichiers) | M |
| P2 | G-13 | Corriger encodage UTF-8 des scripts PDF COORDN-G avant réutilisation | `scripts/generate-pdf.mjs` (puis 1 par script) | S/fichier |
| P3 | G-14 | Documenter la charte (tokens + usages logo + DA) dans un doc brand | `docs/brand-guidelines.md` | S |
| P3 | G-15 | Évaluer dark mode (tokens doublés) — décision produit | `src/app/globals.css` | M |

> Note : G-06/G-12 impliquent coordination COORD1 (dépendances/lock/fichiers multiples) — à découper en sous-tâches 1 fichier/agent avant exécution.

---

## Vérification (preuves locales, lecture seule)

- `git status --short --branch` : `main...origin/main`, working tree sale (modifs autres vagues + nombreux untracked COORDN-G) — **aucun de ces fichiers touché**.
- `git log --oneline -5` : HEAD = `bd4157ab` (2027-01-02).
- Assets inventoriés par `Get-ChildItem` + `node` (dimensions PNG lues en binaire).
- Grep src : aucune référence à `logo-midas-vert`, aucune meta `openGraph`/`twitter:image`.
- `--couleur-succes` : référencée 1 fois (L360), définie 0 fois.
- Commit `feee6f30` vérifié (retrait pdfkit/pdf-parse/pdf-to-png-converter) vs `package.json` courant qui les liste à nouveau (désync working tree).

## Limites

- Audit statique (pas de rendu navigateur, pas de screenshot diff, pas de mesure contraste outillée). Les constats visuels sont déduits du code/assets.
- Les binaires COORDN-G (PDF/PNG) n'ont pas été rendus visuellement ici ; tailles/dimensions/noms vérifiés.
- Pas de modification, pas de commit des artefacts COORDN-G, pas de touch `docs/rsi-history`.