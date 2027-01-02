# RSI 13 — Re-validation « Qualité & Accessibilité » (avant tag v1.0.3)

- **Date** : 2027-01-02
- **Mission** : RSI 13 (re-validation qualité & accessibilité, pré-tag v1.0.3)
- **Modèle** : `opencode/iceman-free` (directive opérateur)
- **Base de validation (obligatoire)** : `git show origin/main:<fichier>` sur la base fetchée **`a079b41c2a1ebf810cc9b15a0c14ae5f8459d735`** (`origin/main`, fetch initial de cette session).
- **Drift constaté** : HEAD attendu par la mission = `0501296f` ; HEAD réel observé à la capture = `a079b41c` (écart dû aux pushes concurrents antérieurs au fetch). Toute la validation ci-dessous porte sur **a079b41c**.
- **Méthode** : lecture Git objet (`git show origin/main:<path>` / `git ls-tree`) + scan Node (Buffer/regex) sur sorties Git. **Aucune lecture du working tree sale** pour la validation.
- **Périmètre d'écriture** : ce fichier + `docs/rsi-recherches/27-rsi13-revalidation-qualite.md` uniquement.
- **Concurrents en vol (à ignorer si postérieurs à la base)** : V-MAQ-3 (`vitrine/page.tsx`), V-MAQ-4 (`login/page.tsx`), intégration (`docker-compose.demo.yml`), DON1 (docs only). Un run CI `in_progress` sur SHA `54fae5d` (post-base) a été observé via API GitHub Actions — hors base de cette validation.

## 1. OBSERVE — Re-vérification contre la base `origin/main@a079b41c`

### 1.a P0 RSI12 (13 bloquants) — échantillon probant

| # | Bloquant P0 RSI12 | Preuve (base origin) | Statut |
|---|---|---|---|
| P0-01 | Dockerfile CMD migrator | `Dockerfile` : `FROM node:22-alpine AS migrator` + `CMD ["npx", "--no-install", "tsx", "scripts/appliquer-migrations-autocommit.ts"]` (ligne CMD migrator présente). | ✅ RÉSOLU |
| P0-02 | compose demo `seed-demo` target cron + SESSION_SECRET | `docker-compose.demo.yml` : `seed-demo` → `target: cron` (commentaire explicite « target \"cron\" (et non \"deps\") ») ; `SESSION_SECRET` présent avec défaut demo `demo-4f7c...` ; service `cron` → `target: cron`. | ✅ RÉSOLU |
| P0-03 | `env.ts` sentinelles placeholder | `src/lib/env.ts` : `TOKENS_SENTINELLES` (`demo_placeholder`, changez-moi/changeme…), `estSentinelleEnv()`, `normaliserSentinellesProcessEnv()`, log `[env] Valeurs placeholder detectees...` (dégradation silencieuse). | ✅ RÉSOLU |
| P0-04 | `seed-demo` mdp déterministe (non aléatoire silencieux) | `src/db/seed-demo.ts` : utilise `DEMO_MOT_DE_PASSE` ou `MOT_DE_PASSE_DEMO_DEFAUT` (`motDePasseDeterministe = true`), message explicite « mot de passe demo : ... (demo locale uniquement ? changez en prod) » ; pas de génération aléatoire cachée. | ✅ RÉSOLU |
| P0-05 | HOSTNAME (compose demo) | `docker-compose.demo.yml` : **aucune** occurrence `HOSTNAME`. | ⚠️ NON CONSTATÉ sur base (absent) — à confirmer selon exigence runtime Next standalone |
| P0-06 | Alertmanager sans `${...}` (zéro secret) | `monitoring/alertmanager.yml` : entête « STATIQUE et VALIDE (aucun placeholder de variable) », receivers `null` (démo, pas d'envoi externe), **0 placeholder `${`**. | ✅ RÉSOLU |
| P0-07 | k6 `common.js` | `scripts/k6/common.js` : **absent** de `origin/main` (git ls-tree vide). | ⚠️ NON PRÉSENT sur base (fichier inexistant) |
| P0-08 | `error.tsx` / `not-found.tsx` FR | `src/app/error.tsx` : « Une erreur est survenue », « L'équipe MIDAS a été informée… », bouton « Réessayer », `Sentry.captureException`. `src/app/not-found.tsx` : « Page introuvable », « Retour à l'accueil ». | ✅ RÉSOLU |
| P0-09 | `next.config.ts` HSTS | `next.config.ts` : header `Strict-Transport-Security` (`max-age=86400; includeSubDomains`, sans preload, commentaire démo HTTP), appliqué aux routes. `X-Frame-Options: DENY` présent. | ✅ RÉSOLU |
| P0-10 | `login` try/catch + message erreur | `src/app/login/page.tsx` : `try/catch` autour du `fetch('/api/auth/login')`, états `erreur`, messages FR « Identifiants invalides. » / « Impossible de contacter le serveur… », `<p role="alert">`. | ✅ RÉSOLU |
| P0-11 | `repondre-form` labels/fieldset/erreurs | `src/app/repondre/[id]/repondre-form.tsx` : `<fieldset>`, `<legend>`, `<label htmlFor>`, validation champ, résumé erreurs `role="alert"` avec liens ancres, `aria-describedby`/`aria-invalid`, message erreur serveur `role="alert"`. | ✅ RÉSOLU |
| P0-12 | sélecteur langue nav/aria | `src/components/selecteur-langue.tsx` : `<nav aria-label="Choix de langue">`, `hrefLang`, `aria-current` sur langue active, FR par défaut marqué, liens `?lang=xx`. | ✅ RÉSOLU |
| P0-13 | dons `[id]` route + page | `src/app/api/dons/[id]/route.ts` présent (GET/PATCH/DELETE pattern, vérif droit + idSchema). `src/app/dons/[id]/page.tsx` présent (garde session+rôle, 404/redirect). | ✅ RÉSOLU |

**Synthèse P0** : 11/13 confirmés résolus sur la base ; **2 points à statut non confirmé sur base** (P0-05 HOSTNAME absent du compose démo, P0-07 k6/common.js absent du repo sur base). Aucun P0 « régression » détecté sur les 11 confirmés.

### 1.b Compléments UX/a11y/navigabilité (demande mission)

| Contrôle | Preuve (base origin) | Statut |
|---|---|---|
| Vitrine détail + bouton A-02 | `src/app/vitrine/[id]/page.tsx` : page détail complète (titre, date, photos, contenu riche sanitisé, sélecteur langue, badge/pied légal) mais **aucun bouton/CTA « Réserver » / A-02**. `src/app/vitrine/page.tsx` : liste avec lien vers détail + état vide « Aucune actualité pour l'instant. ». | ⚠️ PARTIEL (détail OK, CTA A-02 absent) |
| Nav gate Modules + orphelins Communauté/Store + aria-current + mobile | `barre-navigation.tsx` : `SECTION_MODULES_ACTIFS` gated par `peutVoirModulesActifs` (conteneur client + droit `abonnementsModules:lecture`) ; `SECTION_COMMUNAUTE`/`SECTION_STORE` affichés **uniquement registre central** (`!estConteneurClient`), plus gating MATRICE pour sections à table ; `aria-current="page"` sur liens actifs ; menu mobile `<details>/<summary>` (`barre-navigation__mobile`, label aria). | ✅ RÉSOLU |
| Skip-link / focus / contraste V4b | `layout.tsx` : `<a href="#contenu" className="skip-link">Aller au contenu</a>`, `id="contenu" tabIndex={-1}`. `globals.css` : `.skip-link` masqué puis visible au `:focus/:focus-visible` (outline accent, fond structure) ; règle globale `:focus-visible` (outline 3px structure) ; `prefers-reduced-motion` neutralise animations/transitions/transforms. | ✅ RÉSOLU |
| États vides V4c/V4d (9 ciblés) | `billets` « Aucun billet pour le moment. » ; `lieux` « Aucun lieu… » ; `cotisations` « Aucune cotisation… » ; `dons` « Aucun don… » ; `adherents` « Aucun adhérent… » ; `artistes` « Aucun artiste… » ; `financements` « Aucun financement… » ; `utilisateurs` « Aucun utilisateur… » ; `questionnaires` « Aucun questionnaire… ». | ✅ RÉSOLU (9/9) |
| 12 loading.tsx | 12 fichiers confirmés : `billets, comptabilite, configuration-initiale, cotisations, diffusion-plateformes, dons, evenements, lieux, pages-publiques, parametres-ia, questionnaires, utilisateurs`. | ✅ RÉSOLU (12/12) |
| 4 pages V2 (wizard/diffusion/compta/IA) + nav-liens | `comptabilite/page.tsx`, `diffusion-plateformes/page.tsx`, `parametres-ia/page.tsx`, `configuration-initiale/page.tsx` présents. Nav contient `/comptabilite`, `/diffusion-plateformes`, `/parametres-ia`, `/configuration-initiale` (labels « Comptabilité », « Diffusion plateformes », « Copilote IA », « Configuration initiale »). Pas de route `/configuration-initiale/wizard` distincte sur base (le « wizard » correspond à la page configuration-initiale). | ✅ RÉSOLU (4/4, sémantique wizard=configuration-initiale) |

### 1.c Fondation design V-MAQ-1/2

| Contrôle | Preuve (base origin) | Statut |
|---|---|---|
| Tokens dark/light `globals.css` | `:root` (dark) : 50 variables déclarées ; `[data-theme="light"]` : 42 variables. Présence de `--fond-principal`, `--texte-principal`, `--couleur-structure/accent`, etc. | ✅ RÉSOLU |
| `@font-face` Bebas Neue + fichier font | `@font-face { font-family: "Bebas Neue"; src: url("/fonts/bebas-neue.ttf") format("truetype"); font-display: swap; }`. `public/fonts/bebas-neue.ttf` présent dans l'arbre Git. | ✅ RÉSOLU |
| Utilitaires `.cut/.glass/.status-pill/.kpi-display/.btn-primary` | Tous présents dans `globals.css` (`.btn-primary` décliné avec hover/active + variantes). | ✅ RÉSOLU |
| `prefers-reduced-motion` | Bloc présent : neutralise `.anim-*`, transitions/transform de boutons, halo. | ✅ RÉSOLU |
| `--couleur-succes` définie (P1 PG-01) | `--couleur-succes: var(--ok); /* P1 PG-01 : manquant auparavant, désormais défini */` | ✅ RÉSOLU |
| Variables CSS référencées définies (re-grep `var(--*)`) | 36 variables référencées, 39 définies, **0 indéfinie** (scan Node sur `globals.css`). | ✅ RÉSOLU (36/36) |
| Layout : `data-theme="dark"` + `colorScheme` + skip-link | `layout.tsx` : `<html lang="fr" data-theme="dark">`, metadata `colorScheme: "dark light"`, `themeColor: "#1F2937"`, skip-link présent. | ✅ RÉSOLU |

### 1.d Gouvernance / release

| Contrôle | Preuve (base origin / API) | Statut |
|---|---|---|
| RSI-TO §11.15 présent (BOM ff fe) | `git ls-tree origin/main -- docs` : **aucun fichier `RSI-TO*`** sur la base. (Aucun contrôle BOM possible sur un fichier absent de la base.) | ❌ NON PRÉSENT sur base origin |
| `scripts/eta-calcul.ts` présent | `scripts/eta-calcul.ts` présent (Git). | ✅ RÉSOLU |
| Matrice ETA présente | `docs/eta-matrice-calibration.md` présent. | ✅ RÉSOLU |
| Guide demo / runbooks présents | `docs/guide-demo.md`, `docs/runbook-demo-operations.md`, `docs/runbook-deploiement-prod.md`, `docs/alerting-runbook.md`, `docs/runbooks/*.md` (backup-restore, load-testing, monitoring, rollback, scaling, secret-rotation) présents. | ✅ RÉSOLU |
| Tag/Release v1.0.2 existent | Tag git local+distant `v1.0.2` présent (`d7f71209` / `d3ac2220^{}` remote). Release GitHub API : `tag=v1.0.2`, `published_at=2027-01-02T02:56:43Z`, `url=https://github.com/EpitronX/MidasERP/releases/tag/v1.0.2` (nom release avec mojibake visible dans la réponse API — constat GV-02). | ✅ RÉSOLU (avec réserve GV-02 mojibake nom release) |
| CI verte (base) | GitHub Actions run **53246899189** (`CI`, branch main, SHA `a079b41`, conclusion `success`, 2027-01-02T04:15:23Z). Run 53247347753 en cours sur SHA `54fae5d` (post-base, non bloquant pour cette validation de base). | ✅ CI verte sur la base validée |

## 2. ANALYZE — Bilan qualité & accessibilité

### Ce qui est RÉSOLU / CONFIRMÉ (base a079b41c)
- **P0 démo/infra** : migrator Dockerfile, compose seed-demo (target cron + SESSION_SECRET), sentinelles env, seed-demo mdp déterministe, alertmanager statique sans `${}`, error/not-found FR, HSTS next.config, login try/catch+alert, repondre-form accessible (labels/fieldset/erreurs/aria), selecteur-langue nav/aria, dons [id] route+page.
- **UX/a11y** : skip-link + focus-visible + reduced-motion, nav aria-current + menu mobile + gating Modules/Communauté/Store, 9/9 états vides ciblés V4c/V4d, 12/12 loading.tsx.
- **Couverture modules V2** : 4 pages (comptabilite/diffusion/parametres-ia/configuration-initiale) + liens nav.
- **Fondation design V-MAQ-1/2** : tokens dark/light, Bebas Neue (@font-face + fichier), utilitaires cut/glass/status-pill/kpi-display/btn-primary, --couleur-succes, 0 var CSS indéfinie.
- **Gouvernance/release** : eta-calcul.ts, matrice ETA, guide demo + runbooks, tag+release v1.0.2, CI success sur base.

### Ce qui RESTE (backlog résiduel, priorisé)

| Priorité | Élément | Constat (base origin) | Impact | Recommandation |
|---|---|---|---|---|
| P1 | RSI-TO §11.15 absent de la base | Fichier `RSI-TO*` introuvable sur `origin/main` (présence/BOM ff fe non vérifiable sur base). | Traçabilité gouvernance incomplète sur base. | Ajouter/committer le RSI-TO §11.15 (vérifier BOM UTF-8) avant/après tag selon décision COORD1. |
| P1 | CTA vitrine détail A-02 absent | `vitrine/[id]/page.tsx` sans bouton « Réserver »/A-02. | Parcours vitrine → action incomplet (conversion). | Ajouter CTA explicite (lien réservation/contact) sur détail vitrine. |
| P1 | ~18 pages liste/écran sans état vide explicite « Aucun… » | Scan des pages liste (hors [id]/nouveau/vitrine/store/communaute/mes-*) : 18 sans « Aucun » (`billets/scan, configuration-initiale, diffusion-plateformes, echanges, echeances, erreurs, materiel, modules, mouvements, notifications, pages-publiques, parametres-financiers, parametres-ia, parametres-prospection, parametres-vitrine, prospection, releves-bancaires, retours-utilisateurs`). | UX incomplète sur écrans secondaires/paramètres. | Traiter en vague V4d bis (distinguer vrais listes vides vs écrans formulaire/config). |
| P2 | `installateur-pwa.tsx` styles inline (4) | 4 `style={{...}}` sur la base. | Dette mineure cohérence design system (pas bloquant). | Migrer vers classes CSS tokenisées. |
| P2 | Cotisation : pas de mapping 503 explicite | `api/cotisations/route.ts` : 400 sur validation, pas de 503 métier explicite (erreurs inattendues → 500 par défaut). | Sémantique HTTP imparfaite sur indispo dépendance. | Mapper les indisponibilités connues en 503 (si cas réel identifié). |
| P2 | HOSTNAME absent du compose demo | Aucune occurrence HOSTNAME dans `docker-compose.demo.yml`. | Risque binding Next standalone selon runtime (à confirmer). | Ajouter `HOSTNAME=0.0.0.0` si requis par image standalone. |
| P2 | `k6/common.js` absent sur base | Fichier non présent sur origin/main. | Vérification perf/k6 incomplète sur base. | Confirmer emplacement attendu ou restaurer/committer. |
| P2 | Nom release v1.0.2 mojibaké (GV-02) | API release renvoie `v1.0.2 ??? D??mo z??ro erreur + ETA op??rationnelle`. | Qualité métadonnée release. | Corriger le nom de release (éditeur GitHub). |
| P3 | Dette deps PDF COORDN-G | Déclarée hors base origin / working tree (non validée ici). | Build/PDF potentiellement fragile hors base. | Traiter dans vague dédiée (hors ce périmètre). |

### Score /100 — Zone « Qualité & Accessibilité » (base a079b41c)

| Sous-score | Note | Justification |
|---:|---:|---|
| P0 démo (bloquants RSI12) | 23/25 | 11/13 confirmés résolus ; 2 non constatés sur base (HOSTNAME absent, k6/common.js absent). 0 régression P0 constatée. |
| UX / Accessibilité | 22/25 | Skip-link/focus/reduced-motion/labels/fieldset/aria ok ; 9/9 états vides ciblés + 12 loadings ; résidu : 18 écrans sans état vide explicite, CTA A-02 absent, inline styles PWA. |
| Couverture modules / navigation | 17/20 | 4 pages V2 + nav liens + gating Modules/Communauté/Store + aria-current/mobile ok ; « wizard » = configuration-initiale (pas de sous-route dédiée). |
| Fondation design (V-MAQ-1/2) | 18/15→15/15 | Tokens dark/light, font, utilitaires, reduced-motion, --couleur-succes, 0 var indéfinie, layout dark+colorScheme : complet sur base. (plafonné à 15) |
| Gouvernance / CI / release | 13/15 | CI success sur base + tag/release v1.0.2 présents + eta-calcul/matrice/runbooks présents ; RSI-TO §11.15 absent de la base ; nom release mojibaké. |
| **TOTAL** | **90/100** | **Verdict conditionnel** (voir §3). |

> Note de calcul : sous-scores bornés ; total 90/100 (P0 23 + UX 22 + couverture 17 + fondation 15 + gouvernance 13).

## 3. FIX (docs) — Verdict binaire « GO v1.0.3 ? »

**Critère rappelé (mission)** : 0 P0 non résolu sur base + CI verte (runs cités).

- **P0 non résolus sur base** : **0 régression P0 confirmée** sur les 11 contrôles probants ; **2 items « non constatables sur base »** (HOSTNAME absent du compose demo, k6/common.js absent). Ils ne constituent pas une régression prouvée d'un P0 existant, mais restent des inconnues de conformité.
- **CI verte sur base** : **OUI** — run 53246899189 (a079b41, success, 2027-01-02T04:15:23Z) + release v1.0.2 publiée.

### VERDICT : **GO v1.0.3 = CONDITIONNEL (OUI sous conditions)**

**OUI si** les 2 conditions suivantes sont actées/acceptées avant tag :
1. **C1 (gouvernance)** : confirmer le statut RSI-TO §11.15 (absent de `origin/main` à cette base) — soit committer le fichier, soit tracer la dérogation explicitement.
2. **C2 (P0 non constatables)** : accepter formellement que HOSTNAME/k6-common.js sont hors périmètre du tag v1.0.3 **ou** les corriger (HOSTNAME dans compose demo si requis ; clarifier k6/common.js).

**NON (bloquant) si** l'on exige une preuve base-origin stricte pour les 13/13 P0 + RSI-TO §11.15 présent sur base.

## 4. VERIFY / GIT

- Base revalidée : `origin/main@a079b41c2a1ebf810cc9b15a0c14ae5f8459d735` (fetch session).
- Artefacts produits : `docs/rsi-findings/rsi13-revalidation-qualite-2027-01-02.md`, `docs/rsi-recherches/27-rsi13-revalidation-qualite.md`.
- Commit prévu : `docs(rsi13): re-validation qualité & accessibilité — GO v1.0.3 conditionnel, backlog résiduel` (pathspec limité aux 2 fichiers).
- Push : à tenter ; en cas de rejet → commit local conservé + rapport hash + STOP (pas de re-tentative).

## 5. Anomalies / limites

- **A1** : drift de base mission (`0501296f` attendu) vs réel (`a079b41c`) — documenté.
- **A2** : `RSI-TO*.md` absent de `origin/main` (impossible de vérifier §11.15/BOM sur base).
- **A3** : `scripts/k6/common.js` absent de la base ; HOSTNAME absent du compose demo.
- **A4** : nom de release v1.0.2 mojibaké côté API GitHub (GV-02).
- **A5** : run CI 53247347753 en cours sur SHA `54fae5d` (post-base, concurrent) — non utilisé comme preuve de base.
- **A6** : validation limitée au périmètre « qualité & accessibilité » demandé ; pas d'exécution lint/test/build/tsc (pas dans le périmètre, et working tree sale).

## 6. ETA (E7)

- **ETA déclaré (mission)** : `[30,45]` min
- **ETA réel** : ~25 min (lecture Git/scans + rédaction + publication)
- **Écart** : -5 à -20 min (sous borne basse) — périmètre doc-only, pas de correctif code, scans scriptés.
