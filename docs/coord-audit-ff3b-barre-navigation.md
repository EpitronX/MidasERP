# Audit P1 (lecture seule) — `src/components/barre-navigation.tsx`

Réf. coordination : `ff3b` — mené en **lecture seule**, aucun correctif appliqué.

## Périmètre

- **Fichier audité** : `src/components/barre-navigation.tsx` (182 lignes, intégralement lu).
  Aucun fichier de test associé n'existe (`src/**/*barre-navigation*` → 1 seul résultat : le composant lui-même).
- **Contexte lu** (lecture seule) : `src/app/layout.tsx`, `src/lib/autorisation.ts` (MATRICE + `estAutorise`),
  `src/proxy.ts`, `src/lib/rbac-middleware.ts`, `src/lib/rls.ts`, `src/lib/communaute-auth.ts`,
  `src/lib/auth.ts` (lecture ciblée des lignes 14–45 pour le type `RoleSession` uniquement, sans audit du fichier),
  `src/components/palette-commande.tsx` (en-tête + contrat d'interface), ainsi que les **pages/routes visées par la
  navigation** via grep (vérification de la présence d'un contrôle serveur, sans analyse des modules exclus).
- **Mémoire au lancement** : `FreePhysicalMemory = 8 311 296 KB` (~7,9 Go) — largement suffisant.
- **Zones non auditées** (confiées à d'autres audits) : contacts, documents, prospection, support, webhooks,
  vitrine, finance lot 25, `src/lib/auth.ts`, `store/panier/commander`. Les mentions qui suivent sur ces modules se
  limitent au **mapping navigation ↔ MATRICE**, sans jugement sur l'intérieur de la page.
- **Règle de référence** : le contrôle serveur (`verifierDroit` / `estAutorise`) fait foi ; l'affichage dans la barre
  n'est qu'un confort. Deux conséquences vérifiées : (a) une entrée affichée mais interdite doit être refusée côté
  serveur, (b) une entrée masquée ne doit pas rendre accessible une page autrement protégée… et inversement.

## Constats

### P1

**P1-1 — Le filtrage de la barre est le seul contrôle effectif derrière la majorité des pages cibles (contournement
du RBAC au niveau des Server Components).**
`src/components/barre-navigation.tsx:126-142` (filtre `estAutorise`) · `src/proxy.ts:84-91` ·
`src/lib/rbac-middleware.ts:17-46` · exemples `src/app/utilisateurs/page.tsx:8-19`, `src/app/artistes/page.tsx:7-8`,
`src/app/evenements/page.tsx:25-29`

- **Justification** : `proxy` n'exige qu'une **session valide** pour toute page non publique (`proxy.ts:84-91`) et le
  filet RBAC centralisé ne s'applique qu'aux chemins `/api/*` (`proxy.ts:96-99`, table de correspondance limitée aux
  29 préfixes de `rbac-middleware.ts:17-46`). Or les pages listées interrogent `db` **directement, côté serveur, sans
  vérification de rôle** : sur les 4 pages de modules qui vérifient réellement un rôle, on ne trouve que
  `pilotage/page.tsx:72-77`, `parametres-financiers/page.tsx:15-19`, `erreurs/page.tsx:19-21`,
  `retours-utilisateurs/page.tsx:19-21`. `src/db/index.ts:35-39` est un simple proxy Drizzle, sans aucun scoping par
  rôle (le scoping RL applicatif de `rls.ts` n'est pas appliqué dans ces pages).
  Conséquence concrète : `utilisateurs` est réservé à l'administrateur dans la MATRICE
  (`autorisation.ts:119-121`, « données sensibles ») et la barre masque le lien, mais **tout rôle connecté ouvre
  `/utilisateurs` par URL et reçoit la table nom + e-mail + rôle + actif** (`utilisateurs/page.tsx:9-45`) ; de même
  `/artistes` (MATRICE admin/gestionnaire, `autorisation.ts:40-43`) est lisible par `mc`, `pilotage`, `artiste`.
  La promesse architecturale (« le contrôle d'autorisation serveur fait foi ») n'est donc tenue que sur les routes
  API ; la barre donne une **fausse sécurité** : elle protège l'œil, pas la donnée.
- **Recommandation** : introduire un garde commun de page fondé sur la MATRICE (ex. `exigerDroitPage(session,
  "tableauBord", "lecture")` → `redirect("/")`), ou étendre `proxy` aux préfixes de **pages** (les tables existent
  déjà dans `PREFIXES_RBAC`). Traitement à orchestrer côté audit des pages (hors périmètre de correction de cet
  audit) ; la barre, elle, est correcte.

### P2

**P2-1 — Incohérence `/sav` (équipe MIDAS) vs MATRICE `tickets` : le rôle `editeur` ne voit jamais le SAV.**
`src/components/barre-navigation.tsx:81-89` · `src/lib/autorisation.ts:171-178`

- **Justification** : le commentaire de la barre présente `/sav` (registre central) comme « la vue tous clients
  confondus de l'équipe MIDAS », or `editeur` **est** l'équipe MIDAS (AGENTS.md) et la MATRICE `tickets` n'accorde
  `lecture` qu'à `administrateur` et `gestionnaire` → `estAutorise("editeur","tickets","lecture") === false` → lien
  absent pour `editeur`. Soit la MATRICE est incomplète (MIDAS ne peut pas traiter le SAV depuis son propre rôle), soit
  le commentaire de la barre est faux.
- **Recommandation** : trancher — ajouter `editeur: ["lecture"]` sur `tickets` si l'intention est bonne, sinon
  corriger le commentaire des lignes 81–84. Ajouter un test `estAutorise("editeur","tickets","lecture")` qui fige la
  décision.

**P2-2 — Duplication du mapping rôle→page en dehors de la MATRICE (dérive silencieuse possible).**
`src/app/pilotage/page.tsx:74` · `src/app/parametres-financiers/page.tsx:17` · `src/app/erreurs/page.tsx:20` ·
`src/app/retours-utilisateurs/page.tsx:20`

- **Justification** : ces pages rejouent la MATRICE sous forme de littéraux
  (`["administrateur","gestionnaire","pilotage"].includes(...)`, `role !== "editeur"`), alors que la barre, elle,
  lit `estAutorise` (`barre-navigation.tsx:138-140`). Aujourd'hui les deux listes coïncident ; si la MATRICE change,
  la barre et la page divergeront : lien affiché mais refusé (ou l'inverse, cas le plus grave vu le constat P1-1).
- **Recommandation** : remplacer ces littéraux par `estAutorise(session.role, "tableauBord"/"parametresFinanciers",
  "lecture")` et `estAutorise(session.role, "erreursApplication"/"demandesAmelioration", "lecture")` — un seul point
  de vérité, déjà exporté et testé.

### P3

**P3-1 — Typage faible : prop `role: string` + casts `as Role`.**
`src/components/barre-navigation.tsx:121,125,139`

- **Justification** : le composant reçoit une `string` brute et la force en `Role` deux fois. Le résultat actuel est
  fail-closed (`MATRICE[table]?.[role] ?? false`, `autorisation.ts:278`), mais le cast masque une divergence réelle
  possible : `RoleSession` (`auth.ts:16-27`) contient `contributeur` et `moderateur`, **absents** de `Role`
  (`autorisation.ts:5-6`). Un jour, une session portant l'un de ces rôles dans le cookie `session` passerait le cast
  sans erreur de compilation.
- **Recommandation** : typer la prop en `Role` (layout passe déjà `session.role`), ou accepter `RoleSession` + garde
  `estRole()` (le helper existe déjà dans `rbac-middleware.ts:69-71`) ; supprimer les deux casts.

**P3-2 — Branche artiste hardcodée qui contourne la MATRICE.**
`src/components/barre-navigation.tsx:115-119,127-131`

- **Justification** : `role === "artiste"` sélectionne `SECTIONS_ARTISTE`, qui n'a **pas de champ `table`** : le
  libre-service artiste n'est donc pas dérivable de `estAutorise` et n'est pas couvert par la logique de filtrage.
  Correct aujourd'hui (l'artiste n'a aucun droit table-wide, accès scopé `/api/moi/*`), mais si un droit est un jour
  accordé à `artiste` dans la MATRICE, la barre ne l'affichera pas — dérive invisible.
- **Recommandation** : documenter la règle en test (ou ajouter un tableau `table` optionnel aux sections artiste et
  les faire passer dans le même filtre avec une clause « ou rôle artiste »).

**P3-3 — `process.env.CLIENT_ID` lu dans le composant : correct aujourd'hui, fragile demain.**
`src/components/barre-navigation.tsx:122` (+ `85-97`, `135-137`)

- **Justification** : ça fonctionne parce que le composant est un Server Component (aucune directive `"use client"`,
  monté depuis `layout.tsx:49`) — l'env est résolue côté serveur, aucun risque d'hydration. Mais si quelqu'un ajoute
  `"use client"` en tête du fichier (ou importe `SECTIONS` depuis un client), `process.env.CLIENT_ID` devient
  `undefined` côté navigateur : la barre basculerait **silencieusement** en mode registre (`/sav` + Store modération
  au lieu de `/support` + `/modules-actifs` + `/parametres-api`).
- **Recommandation** : passer `estConteneurClient` en prop depuis `layout.tsx`, ou centraliser la lecture dans un
  helper serveur (`src/lib/deploiement.ts`) qui fera échouer explicitement si la config est ambiguë.

**P3-4 — Aucun test du filtrage de navigation.**
`src/components/barre-navigation.tsx` (aucun `*.test.ts` associé) · `src/lib/autorisation.test.ts` (seul `estAutorise`
testé)

- **Justification** : le mapping rôle→entrées est une règle de sécurité affichée ; le pattern du projet est de
  tester des fonctions pures de `src/lib/`. Ici la logique est enfouie dans le JSX : impossible de vérifier en test
  que `mc` ne voit pas `/contacts`, que `pilotage` ne voit pas `/utilisateurs`, ou que `editeur` ne voit que
  erreurs/retours.
- **Recommandation** : extraire `construireSections(role: Role, estConteneurClient: boolean)` dans `src/lib/` et
  ajouter une table de cas role→hrefs attendus (une dizaine de assertions).

**P3-5 — Accessibilité : pas d'`aria-current` sur la section active.**
`src/components/barre-navigation.tsx:154-178`

- **Justification** : le `<nav aria-label>` et la sémantique `<ul>/<li>` sont corrects, mais aucun lien ne porte
  `aria-current="page"` : un lecteur d'écran ne peut pas situer la page courante. Secondaire.
- **Recommandation** : comparer `pathname` (via un petit composant serveur utilisant `headers()`) et poser
  `aria-current` — sans basculer le composant en client.

**P3-6 — Sur-restriction serveur côté billets, incohérente avec la « vue globale » déclarée par `rls.ts`.**
`src/app/api/billets/[id]/route.ts:16-17,69-72,116-120` · `src/lib/rls.ts:15-18`

- **Justification** : ces routes traitent uniquement `administrateur`/`gestionnaire` comme vue globale et appliquent
  un contrôle par ligne (`responsableId`) à tous les autres, alors que `rls.ts:15-18` déclare `pilotage` et `editeur`
  en vue globale non filtrée, et que la MATRICE accorde `pilotage: ["lecture"]` sur `billets` (`autorisation.ts:48-53`).
  Résultat : la barre **affiche** `/billets` à `pilotage`, mais l'ouverture d'un billet individuel peut lui renvoyer
  403 — un « lien visible mais refusé », exactement le cas que l'architecture veut éviter.
- **Recommandation** : dériver le test de vue globale de `rls.ts` (`vueGlobale(role)` exporté) au lieu de la paire
  admin/gestionnaire en dur.

### Info

**Info-1 — `/export-fec` mappée sur la table `mouvements`.** `src/components/barre-navigation.tsx:18`
Cohérent avec `rbac-middleware.ts:30` (`/api/export-fec` → `mouvements`) : le choix est double et juste. À revoir
seulement si une table `exportFec` dédiée apparaît (les deux devront bouger ensemble).

**Info-2 — `SECTION_MODULES_ACTIFS` ouverte à tout rôle connecté.** `src/components/barre-navigation.tsx:99-102,130,141`
Intention documentée (« pas de droit table-wide dédié ») et cohérente avec l'absence de garde sur
`/modules-actifs` (interroge le registre via `modules-client`). La liste des modules souscrits est donc visible de
tout utilisateur connecté sur le conteneur client — non sensible a priori (nom + statut), mais à confirmer avec
l'audit store/licence.

**Info-3 — Deux unions de rôles parallèles sans contrainte de synchronisation.**
`src/lib/autorisation.ts:5-6` (`Role`) vs `src/lib/auth.ts:16-27` (`RoleSession`, inclut `contributeur`,
`moderateur`)
Aucun lien de type entre elles ; les casts `as Role` (barre, `autorisation.ts:297`, routes API) absorberaient une
divergence au lieu de la faire échouer au `tsc`. Noté ici car c'est la racine du P3-1.

**Info-4 — Commentaire MATRICE incohérent avec les droits accordés.** `src/lib/autorisation.ts:225`
« pilotage en lecture seule **comme pour echanges/contacts** » alors que `echanges` (`:109-112`) et `contacts`
(`:44-47`) n'accordent **aucun** droit à `pilotage`. La barre suit la MATRICE (masque `/echanges` et `/contacts`
pour `pilotage`) : c'est le commentaire qui est faux, pas le composant.

**Info-5 — Entrée « Notifications » hors du mécanisme de filtrage.** `src/components/barre-navigation.tsx:149,169-173`
Visible pour tous les rôles, y compris inconnus. Cohérent aujourd'hui avec `chatterMentions`
(`autorisation.ts:144-149`, `lecture` pour les 6 rôles) : la page est de toute façon scopée à l'utilisateur. Si ce
droit est un jour retiré à un rôle, la barre, elle, continuera d'afficher le lien (pas de champ `table`).

**Info-6 — Dépendance de configuration à `CLIENT_ID`.** `src/components/barre-navigation.tsx:85-97,135-137`
Un conteneur client dont `CLIENT_ID` serait absent bascule en « mode registre » : affiche `/sav` et Store
modération, masque `/support`, `/modules-actifs`, `/parametres-api`. Aucune validation de cohérence (ex. présence de
`REGISTRE_URL`). Risque de déploiement, pas de sécurité.

**Info-7 — Aucune donnée de rôle n'est exposée au bundle client.** `src/components/barre-navigation.tsx` ·
`src/components/palette-commande.tsx:9-13`
Le composant est serveur : seuls les hrefs/libellés **autorisés** atteignent le HTML et le payload RSC transmis à
`PaletteCommande` (qui déclare explicitement profiter du filtrage amont). Aucun `useState`/`useEffect` ici → pas de
mismatch d'hydration. Vérifié : les trois enfants (`badge-mentions`, `bouton-deconnexion`, `palette-commande`) sont
bien `"use client"` mais ne reçoivent que des données filtrées.

## Points forts

1. **Un seul point de vérité pour les sections standard** : le filtre passe par `estAutorise` (MATRICE)
   (`barre-navigation.tsx:138-140`) — aucune liste de rôles dupliquée dans le composant pour les ~30 entrées.
2. **Fail-closed avéré** : rôle absent de la MATRICE → `MATRICE[table]?.[role] ?? false` (`autorisation.ts:278`) →
   zéro section standard ; la branche filtre est prise pour tout ce qui n'est pas `artiste`. Le cas « inconnu »
   n'affiche rien (hors Notifications et Modules, volontairement ouverts).
3. **Rendu 100 % serveur** : ni hydration, ni `role` brut sérialisé côté client ; la palette de commandes hérite du
   filtrage sans le dupliquer (contrat documenté, `palette-commande.tsx:9-13`).
4. **Commentaires de code remarquablement explicites** : les entrées particulières (`erreurs`,
   `retours-utilisateurs`, double destination SAV, sections registre/conteneur, modules actifs, clés API) sont
   toutes justifiées par la MATRICE ou le déploiement — la *reasoning* est traçable ligne à ligne.
5. **Cohérence avec le RBAC centralisé** : `/export-fec`→`mouvements`, `/parametres-api`→`clesApi`,
   `/sav|/support`→`tickets`, `/modules`→`modules` correspondent exactement aux préfixes de `rbac-middleware.ts`.
6. **Scan billets aligné sur le droit réel** : `peutScannerBillets` exige `billets:ecriture`
   (`barre-navigation.tsx:125`), même droit que `POST /api/billets/[id]/entree` — `mc` (lecture seule) ne voit pas
   le lien et serait de toute façon refusé par l'API.
7. **Self-service artiste correctement isolé** : `SECTIONS_ARTISTE` pointe vers `/mes-*`, dont les pages sont
   scopées par `artisteId` utilisateur (`mes-evenements/page.tsx:21-30`), pas par rôle large.

## Recommandations priorisées

1. **(P1-1) Poser un contrôle serveur sur les pages** : helper commun `exigerDroitPage(role, table)` fondé sur la
   MATRICE (ou extension des préfixes de `proxy` aux pages), en commençant par les pages les plus sensibles
   (`/utilisateurs`, `/artistes`, puis les listes métier). C'est le seul constat qui touche à la donnée.
2. **(P2-1) Trancher le SAV `editeur`** :MATRICE `tickets` ou commentaire de la barre — décision + test.
3. **(P2-2) Supprimer les listes de rôles littérales dans les 4 pages** au profit de `estAutorise` (alignement
   immédiat avec la barre, ~4 lignes par page).
4. **(P3-1, P3-3) Durcir le typage** : prop `role: Role` (ou garde `estRole`), suppression des casts ;
   `estConteneurClient` passé en prop depuis `layout.tsx`.
5. **(P3-4) Extraire et tester `construireSections(role, estConteneurClient)`** dans `src/lib/` avec une table de
   cas role→hrefs — verrouille le mapping contre toute future dérive.
6. **(P3-2, P3-6) Unifier les notions de rôle/droit éparpillées** : branche artiste, vue globale billets
   (`rls.ts`), listes littérales de rôles — tous pointent vers la même racine : la MATRICE n'est lue que par une
   partie du code.
7. **(P3-5, Info-5) Accessibilité et robustesse de surface** : `aria-current` sur la section active ;
   donner un champ `table` à l'entrée Notifications si son droit doit rester dérivable.

---
**1 P1 / 2 P2 / 6 P3 / 7 Info**
