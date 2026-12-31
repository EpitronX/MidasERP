# Audit P1 — Lecture seule — `src/lib/texte-riche.ts`

- **Date** : 30/12/2026
- **Agent** : sous-agent audit (lecture seule)
- **Mémoire libre au démarrage** : `FreePhysicalMemory = 4 628 760 KB` (~4,41 Go)
- **Verdict** : **0 P1** — aucun vecteur d'injection HTML/JS exploitable trouvé dans le module. L'échappement est correct, unique (non exporté), fait avant transformation markdown, et **les 5 seuls points `dangerouslySetInnerHTML` du codebase passent tous par `rendreTexteRiche`**. Les anomalies relevées sont : un **bypass de validation d'URL par smuggling de caractères de contrôle** (P2, non exploitable en XSS actuellement mais violation de l'invariant documenté), l'**absence de plafond de taille** sur les contenus nourrissant le module sur pages publiques `force-dynamic` (P2), puis des lacunes de re-validation à la lecture, de robustesse markdown et de couverture de tests (P3).

---

## 1. Périmètre

| Élément | Détail |
|---|---|
| Fichiers lus (intégralité) | `src/lib/texte-riche.ts` (56 lignes), `src/lib/texte-riche.test.ts` (43 lignes, 8 tests) |
| Appelants tracés (read-only) | `src/app/vitrine/[id]/page.tsx:5,64` · `src/app/vitrine/informations/page.tsx:6,52` · `src/app/pages-publiques/[id]/page-publique-form.tsx:7,126` · `src/app/pages-publiques/nouveau/page.tsx:5,82` · `src/app/store/charte/page.tsx:4,21` (rendreTexteRiche) ; `src/app/api/pages-publiques/route.ts:8,50` et `src/app/api/pages-publiques/[id]/route.ts:8,31` (urlPhotoValide) |
| Contexte lu (read-only) | `src/lib/validation.ts:258-274` (schémas des contenus), `src/app/api/pages-publiques/upload/route.ts` (format réel des URLs), `src/db/schema-metier.ts:446-476` + `src/db/schema.ts:444-447` (nullabilité des colonnes), `src/app/widget/page.tsx` (page publique sans HTML riche), greps globaux `dangerouslySetInnerHTML` / `innerHTML|srcdoc|insertAdjacentHTML` |
| Écritures | uniquement ce rapport |
| Interdits respectés | aucun npm/test/commit ; aucune écriture hors rapport ; zones interdites (contacts, documents, prospection, support, webhooks, vitrine routes, finance lot25, `auth.ts`, `store/panier/commander`) non analysées — seuls les **appelants directs** du module ont été lus, et uniquement pour vérifier l'usage réel de l'échappement |
| Vérifications faites | exécution **hors suite de tests** d'une réplique fidèle des fonctions (sandbox JS) pour confirmer sorties, imbriquement markdown, coûts ; exécution de `new URL()` (Node 26) pour confirmer le bypass `\n`/`\r`/`\t` ; grep exhaustif des points d'injection HTML du dépôt |

Fait notable : le module fait **36 lignes de logique** pour couvrir 100 % des injections HTML du projet — design volontairement minimal documenté en tête de fichier (lignes 1-6).

---

## 2. Constats

### 2.1 Tableau P1

*Aucun constat P1. Classement honnête : aucun contournement de `echapperHtml` n'a été trouvé. Vérifications détaillées : HTML `<`/`>` échappé avant toute transformation (lignes 9-11, 17) ; commentaires `<!--` échappés ; entités ré-échappées (`&` en premier, ligne 9, donc pas de ré-entrée) ; aucun contexte d'attribut/URL/CSS/JS dans la sortie (jeu de tags fixe : `<p>`, `<ul>`, `<li>`, `<strong>`, `<em>`, `<br />`) ; pas d'autolinking donc `javascript:`/`data:` ne deviennent jamais cliquables ; `"` et `'` échappés (défense en profondeur même inutile en nœud de texte) ; les 5 `dangerouslySetInnerHTML` du dépôt passent par le module, et aucun `innerHTML`/`srcdoc`/`insertAdjacentHTML` n'existe dans `src/`.*

### 2.2 Tableau P2 (robustesse / fail-open de validation / disponibilité)

| # | Fichier:ligne | Constat | Justification | Recommandation |
|---|---|---|---|---|
| P2-1 | `src/lib/texte-riche.ts:46-55` (avec `src/lib/validation.ts:264`, `src/app/api/pages-publiques/route.ts:49,79`, `src/app/vitrine/[id]/page.tsx:51,58-63`) | **Bypass de `urlPhotoValide` par smuggling de caractères de contrôle** : l'élément `"https://a.fr/x.jpg\njavascript:alert(1)"` est accepté. Le parseur WHATWG supprime `\n`, `\r`, `\t` de l'entrée avant analyse (confirmé par exécution : protocol retourné `https:`), donc la branche `new URL()` renvoie `true`. L'élément contenant la ligne cachée est stocké tel quel (`join("\n")`, route.ts:79) puis **redécoupé par `split("\n")` à la lecture** (vitrine/[id]:51) : la seconde ligne `javascript:alert(1)` (ou `data:...`) atterrit dans le `src` d'une `<img>` publique. | L'invariant du commentaire du module (« jamais un schéma exécutable », lignes 42-45) est **faux en pratique** : un schéma exécutable passe. Exploitabilité XSS **nulle aujourd'hui** : les navigateurs n'exécutent pas `javascript:` en `src` d'image, un SVG servi en `<img>` n'exécute aucun script, et React échappe l'attribut (pas de rupture d'attribut possible). Néanmoins c'est la **seule brèche** d'un système par par ailleurs étanche, elle exige un utilisateur autorisé en écriture `pagesPubliques`, et elle devient critique si un contexte change (lien `<a href>`, CSS `url()`, `<source srcset>`). | Valider **après** découpe : soit rejeter tout élément contenant un octet de contrôle (`[\u0000-\u001F\u007F]`) dans `urlPhotoValide`, soit découper par `\n` dans la route puis valider chaque ligne déjà découpée ; ajouter le test `urlPhotoValide("https://a.fr/x.jpg\njavascript:alert(1)") === false`. |
| P2-2 | `src/lib/validation.ts:261` (`pagePubliqueSchema.contenu`) et `:269` (`vitrineInformationsSchema.texte`) vs `src/lib/texte-riche.ts:16-39` | **Aucun `.max()` sur les contenus** qui sont rendus par `rendreTexteRiche` sur des pages publiques `force-dynamic` (`/vitrine/[id]`, `/vitrine/informations`). Coût mesuré de la fonction (réplique exécutée) : **linéaire mais lent sur contenus à lignes multiples** — 60 ko/20 k lignes ≈ 150 ms, 240 ko/80 k lignes ≈ 557 ms, i.e. ~2 MB/s de CPU par requête ; un contenu de 20 Mo à lignes courtes = ~10 s de rendu serveur. | Le projet plafonne ailleurs ses contenus (`validation.ts:444` max 5 000 ; `src/app/api/modules/guideline/route.ts:10` max 20 000) : l'absence de borne ici est une **incohérence avec la convention interne**. Un utilisateur autorisé (édition `pagesPubliques`/`vitrineInformations`) peut provoquer une consommation CPU répétée sur une URL publique sans authentification (amplification). | Ajouter `.max(50000)` (contenu) et `.max(20000)` (texte) dans les schémas ; optionnellement une garde défensive dans `rendreTexteRiche` (rejet ou troncature documentée si `contenu.length > N`). |

### 2.3 Tableau P3 (qualité, cohérence, durcissement)

| # | Fichier:ligne | Constat | Justification | Recommandation |
|---|---|---|---|---|
| P3-1 | `src/app/vitrine/[id]/page.tsx:51` (vs validation à l'écriture `api/pages-publiques/route.ts:50`, `[id]/route.ts:31`) | Les `photoUrls` sont **validés uniquement à l'écriture**, jamais à la lecture : le découpage `split("\n")` filtre seulement les lignes vides. | Toute ligne préexistante en base (seed, écriture manuelle SQL, contournement futur d'une route) est rendue en `<img src>` sans contrôle. React échappe l'attribut et les navigateurs bloquent `javascript:` en `src`, donc pas d'exploitation actuelle — mais la validation à la lecture est la défense en profondeur naturelle (et neutraliserait aussi P2-1 au rendu). | Filtrer avec `urlPhotoValide` côté lecture : `photos.filter(urlPhotoValide)`. |
| P3-2 | `src/lib/texte-riche.ts:18-19` | Markdown non récursif : `***gras-italique***` produit `<strong><em>x</strong></em>` (imbriquement mal formé, vérifié par exécution) ; `*a**b*` produit `<em>a</em><em>b</em>` ; `**non ferme` reste littéral. | Aucune faille de sécurité (jeu de tags fixe et équilibré, le parseur HTML corrige via l'algorithme d'adoption), mais sortie HTML non conforme au spécifier parfois étrange à l'écran. | Traiter `***…***` explicitement avant les deux règles, ou documenter la limite dans l'en-tête du fichier ; ajouter les 2 tests. |
| P3-3 | `src/lib/texte-riche.ts:23-37` | Cas limites non documentés ni testés : `rendreTexteRiche("")` → `<p></p>` (pas de chaîne vide en sortie) ; `"- \n- item"` → la ligne `- ` seule devient un `<p>- </p>` car `trim()` sur `"- "`… en réalité le paragraphe mixte retombe en `<p>` (« liste non homogène = tout en paragraphe ») ; `- ` seul → `<li></li>`. | `vitrine/[id]:64` rend sans garde (contrairement à `informations:52` qui teste `texte &&`) : un contenu vide affiche un `<p></p>` parasite. Zod impose `min(1)` pour les pages publiques mais `vitrineInformations.texte` a `default("")`. Comportement « liste homogène ou rien » surprenant pour l'auteur. | Documenter les 3 règles dans l'en-tête, retourner `""` pour une entrée vide, et ajouter les tests correspondants. |
| P3-4 | `src/lib/texte-riche.test.ts:4-43` (8 tests) | Couverture lacunaire pour un module de sécurité : aucun test des caractères d'attribut (`"`, `'` → `&quot;`/`&#39;`), de `&` (ordre d'échappement / double échappement visible : `AT&T` → `AT&amp;T`), des commentaires `<!-- -->`, d'entités pré-échappées en entrée, de Unicode (bidi U+202E, emoji), de markdown mal formé (`***x***`), de la chaîne vide, ni des cas URL critiques (`data:`, protocole relatif `//evil`, `JAVASCRIPT:` majuscules, smuggling `\n` = P2-1, extension `.JPG`). | 8 tests sur un module dont dépend 100 % du HTML public : une régression de l'ordre des `.replace()` passerait silencieusement. Les tests existants ne couvrent que le nominal. | Plan de tests : 1 cas par vecteur de la liste ci-dessus (les 3 premiers sont les plus prioritaires car ils verrouillent l'ordre d'échappement). |

### 2.4 Tableau Info (constats neutres / points forts de robustesse)

| # | Fichier:ligne | Constat | Justification |
|---|---|---|---|
| I-1 | `:7-17` | Ordre d'échappement **correct** : `&` en premier, puis `< > " '`. | Évite le double échappement des entités produites (`&amp;` n'est pas ré-échappé). Échappement **avant** transformation markdown (ligne 17) : les balises insérées par la suite ne sont jamais touchées, et aucun caractère échappé ne réintroduit de syntaxe markdown (`&amp;` ne contient pas `*`). |
| I-2 | `:7, :16` (API exportée) | `echapperHtml` et `transformerLigne` **non exportées** : un seul point d'échappement. | Impossibilité structurelle de double-échappement par un appelant (vérifié : aucun import possible) ni d'échappement oublié — les 5 appelants font tous `rendreTexteRiche(contenu)` exactement une fois, sur du contenu brut (zod ne pré-échappe pas, `validation.ts:261/269`). |
| I-3 | grep global `dangerouslySetInnerHTML` | **5 occurrences dans tout `src/`, toutes wrapped par `rendreTexteRiche`** ; zéro `innerHTML`/`srcDoc`/`insertAdjacentHTML`/`document.write` ; `/widget`, `/repondre/[id]`, `/login`, `/confidentialite`, `/mentions-legales` ne utilisent que des nœuds texte React (échappés par défaut). | Couverture conforme à la règle AGENTS.md sur les pages non authentifiées. `widget/page.tsx:88-94` affiche des titres en nœud texte + `rel="noopener"`. |
| I-4 | `:18-19, :23` | **Pas de ReDoS** : quantificateurs paresseux `(.+?)` sans alternance ni imbrication ; le délimiteur étant un littéral, chaque départ échoue au plus une fois (le dernier `*`/`**` seul peut échouer après un balayage). | Mesures (réplique exécutée) : 50 000 `*` = 2 ms, 100 000 `*` = 3 ms, `**`+200 k `a` non fermé = 1 ms, `split(/\n\s*\n/)` sur 480 ko = 3 ms. Le coût réel vient du nombre de lignes (constante de `transformerLigne` ×5 regex), pas d'un backtracking — d'où P2-2 (borne de taille) plutôt qu'un P2 « ReDoS ». |
| I-5 | `:22, :46-55` | Typage strict `string → string` ; toutes les colonnes source sont `notNull` (`schema-metier.ts:454` `contenu`, `:472` `texte` default `""`, `schema.ts:447` `contenu`). | `null`/`undefined` sont exclus à la compilation ; l'appel `contenu.trim()` (ligne 23) planterait sinon (TypeError → 500 sur page publique) — le typage le garantit. Chaîne vide : gérée, cf. P3-3. |
| I-6 | `:46-55` | `urlPhotoValide` repose sur l'API `URL` (robuste) : `JAVASCRIPT:` → protocol basculé puis refusé, espaces/contrôles en tête trimés par le parseur, `//evil.com` → exception → `false`, `data:`/`file:` → refusés. La branche regex `/uploads/[a-zA-Z0-9-]+\.(jpg\|png\|webp\|gif)$` est ancrée et refuse `/`, `.`, `%` après le préfixe (pas de traversée de chemin). | Vérifié par exécution. Le motif correspond au format **réellement généré** par l'upload (`upload/route.ts:54,61` → `/uploads/<uuid>.<ext>` en minuscules, UUID + extension tirée du MIME) : pas de faux négatif aujourd'hui. Seule faiblesse : le regex n'accepte ni sous-dossier ni `.JPG` (bénin tant que le format d'upload ne change pas) — cf. P2-1 pour le vrai trou. |
| I-7 | `:27, :32, :37` | Sortie **toujours équilibrée** : chaque remplacement markdown émet une paire ouvrante/fermante ; `estListe && lignes.length > 0` (ligne 30) protège du cas `every()` sur tableau vide (qui vaut `true`). | Aucune fuite de balise possible vers le contenu suivant, même avec des entrées hostiles. `\r` (CRLF) conservé dans les lignes : affiché comme espace, bénin. |
| I-8 | `:52` | `http://` et tout hôte externe (y compris `http://localhost`, IP privées, URL avec identifiants) acceptés pour les photos. | Choix de conception (commentaire : « URL externe simple »), pas de fetch serveur sur ces URLs (donc pas de SSRF) — uniquement un `src` navigateur. À documenter comme politique ; un jour éventuellement exiger `https:` pour éviter le contenu mixte. |
| I-9 | `:17` vs données | Si une ligne contient déjà des entités échappées (`&lt;script&gt;` saisi ou legacy en base), le rendu montre le littéral `&amp;lt;script&amp;gt;`. | Symptôme cosmétique de « double échappement au niveau données » — non détectable ici (le module ne sait pas si l'entrée est pré-échappée) ; aucun risque XSS, à nettoyer éventuellement côté contenu si constaté en base. |

---

## 3. Points forts

1. **Échappement avant transformation, ordre correct, point unique non exporté** (`texte-riche.ts:7-17`) — le pattern exact recommandé pour un mini-markdown sûr ; aucun appelant ne peut échapper deux fois ni une fois de trop.
2. **Couverture exhaustive des points d'injection du dépôt** : grep `dangerouslySetInnerHTML` = 5/5 via le module ; grep `innerHTML|srcdoc|insertAdjacentHTML|document.write` = 0 ; les pages publiques restantes (`/widget`, `/repondre/[id]`, `/login`, `/confidentialite`, `/mentions-legales`) ne rendent que des nœuds texte React.
3. **Contexte de sortie minimal** : pas d'autolinking, pas de contexte attribut/URL/CSS — la classe de vecteurs `javascript:`/`data:`/CSS/entités Unicode est structurellement absente de la sortie.
4. **`urlPhotoValide` bâtie sur l'API `URL`** plutôt que sur une regex de schéma : robuste aux majuscules, espaces et contrôles en tête (là où une regex `^https?://` classique se ferait contourner).
5. **Tests présents sur les cas critiques de base** : `<script>` brut, gras/italique, paragraphes, liste, traversée de chemin, `javascript:` — le socle nominal est verrouillé, et le projet suit son pattern de tests unitaires colocalisés.
6. **Documentation d'intention en tête de fichier** (lignes 1-6) et commentaire sur `urlPhotoValide` (lignes 42-45) : le contrat de sécurité est explicite — ce qui rend le écart P2-1 détectable et corrigeable.

---

## 4. Recommandations priorisées

1. **[P2-1] Fermer le smuggling de caractères de contrôle dans `urlPhotoValide`** — rejeter `[\u0000-\u001F\u007F]` (au minimum `\n\r\t`) dans l'URL, ou valider chaque ligne **après** le découpage `split("\n")` dans les routes ; coupler par un test de non-régression. Effort : faible (quelques lignes + 2 tests). C'est la seule brèche réelle du module.
2. **[P2-2] Plafonner les contenus nourrissant le module** — `.max(50000)` sur `pagePubliqueSchema.contenu`, `.max(20000)` sur `vitrineInformationsSchema.texte` (aligné sur la convention `guideline`), avec test de rejet ; optionnellement une borne défensive dans `rendreTexteRiche`. Effort : faible, protège la disponibilité des pages publiques `force-dynamic`.
3. **[P3-1] Re-valider `photoUrls` à la lecture** (`vitrine/[id]:51`) — neutralise aussi P2-1 au point de rendu (défense en profondeur) et protège les lignes legacy en base. Effort : 1 ligne.
4. **[P3-4] Étoffer `texte-riche.test.ts`** — en priorité : caractères d'attribut, `&` (ordre), commentaires, chaîne vide, `***x***`, `data:`, `//evil`, `JAVASCRIPT:`, URL avec `\n`. Effort : faible, verrouille l'ordre d'échappement contre toute régression future.
5. **[P3-3 + P3-2] Documenter/corriger les cas limites** — entrée vide → `""` (plutôt que `<p></p>`), règle « liste homogène ou rien », gestion de `***…***` ; tests associés. Effort : faible, qualité d'affichage.
6. **[Info I-8] Formaleriser la politique d'URL photo** — mentionner dans le commentaire que `http://` et les hôtels internes sont acceptés volontairement (pas de fetch serveur), pour qu'une évolution future (`https:` only) soit une décision explicite.

---

## 5. Décompte

**0 P1 / 2 P2 / 4 P3 / 9 Info**
