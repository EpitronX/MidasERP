# Audit P1 lecture seule — `src/app/pilotage/graphiques.tsx`

Date : 2026-12-31 · Owner : coord-…-ff3b (vivier, cible fraîche) · Statut : **lecture seule, aucun correctif appliqué**

## Périmètre

- **Fichier audité (unique, writable = livrable uniquement)** : `src/app/pilotage/graphiques.tsx` (170 lignes au HEAD ; la tâche annonçait 163 — décalage sans incidence, cf. Info-4).
- **Contexte de lecture (non modifié)** : `src/app/pilotage/page.tsx` (garde de rôle `:63-77`, consommation des deux composants `:24`, `:265`, `:368`), `src/lib/autorisation.ts` (MATRICE), `docs/audit-ui-modules-2026-12-28.md:16`, `docs/coord-audit-pages-rsc-20261230.md`.
- **Interdits respectés** : aucune zone `contacts|documents|prospection|support|sav|webhooks|vitrine|store|finance lot25`, ni `layout.tsx`, `auth.ts`, `src/app/api/**`. Aucun npm, aucun commit.

### Prérequis exécutés (étape 1-2)

- Mémoire libre : `FreePhysicalMemory=8512736` (≈ 8,1 Go).
- Re-scan locks : `grep graphiques|pilotage` dans `docs/lock-*.md` → 3 correspondances **incidentes** uniquement (`lock-p1-contacts-pages-garde.md:11`, `lock-p1-finance-pages-garde.md:10`, `lock-p1-documents-pages-garde.md:13` : le patron `pilotage/page.tsx:63-77` est *cité comme modèle*, aucun lock ne couvre `src/app/pilotage/**`). **Aucun lock `locké` sur la cible → pas de STOP.**
- `git status --porcelain -- src/app/pilotage` → vide (arbre propre sur le périmètre). Dernier commit touchant la cible : `2362e55 « Ajouter des graphiques au tableau de bord de pilotage (#20) »`.
- `docs/coord-tasks.md` : **aucune tâche `EN_COURS`** ne couvre `src/app/pilotage/graphiques.tsx` (tâches EN_COURS relevées : T-023/024/025/053/055/056/063, toutes sur d'autres fichiers).
- Seul consommateur du fichier : `src/app/pilotage/page.tsx:24` (grep unique).

### Contexte de garde (constaté, non ré-exécuté)

`page.tsx:63-77` : lecture cookie `session` → `verifierJetonSession` → `redirect("/")` si session absente ou rôle hors `administrateur|gestionnaire|pilotage`, **avant** toute requête DB. Les données affichées dans les SVG (statuts d'événements, montants de mouvements) sont donc déjà sous garde de rôle ; le composant graphique lui-même ne fait que de la présentation pure.

## Constats

### P1 — aucun

Attente honnête de la tâche confirmée : **0 P1**. Vérifications à l'appui :

- **XSS** : aucun `dangerouslySetInnerHTML`, aucun `innerHTML`, aucune insertion de chaîne brute dans le SVG. Tout le contenu passe par le JSX (`{statut}`, `{total}`, `{point.libelle}`) → React échappe texte **et** attributs au rendu serveur. Seul attribut porteur de donnée non littéral : `fill={couleur}` (`:76`, `:145`), mais `couleur` provient exclusivement des constantes `COULEURS_CATEGORIELLES` / divergentes (`:4-15`), jamais des données. `aria-label` et `viewBox` sont calculés sur des nombres/statiques. En outre, `statut` est un `z.enum` à 4 valeurs courtes côté saisie (`src/lib/validation.ts:51`), et `montant` un nombre.
- **Division par zéro / NaN** : `:55` `maxValeur > 0 ? (total / maxValeur) * largeurZoneBarres : 0` ; `:109-111` `Math.max(1, …)` empêche `zoneHauteur / 2 / maxAbs = ∞/NaN` ; aucun calcul de pourcentage n'existe dans ce fichier. Barres bornées `Math.max(…, 2)` / `Math.max(…, 1)` (`:73`, `:143`).
- **Données nulles/vides** : `:34` et `:102` `if (… length === 0) return null` — pas de crash sur `Math.max(...[])` (spread sur tableau vide → `-Infinity`). Double protection : le hôte n'appelle déjà qu'avec `Object.keys(repartitionStatuts).length > 0` (`page.tsx:263`) et `some(montant !== 0)` (`page.tsx:365`).
- **Typage strict** : props explicites (`Record<string, number>`, `{ libelle: string; montant: number }[]`), aucun `any`, aucun `!` non justifié dans le fichier, tuple `as const` correct à `:32`.
- **Secrets** : aucune clé, URL, `eval` ou donnée d'env dans le fichier.

### P2 — aucun

Aucun défaut fonctionnel atteignable : les étiquettes de statut sont bornées par l'enum à 4 valeurs (débordement de `largeurEtiquette = 130` non déclenchable en pratique), les `key` (`:58` statut unique par `reduce`, `:137` libellés de mois uniques sur 6 mois consécutifs) ne peuvent pas se dupliquer dans les cas d'usage réels, et le hôte fournit 6 points (colonnes de 80 px, étiquettes non chevauchantes).

### P3 — 3

| # | Fichier:ligne | Constat | Justification | Recommandation |
|---|---|---|---|---|
| P3-1 | `graphiques.tsx:32,56` | **Collision de couleur « Autres » avec la 1re catégorie** : avec 8 statuts principaux, « Autres » est indexé 8 → `index % 8 === 0` → `#257de0`, la teinte exacte de la plus grande barre. Deux catégories distinctes portent la même couleur. | Règle du skill « jamais de 9e teinte » respectée, mais réutiliser la teinte de la barre dominante rend l'encodage catégoriel ambigu (daltonisme/contraste : la distinction repose alors uniquement sur l'étiquette). Défaut dataviz, pas sécurité. | Réserver une teinte neutre (ex. gris) à la catégorie « Autres », ou choisir la teinte déjà utilisée par la catégorie la moins visuelle (index le plus loin), en documentant le choix. |
| P3-2 | `graphiques.tsx:118` (+ hôte `page.tsx:365-372`) | **`aria-label` figé « …, six derniers mois » alors que la prop `points` est générique** (longueur arbitraire). De plus, contrairement à `RepartitionStatutsGraphique` qui dispose d'un équivalent texte (`<ul>` `page.tsx:267-273`), `TresorerieTendanceGraphique` n'a **aucun équivalent texte** dans la page : avec `role="img"`, le lecteur d'écran n'annonce que le résumé et masque les `<title>`/valeurs par barre. | Accessibilité : annonce potentiellement fausse si le composant est réutilisé avec N ≠ 6 (libellé statique non synchronisé avec la prop), et valeurs mensuelles inaccessibles en lecture d'écran actuellement. Aucune donnée sensible. | Dériver le libellé de `points.length` (`Résultat net mensuel, ${points.length} derniers mois`) et exposer une équivalent texte (liste `<ul>` masquée visuellement ou résumé des 6 montants) comme pour la répartition. |
| P3-3 | `graphiques.tsx:104-113,147-164` | **Fragilité des étiquettes selon N** : `largeurColonne = 480 / points.length` et les montants centrés (`textAnchor="middle"`, fontSize 11) se chevauchent dès ~7-8 colonnes ou pour des montants à 7 chiffres ; idem débordement possible des étiquettes de statut longues hors `x ∈ [0,480]` (racine SVG clippe par défaut). | Cosmétique/robustesse : non déclenchable avec les valeurs actuelles (6 points, statuts enum courts), mais le composant est exporté et réutilisable sans borne sur `points.length` ni longueur de libellé. | Borner `points.length` (ex. max 12, sinon agréger), ou tronquer/élider les libellés trop longs et réduire `fontSize`/passer en étiquettes alternées quand `largeurColonne < 60`. |

### Info — 4

| # | Fichier:ligne | Constat |
|---|---|---|
| Info-1 | `graphiques.tsx:1-3` | Le commentaire cite `references/palette.md` : **aucun fichier `palette.md` dans le dépôt** (recherche `**/palette.md` vide, pas de skill dataviz versionné dans `.opencode/`). La validation « contraste, daltonisme » est invérifiable ici — probablement une ressource de skill externe, non un faux constat prouvé. Recommandation : versionner la référence (copier la palette dans `docs/` ou pointer le chemin réel) pour rendre le commentaire vérifiable. |
| Info-2 | `graphiques.tsx:22-23,30-32` | Le pli des statuts « au-delà de 8 » est **mort en pratique** : `evenements.statut` est validé par `z.enum(["prevu","confirme","annule","termine"])` (`validation.ts:51`), soit 4 valeurs max. Code défensif légitime (DB libre en lecture, `text` non contraint en base) — sans action. |
| Info-3 | `graphiques.tsx:109-111,133` | Si un appelant passait `montant: NaN`, `Math.max(1, NaN)` → `NaN` → échelle et coordonnées `NaN` (barres invisibles, libellé « NaN € »), sans crash. Le hôte neutralise via `versNombre` (`page.tsx:38-41`) : non atteignable aujourd'hui. Recommandation si réutilisation : `Number.isFinite` en garde d'entrée. |
| Info-4 | périmètre | Décalage : fichier = **170 lignes** au HEAD vs 163 annoncés dans la tâche (écriture concurrente probable sur une cible fraîche). Aucun constat supplémentaire trouvé à la lecture intégrale des 170 lignes. |

## Points forts

1. **Échappement natif** : tout le contenu SVG passe par JSX → React échappe texte et attributs ; aucune porte `dangerouslySetInnerHTML`, aucun attribut construit par concaténation de données (seul `fill` variable, issue d'une constante de palette).
2. **Arithmétique défensive exemplaire** : division par zéro gardée des deux côtés (`:55`, `:109`), tableaux vides → `null` avant tout `Math.max(...spread)` (`:34`, `:102`), barres bornées à un pixel minimum pour rester visibles (`:73`, `:143`), ancrage à la ligne zéro neutre (`:110`).
3. **Accessibilité au-dessus de la moyenne pour du SVG serveur** : `role="img"` + `aria-label` sur les deux graphiques (`:46-47`, `:117-118`) et équivalent texte `<ul>` côté hôte pour la répartition (`page.tsx:266-273`) — défaut déjà corrigé depuis l'audit du 28/12 (cf. dédup).
4. **Typage propre** : props explicites, aucune échappatoire `any`, constantes de présentation séparées de la logique, commentaires métier justes (description de la règle de pli `:20-23`, polarité divergente `:94-96` — vérifiés conformes au code).
5. **Sécurité contextuelle** : composant pur (aucun accès env/DB/réseau), seul consommateur = page garde `session + rôles + redirect` avant requête (`page.tsx:63-77`) ; données à risque (statuts, montants) déjà sous MATRICE.

## Déduplication honnête vs audits antérieurs

| Source | Constat antérieur | Recouvrement avec cet audit ? |
|---|---|---|
| `audit-ui-modules-2026-12-28.md` **#16** (P3, `pilotage/page.tsx:244-256,341-346`) : graphiques qui disparaissent silencieusement, aucun état vide | **Résidu corrigé depuis** : la page affiche désormais « Aucun événement pour le moment. » (`page.tsx:276`) et « Aucune donnée sur la période. » (`page.tsx:371`). Non repris ici (hors fichier cible + déjà traité). | Non — état vide couvert, je le note comme acquis. |
| `coord-20261230-160431-c411-report.md` **D2 P2** : `diffusion-calcul.ts:52-61` (0/0 → faux badge + faux KPI `completes` `pilotage/page.tsx:176-178`) | Constat réel mais sur `diffusion-calcul.ts` / logique de la page hôte, **pas** dans `graphiques.tsx` ; hors mon périmètre writable. | Non — périmètre distinct, aucune reprise. |
| `synthese-p1-2026-12-30.md` : « PII individuelle dans les stats `pilotage` » | Constat sur le module `statistiques`, pas sur les graphiques du tableau de bord (données agrégées : comptes de statuts, soldes mensuels — aucune PII individuelle dans le SVG). | Non — module différent, et le contenu des graphiques est agrégé. |
| Conflits ouverts (`docs/conflits.md` #41, #137, #217 : incohérences MATRICE `pilotage`) | Portent sur `autorisation.ts`, pas sur le fichier cible. | Non — hors périmètre de lecture autorisé (MATRICE citée en contexte seulement). |

Aucun constat des P1/P2/P3 ci-dessus n'est un doublon des rapports existants : les trois P3 sont propres à `graphiques.tsx`, jamais audité (`grep RepartitionStatuts|TresorerieTendance|graphiques.tsx` dans `docs/*.md` → 0 résultat avant ce rapport).

## Recommandations (ordre conseillé, sans exécution)

1. **P3-2** — synchroniser l'`aria-label` avec `points.length` et ajouter l'équivalent texte du graphique de trésorerie (le plus utile utilisateur, et aligne les deux graphiques sur le même standard d'accessibilité).
2. **P3-1** — teinte neutre dédiée à « Autres » pour lever l'ambiguïté de couleur avec la barre dominante.
3. **P3-3** — borne de robustesse sur `points.length` + troncature de libellés avant toute réutilisation du composant ailleurs.
4. **Info-1** — versionner la référence `references/palette.md` pour rendre le commentaire de l.1-3 vérifiable.

Aucune zone verrouillée ni tâche en cours concernée ; toute correction ultérieure nécessite le lock d'usage (`docs/lock-*.md`) posé par le coordinateur — ce rapport n'applique aucun correctif.

---

**Bilan : 0 P1 / 0 P2 / 3 P3 / 4 Info.**
