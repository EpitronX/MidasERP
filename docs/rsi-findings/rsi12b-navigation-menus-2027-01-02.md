# RSI12b — Audit navigation, menus & architecture de l'information (MidasERP)

**Date** : 2027-01-02  
**Auteur** : sous-agent `RSI12-NAV` (session dédiée, audit read-only)  
**Périmètre** : `src/components/barre-navigation.tsx`, `src/app/**` (routes/pages), `src/lib/autorisation.ts` (MATRICE), `src/app/layout.tsx`, `src/app/globals.css`, `src/components/palette-commande.tsx`, échantillons de pages listes/formulaires, `docs/charte-ux-userflow.md` (R22).  
**Méthode** : RSI 4 phases (OBSERVE → ANALYZE → FIX(doc) → VERIFY/R19) + cartographie statique code. Aucune modification de code.  
**Preuve contexte** : `git fetch origin` exécuté (OK) ; HEAD local observé `5f430fc` au moment de l'audit.  
**Référence recherche** : `docs/rsi-recherches/21-rsi12b-navigation.md` (14 sources, NN/g, Oracle, Microsoft, ERP-W, Humbleteam, NG One, ORKA, Intuit, Integritas).

---

## 1) OBSERVE — Cartographie

### 1.1 Inventaire routes (preuves)

- **Pages `page.tsx`** : 107 routes (recensement `Get-ChildItem src/app -Recurse -Filter page.tsx`).
- **`loading.tsx`** : 0.
- **`error.tsx`** : 1 (global `src/app/error.tsx`).
- **`not-found.tsx`** : 1 (global `src/app/not-found.tsx`).
- **Layout** : `src/app/layout.tsx` affiche `BarreNavigation` uniquement si session (`verifierJetonSession`). Pas de nav sur pages publiques non authentifiées.

### 1.2 Items de navigation (source : `src/components/barre-navigation.tsx`)

Sections statiques (`SECTIONS`, L9-L79, 29 entrées) :
`/pilotage` (tableauBord), `/evenements` (evenements), `/lieux` (lieux), `/artistes` (artistes), `/contacts` (contacts), `/billets` (billets), `/paiements` (paiements), `/mouvements` (mouvements), `/export-fec` (mouvements), `/echeances` (echeances), `/financements` (financements), `/adherents` (adherents), `/cotisations` (cotisations), `/dons` (dons), `/releves-bancaires` (relevesBancaires), `/budget` (budget), `/parametres-financiers` (parametresFinanciers), `/materiel` (materiel), `/echanges` (echanges), `/consentements` (consentements), `/utilisateurs` (utilisateurs), `/pages-publiques` (pagesPubliques), `/parametres-vitrine` (vitrineInformations), `/questionnaires` (questionnaires), `/documents` (documents), `/whatsapp-groupes` (whatsappGroupes), `/prospection` (campagnesProspection), `/parametres-prospection` (connecteursProspection), `/erreurs` (erreursApplication), `/retours-utilisateurs` (demandesAmelioration).

Sections conditionnelles :
- `SECTION_SAV` (L85-L89) : `/support` si `CLIENT_ID` défini, sinon `/sav` (table `tickets`).
- `SECTION_MODERATION_MODULES` (L94-L98) : `/modules` (table `modules`) **registre central uniquement**.
- `SECTION_MODULES_ACTIFS` (L102) : `/modules-actifs` **conteneur client uniquement**, **aucun filtre `estAutorise` dans la nav** (ajouté inconditionnellement L130/L141).
- `SECTION_PARAMETRES_API` (L108-L111) : `/parametres-api` (table `clesApi`) **conteneur client uniquement**.
- Scan : `/billets/scan` visible si `estAutorise(role, "billets", "ecriture")` (L125, L165-L169). Aussi dans palette (L146-L148).
- Notifications : `/notifications` toujours visible (L170-L173) + palette (L149).
- Artiste : nav dédiée `SECTIONS_ARTISTE` = `/mes-evenements`, `/mes-paiements`, `/mes-documents` (L115-L119).

Palette commande (Ctrl/Cmd+K) : `src/components/palette-commande.tsx` — reprend les items déjà filtrés + Scan + Notifications. Bon point (recherche globale, découverte clavier).

### 1.3 Matrice rôle × module × couverture UI (cartographie demandée)

Légende : **N** = visible en nav + page existe ; **P** = page existe sans entrée nav (orpheline / sous-page) ; **A** = aucun écran dédié identifié (MATRICE/API seulement) ; **-** = hors périmètre rôle (deny) ; **R** = registre seul ; **C** = conteneur client seul ; **⚠** = incohérence.

| Module / route (table MATRICE) | admin | gestionnaire | mc | artiste | pilotage | editeur | Note |
|---|---:|---:|---:|---:|---:|---:|---|
| `/pilotage` (tableauBord) | N | N | - | - | N | - | |
| `/evenements` (evenements) | N | N | N | - | N | - | filtre archives/retard présent |
| `/lieux` (lieux) | N | N | N | - | - | - | |
| `/artistes` (artistes) | N | N | - | - | - | - | |
| `/contacts` (contacts) | N | N | - | - | - | - | |
| `/billets` (billets) | N | N | N | - | N | - | liste sans état vide/filtre |
| `/paiements` (paiements) | N | N | - | - | N | - | |
| `/mouvements` (mouvements) | N | N | - | - | N | - | |
| `/export-fec` (mouvements) | N | N | - | - | N | - | même droit que mouvements |
| `/echeances` (echeances) | N | N | N | - | N | - | |
| `/financements` (financements) | N | N | - | - | N | - | |
| `/adherents` (adherents) | N | N | - | - | N | - | |
| `/cotisations` (cotisations) | N | N | - | - | N | - | |
| `/dons` (dons) | N | N | - | - | N | - | |
| `/releves-bancaires` (relevesBancaires) | N | N | - | - | N | - | |
| `/budget` (budget) | N | N | N | - | N | - | |
| `/parametres-financiers` (parametresFinanciers) | N | N | - | - | N | - | |
| `/materiel` (materiel) | N | N | N | - | - | - | |
| `/echanges` (echanges) | N | N | - | - | - | - | |
| `/consentements` (consentements) | N | N | - | - | - | - | |
| `/utilisateurs` (utilisateurs) | N | - | - | - | - | - | |
| `/pages-publiques` (pagesPubliques) | N | N | - | - | - | - | |
| `/parametres-vitrine` (vitrineInformations) | N | N | - | - | - | - | |
| `/questionnaires` (questionnaires) | N | N | N | - | N | - | |
| `/documents` (documents) | N | N | - | - | - | - | |
| `/whatsapp-groupes` (whatsappGroupes) | N | - | - | - | - | - | |
| `/prospection` (campagnesProspection) | N | N | - | - | N | - | |
| `/parametres-prospection` (connecteursProspection) | N | - | - | - | - | - | |
| `/erreurs` (erreursApplication) | - | - | - | - | - | N | admin/gestionnaire/mc/pilotage ont **écriture seule** (pas lecture) : lien nav masqué, comportement voulu mais peu découvrable pour admin |
| `/retours-utilisateurs` (demandesAmelioration) | - | - | - | - | - | N | idem écriture seule pour rôles clients |
| `/sav` (tickets, registre) | N | N | - | - | - | N | R |
| `/support` (tickets, client) | N | N | - | - | - | N | C |
| `/modules` (modules, modération) | N | - | - | - | - | - | R |
| `/modules-actifs` (abonnementsModules) | N⚠ | N⚠ | **N⚠** | **N⚠** | N⚠ | **N⚠** | C ; nav affiche le lien à TOUS les rôles sur conteneur client (L130/L141) mais la page redirige si pas `abonnementsModules:lecture` (`modules-actifs/page.tsx` L24-L29). **Incohérence rôle/nav** pour mc, artiste, editeur. |
| `/parametres-api` (clesApi) | N | - | - | - | - | - | C |
| `/billets/scan` (billets écriture) | N | N | - | - | - | - | condition écriture correcte |
| `/notifications` (chatterMentions) | N | N | N | N | N | N | toujours affiché ; pas de garde de droit explicite dans nav (ouvert à tous connectés) |
| `/mes-evenements` (scopé artiste) | - | - | - | N | - | - | nav artiste dédiée |
| `/mes-paiements` (scopé artiste) | - | - | - | N | - | - | |
| `/mes-documents` (scopé artiste) | - | - | - | N | - | - | |
| `/communaute/*` (registre, contributions) | P | P | P | P | P | P | **Aucune entrée nav** ; sous-pages : /communaute, /connexion, /inscription, /mes-contributions, /moderation, /nouveau, /[id] |
| `/store/*` (registre, modules store) | P | P | P | P | P | P | **Aucune entrée nav** ; /store, /store/[slug], /store/[slug]/signaler, /store/panier, /store/proposer, /store/charte |
| `/vitrine*`, `/widget`, `/repondre/[id]` | Public | Public | Public | Public | Public | Public | pages publiques (hors nav ERP) |
| `/login`, `/confidentialite`, `/mentions-legales` | Public | Public | Public | Public | Public | Public | |

**Tables MATRICE sans écran dédié identifié (trou couverture UI / API-only probable)** : `diffusion` (embarqué événements ?), `diffusionPlateformes`, `commandes`, `abonnements` (droits admin/editeur/gestionnaire/pilotage), `comptesComptables` (admin/gestionnaire/pilotage/editeur), `ecrituresComptables` (admin/gestionnaire/pilotage/editeur), `journalIa` (admin/editeur), `parametresEntite` (admin), `tauxTva` (admin), `importsSoldeOuverture` (admin), `webhooksAbonnements` (admin), `copiloteIa` (admin lecture/écriture, gestionnaire/pilotage lecture), `chatterMentions` (utilisé via notifications, pas d'écran de gestion), `modulesSignalements` (admin/gestionnaire/mc/pilotage), `abonnementsModules` (pas d'écran admin dédié hors /modules-actifs côté client), `lignesCommandeModules`, `messagesProspection`. *À confirmer métier : certaines peuvent être volontairement API-only/embarquées.*

### 1.4 Profondeur de navigation (clics depuis accueil)

- Niveau 0 : `/` (accueil). Nav globale visible si connecté (layout L50).
- Niveau 1 (1 clic) : tous les items de nav + `/notifications` + `/billets/scan`.
- Niveau 2 (2 clics) : pages `nouveau`, `[id]`, `/communaute/*` sous-pages, `/store/*` sous-pages, `/vitrine/informations`, `/vitrine/evenements`.
- Niveau 3 (3 clics) : `/questionnaires/[id]/statistiques`, `/store/[slug]/signaler`.
- **Non atteignables depuis la nav/accueil** (0 chemin nav) : `/communaute/*` (7 pages) et `/store/*` (6 pages) — aucun lien dans `barre-navigation.tsx`, `page.tsx` accueil, ni composants globaux (recherche `rg href="/communaute|/store"` = aucun résultat).

### 1.5 États UI / robustesse de navigation

- `loading.tsx` : **0** (aucun squelette de chargement route-level).
- `error.tsx` : **1 global** (`src/app/error.tsx`) — capture Sentry + bouton « Réessayer ». Pas d'error boundary par module.
- `not-found.tsx` : **1 global** (`src/app/not-found.tsx`) — lien retour accueil.
- **États vides (échantillon / heuristique)** : 27 pages (hors pages dynamiques évidentes) sans occurrence `Aucun/aucun/vide` détectée (heuristique `rg`) ; parmi elles des **listes** concernées : `artistes`, `billets`, `cotisations`, `dons`, `echanges`, `echeances`, `financements`, `lieux`, `materiel`, `modules`, `mouvements`, `notifications`, `pages-publiques`, `prospection`, `releves-bancaires`, `retours-utilisateurs`, `utilisateurs` (les autres sont formulaires/paramètres/login/home/légales/widget). Ex. preuve : `src/app/billets/page.tsx` rend un `<tbody>` vide sans message (L52-L65) et n'a ni filtre ni recherche. `evenements` a bien des états vides (L71-L76) et filtres (archives/retard). `contacts` a un état vide (L50). `sav` a un état vide (L73).

### 1.6 Filtres / recherche / tri (échantillon tableaux majeurs)

| Liste | Filtre/recherche/tri | Preuve |
|---|---|---|
| Événements | Filtres `archives` + `diffusion=retard` (liens) | `src/app/evenements/page.tsx` L33-L90 |
| Billets | Aucun filtre/recherche/tri/pagination visible | `src/app/billets/page.tsx` (63 lignes, table simple) |
| Contacts | Aucun filtre/recherche visible | `src/app/contacts/page.tsx` (état vide présent) |
| SAV (tickets registre) | Aucun filtre/statut/priorité | `src/app/sav/page.tsx` |
| Artistes | Aucun filtre/recherche visible | `src/app/artistes/page.tsx` (pas d'état vide détecté) |
| Global | Palette Cmd/Ctrl+K (navigation sections) | `src/components/palette-commande.tsx` (recherche de destination, pas de recherche de données) |

### 1.7 Responsive / mobile / R22

- Nav : `nav.barre-navigation ul` en `flex` + `flex-wrap` (`globals.css` L137-L146), pas de `@media` queries dans `globals.css` (aucune occurrence), pas de hamburger/drawer, pas de collapse. Avec ~30 items admin, la nav wrappe en plusieurs lignes (hauteur importante, bruit visuel mobile).
- Palette Cmd/Ctrl+K : utile desktop ; peu découvrable mobile (pas de bouton visible).
- Raccourcis `G+Touche` (charte R22 §1.2) : **non observés** dans la nav (aucun handler). La charte cite `useHotkeys` dans `barre-navigation.tsx` — le code actuel n'en contient pas.
- Actions groupées listes (R22 §1.2) : non observées sur l'échantillon (billets/contacts/sav).
- Modales d'édition rapide (R22 §1.3) : non auditées exhaustivement (hors focus nav) ; la charte les cite comme pattern cible.
- Validation inline formulaires (R22 §1.1/§4) : non auditée en profondeur ici ; à traiter en audit formulaires dédié.
- Charge cognitive nav (Hick, R22 §3) : **élevée** — menu plat, 29 sections + items conditionnels, aucune catégorie/repli.

---

## 2) ANALYZE — Constats (P0→P3)

### Comptage

- **P0** : 1
- **P1** : 6
- **P2** : 7
- **P3** : 4
- **Total** : 18 constats

### Top 5 P0

1. **[P0][NAV-01] Incohérence rôle/nav : lien « Modules » affiché à des rôles sans droit d'accès (redirection en boucle UX).** Preuve : `src/components/barre-navigation.tsx` L130 et L141 ajoutent `SECTION_MODULES_ACTIFS` sans filtre `estAutorise` (conteneur client) ; `src/app/modules-actifs/page.tsx` L24-L29 redirige `/` si rôle sans `abonnementsModules:lecture`. Impact : mc/artiste/editeur (et tout rôle non autorisé) voient un item de menu qui les renvoie à l'accueil (item « mortel » fonctionnel / impersonation de capacité). Correctif 1 ligne : filtrer l'ajout nav par `estAutorise(role as Role, "abonnementsModules", "lecture")`.

*(Aucun autre P0 cassure de lien mort/404 détecté sur les hrefs de nav statiques — tous les hrefs nav pointent vers des pages existantes.)*

### Constats détaillés

| ID | Prio | Constat | Preuve (fichier:ligne) | Impact | Correctif proposé (1 ligne, 1 fichier/agent) |
|---|---|---|---|---|---|
| NAV-01 | P0 | Lien nav « Modules » affiché sans garde de rôle sur conteneur client | `src/components/barre-navigation.tsx`:130,141 ; `src/app/modules-actifs/page.tsx`:24-29 | Rôles mc/artiste/editeur cliquent → redirect `/` ; confiance/nav cassée | `barre-navigation.tsx` : n'ajouter `SECTION_MODULES_ACTIFS` que si `estAutorise(role as Role, "abonnementsModules", "lecture")`. |
| NAV-02 | P1 | Sections `/communaute/*` (7 pages) orphelines : aucun lien nav/home/composant | `src/app/communaute/page.tsx` existe ; `rg href="/communaute" src/app src/components` = 0 résultat | Fonctionnalité communauté non découvrable (0 chemin depuis ERP) | `barre-navigation.tsx` : ajouter entrée conditionnelle registre (rôle/droit à définir) vers `/communaute`. |
| NAV-03 | P1 | Sections `/store/*` (6 pages) orphelines : aucun lien nav/home/composant | `src/app/store/page.tsx` existe ; `rg href="/store" src/app src/components` = 0 résultat | Store non découvrable depuis l'ERP/auth shell | `barre-navigation.tsx` ou `modules-actifs/page.tsx` : ajouter lien explicite « Store de modules » (selon périmètre registre/client). |
| NAV-04 | P1 | Menu plat 30+ items sans groupement (Loi de Hick / surcharge) | `src/components/barre-navigation.tsx`:9-79,154-177 ; `globals.css`:137-146 | Charge cognitive élevée, scan visuel lent, mobile inutilisable | `barre-navigation.tsx` : regrouper en catégories repliables (Programmation/Finance/Relations/Contenu/Admin). |
| NAV-05 | P1 | Aucune indication de localisation courante (`aria-current`, style actif) | `src/components/barre-navigation.tsx`:159-173 (liens sans état actif) | Utilisateur perd « où je suis » (NN/g #5) | `barre-navigation.tsx` : marquer le lien actif via `usePathname()` + `aria-current="page"`. |
| NAV-06 | P1 | Nombreuses listes sans état vide explicite (27 pages sans `Aucun/vide` dont ~17 listes) | ex. `src/app/billets/page.tsx`:52-65 ; `src/app/artistes/page.tsx` ; `src/app/mouvements/page.tsx` | Tableau vide ambigu (chargement ? erreur ? aucune donnée) | chaque `*/page.tsx` liste : ajouter rendu `liste.length === 0` avec message + CTA (1 fichier/agent). |
| NAV-07 | P1 | Absence totale de `loading.tsx` (0 fichier) | recherche `loading.tsx` = 0 | Pas de feedback chargement route-level ; blanc perçu sur navigation lente | ajouter `src/app/loading.tsx` (global) puis loading par module critique (1 fichier/agent). |
| NAV-08 | P2 | Aucun menu mobile/hamburger/drawer ; nav = flex-wrap géant | `src/components/barre-navigation.tsx`:153-178 ; `src/app/globals.css`:137-162 ; 0 `@media` | UX mobile dégradée (barre très haute) ; contredit NN/g (hamburger adapté petit écran) | `barre-navigation.tsx` + `globals.css` : nav responsive (drawer < breakpoint). |
| NAV-09 | P2 | Pas de raccourcis clavier `G+Touche` malgré charte R22 | `src/components/barre-navigation.tsx` (aucun `useHotkeys`/keydown G+) ; charte §1.2 | Parcours clavier non optimisé (Happy Path) | `barre-navigation.tsx` : ajouter handler `G+E/B/...` documenté. |
| NAV-10 | P2 | Palette Cmd+K sans affordance visible (découvrabilité) | `src/components/palette-commande.tsx`:34-43 (rend `null` si fermée) | Fonction utile mais cachée, surtout mobile | `barre-navigation.tsx` : bouton « Rechercher (Ctrl+K) » visible. |
| NAV-11 | P2 | Tables majeures sans filtre/recherche/tri/pagination (billets, contacts, SAV, etc.) | `src/app/billets/page.tsx` ; `src/app/sav/page.tsx` ; `src/app/contacts/page.tsx` | Scalabilité/listes longues inutilisables ; retard sur événements qui a déjà des filtres | `billets/page.tsx` (puis autres) : ajouter filtre/recherche serveur simple (1 fichier/agent). |
| NAV-12 | P2 | Libellé « Modules » ambigu (modules-actifs client) vs « Store (modération) » vs `/store` | `src/components/barre-navigation.tsx`:95,102 | Confusion sémantique entre souscription client, modération registre, catalogue store | `barre-navigation.tsx` : renommer « Modules » → « Mes modules » / « Modules souscrits ». |
| NAV-13 | P2 | Accueil statique non role-aware, pas de raccourcis métier | `src/app/page.tsx`:1-12 (« Utilisez le menu ci-dessus... ») | 1 écran sans valeur d'orientation/action ; opportunité dashboard d'entrée | `src/app/page.tsx` : CTA/raccourcis par rôle (top tâches). |
| NAV-14 | P2 | Tables MATRICE avec droits mais sans écran UI dédié (trous couverture) | `src/lib/autorisation.ts` : `abonnements, comptesComptables, ecrituresComptables, journalIa, parametresEntite, tauxTva, importsSoldeOuverture, webhooksAbonnements, copiloteIa, modulesSignalements, abonnementsModules(registre), lignesCommandeModules, messagesProspection, commandes, diffusionPlateformes` — aucune route `src/app` correspondante | Capacités API/gouvernance invisibles (ex. admin ne voit pas journal IA / webhooks / setup wizard) | backlog produit : créer écrans ou lier depuis paramètres (prioriser admin : journalIa, webhooks, entité/TVA). |
| NAV-15 | P3 | `notifications` toujours affiché sans filtre rôle nav explicite | `src/components/barre-navigation.tsx`:170-173 | Mineur (page peut se garder elle-même) ; incohérence de pattern avec le reste | `barre-navigation.tsx` : aligner sur pattern (ou documenter exception « tout connecté »). |
| NAV-16 | P3 | Pas de breadcrumb / fil d'Ariane sur pages profondes | routes `[id]`, `nouveau`, `statistiques` (ex. `questionnaires/[id]/statistiques`) | Orientation retour perfectible au-delà de 2 niveaux | composant breadcrumb partagé (1 nouveau composant + adoption progressive). |
| NAV-17 | P3 | Libellé accueil nav « MIDAS ERP » pointe `/` mais n'indique pas « Accueil » | `src/components/barre-navigation.tsx`:157-158 | Mineur ; acceptable branding mais moins explicite | `barre-navigation.tsx` : ajouter `aria-label="Accueil"` ou libellé secondaire. |
| NAV-18 | P3 | Texte/encodage mojibake visible dans certains fichiers UI (ex. erreurs/not-found/labels) | `src/app/error.tsx`:18, `src/app/not-found.tsx`:7, `src/app/billets/page.tsx`:45 | Qualité perçue ; peut masquer des accents FR | passe encodage UTF-8 sur fichiers signalés (1 fichier/agent). |

---

## 3) FIX (documentation) — Backlog correctifs (1 fichier/agent)

> Règle : 1 fichier = 1 agent max. Ordre conseillé : P0 → P1 sécurité/cohérence nav → P1 états → P2 structure.

| Lot | Priorité | Fichier cible (unique) | Action atomique | Agent suggéré |
|---|---:|---|---|---|
| B01 | P0 | `src/components/barre-navigation.tsx` | Gater `SECTION_MODULES_ACTIFS` sur `abonnementsModules:lecture` | ui-next |
| B02 | P1 | `src/components/barre-navigation.tsx` | Ajouter indicateur actif `aria-current` + style | ui-next |
| B03 | P1 | `src/components/barre-navigation.tsx` | Ajouter lien entrée Communauté (registre, garde rôle à confirmer) | ui-next |
| B04 | P1 | `src/components/barre-navigation.tsx` | Ajouter lien Store / clarifier « Mes modules » | ui-next |
| B05 | P1 | `src/app/loading.tsx` | Créer loading global (squelette) | ui-next |
| B06 | P1 | `src/app/billets/page.tsx` | État vide explicite + CTA « Nouveau billet » | ui-next |
| B07 | P1 | `src/app/artistes/page.tsx` | État vide explicite | ui-next |
| B08 | P1 | `src/app/mouvements/page.tsx` | État vide explicite | ui-next |
| B09 | P2 | `src/components/barre-navigation.tsx` | Regroupement catégories (menus/sections repliables) | ui-next (+ architect si design) |
| B10 | P2 | `src/app/globals.css` | Styles nav responsive (drawer mobile) | ui-next |
| B11 | P2 | `src/components/barre-navigation.tsx` | Bouton visible ouverture palette Ctrl+K | ui-next |
| B12 | P2 | `src/app/billets/page.tsx` | Filtre/recherche (pattern événements) | ui-next |
| B13 | P2 | `src/app/page.tsx` | Accueil role-aware (raccourcis top tâches) | ui-next |
| B14 | P2 | `docs/backlog-navigation.md` (à créer par décision) | Spécifier écrans manquants MATRICE (journalIa/webhooks/entité) | architect |

*Note : B02/B03/B04/B09/B11 touchent le même fichier `barre-navigation.tsx` — à sérialiser (1 agent à la fois) ou regrouper en un seul lot atomique.*

---

## 4) VERIFY / R19

- **Vérification statique** : cartographie basée sur code source réel (barre-navigation, MATRICE, 107 pages, 0 loading, 1 error, 1 not-found, grep liens). Pas d'exécution runtime/build (audit read-only).
- **R19 recherche en ligne** : effectuée (14 sources) — voir `docs/rsi-recherches/21-rsi12b-navigation.md`. Sources principales : NN/g menu checklist + empty states, Oracle Fusion nav, Microsoft Power Apps/Dynamics/Windows nav, ERP-W, Humbleteam, NG One, ORKA, Intuit.
- **Limites** : pas de test navigateur mobile réel ; conformité R22 formulaires non auditée champ-par-champ (hors scope nav/IA) ; certaines tables MATRICE sans UI peuvent être volontaires (API-only) — marquées « à confirmer ».

---

## 5) Score /100

| Sous-score | Score | Justification |
|---|---:|---|
| Complétude cartographie | 92/100 | 107 pages, nav, MATRICE, états, orphelins, liens, conditions conteneur/registre cartographiés. Limite : pas de runtime. |
| Profondeur (≤3 clics) | 78/100 | Parcours nav principaux à 1-2 clics, max 3 observé ; mais /communaute et /store inatteignables depuis nav (0 chemin). |
| Cohérence (libellés/structure) | 58/100 | FR globalement cohérent ; mais menu plat surchargé, pas d'état actif, libellé « Modules » ambigu, dualité registre/client peu explicitée. |
| États (loading/empty/error/not-found) | 52/100 | 1 error + 1 not-found globaux OK ; 0 loading ; ~17 listes sans état vide explicite ; pas d'error boundary par module. |
| R22 (Hick, Happy Path, validation) | 46/100 | Palette Cmd+K présente (+) ; scan raccourci nav (+) ; mais pas de G+Touche, pas d'actions groupées observées, surcharge nav (Hick violé), pas d'affordance palette. |
| Mobile / responsive nav | 40/100 | `flex-wrap` uniquement, aucun `@media`, aucun hamburger/drawer ; 30+ items = nav très haute sur mobile. |

**Score global (moyenne pondérée)** : **61/100**.  
*Pondération : cartographie 15%, profondeur 15%, cohérence 20%, états 20%, R22 15%, mobile 15%.*

---

## 6) Rapport opérateur (synthèse)

- **Score** : 61/100.
- **Constats** : P0=1, P1=6, P2=7, P3=4 (total 18).
- **Top 5 P0** : (1 seul P0) NAV-01 — lien « Modules » affiché aux rôles sans `abonnementsModules:lecture` sur conteneur client (`barre-navigation.tsx`:130,141) alors que la page redirige (`modules-actifs/page.tsx`:24-29).
- **Matrice (résumé)** : couverture nav solide pour admin/gestionnaire/pilotage sur modules cœur ; mc limité aux modules opérationnels ; artiste isolé sur 3 écrans dédiés ; editeur limité à erreurs/retours/tickets (+ trous UI sur journalIa/abonnements/comptabilité). **Trous majeurs** : /communaute et /store orphelins (aucune entrée nav) ; 16 tables MATRICE sans écran dédié identifié (dont journalIa, webhooks, entité/TVA, comptes/écritures comptables).
- **Anomalies** : aucun lien mort détecté dans la nav ; incohérence rôle/nav sur « Modules actifs » ; 0 loading.tsx ; nombreux états vides manquants ; mojibake accents sur quelques pages.
- **ETA** : `ETA_decl=[30,45] min`, `reel=R` (à renseigner au commit final), `écart=%` (E7).

*Fin du rapport RSI12b.*