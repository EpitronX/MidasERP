# Audit P1 LECTURE SEULE — `src/app/adherents/page.tsx` (liste) — 2026-12-30

- **Agent** : subagent audit ff3b (COORD1) — **lecture seule stricte** : 0 fichier code modifié, 0 commande npm, 0 git write. **Seul fichier créé : ce rapport.**
- **Branche** : `phase-2-conception-design`.
- **Chiffres globaux** : **3 P1 / 3 P2 / 4 P3 / 7 Info** (détail de la nouveauté en section « Dédup » : **2 constats réellement nouveaux**, le reste est une **reconfirmation** des antériorités eaa3/4b17, non recompté comme trouvaille).

---

## Périmètre

### Cible

```
src/app/adherents/page.tsx   47 l.  ← RETENUE, lue intégralement (l.1-47)
```

Aucun autre fichier dans le périmètre. **NON ouverts (zones interdites / locks)** : `src/app/adherents/[id]/page.tsx` (lock frère `lock-audit-4b17-page-adherents-id.md`), `src/app/layout.tsx` (working tree sale), zones `contacts|documents|prospection|support|sav|webhooks|vitrine|store`, `src/lib/auth.ts`.

### Contexte lecture seule utilisé

`src/lib/autorisation.ts` (MATRICE `adherents` l.75-79, `contacts` l.44-47, `estAutorise` l.277-279) · `src/proxy.ts` (l.8-63, 70-102) · `src/app/pilotage/page.tsx` (patron de garde l.63-77) · `src/app/api/adherents/route.ts` (API homologue, 33 l.) · `src/lib/rls.ts` (l.1-51) · `src/db/schema-metier.ts` (`contacts` l.97-125, `adherents` l.332-339) · `src/components/barre-navigation.tsx` · `drizzle/*.sql` (grep `adherents`) · `docs/coord-audit-adherents-20261230.md` · `docs/coord-20261230-160415-eaa3-report.md` (L-ADH-P1-1, l.158-176) · `docs/coord-coord-20261230-160429-4b17-report.md` (audit 4b17 de CE fichier, l.688-734).

### Étape 0 — Preuves anti-conflit (rejouées)

| Contrôle | Résultat | Preuve |
|---|---|---|
| Mémoire libre (R2) | **8 716 632 KB** | `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=8716632` |
| Locks `adherents` actifs ? | **AUCUN** | grep `adherents` dans `docs/lock-*.md` → 4 fichiers cibles + notes historiques : `lock-audit-c411-adherents-route.md:6` **libéré** (route API) ; `lock-audit-3ouu-adherents-route.md:8` **libéré** (route API) ; `lock-audit-4b17-page-adherents-id.md:7` **libéré** ; `lock-audit-4b17-page-adherents-liste.md:7` **libéré** (cible = NOTRE fichier, libéré 20:20, « audit P1 livré 3 P1 / 4 P2 / 4 P3 ») |
| **Écart avec la consigne** | La consigne indiquait « lock actif `lock-audit-4b17-page-adherents-id.md` » → **INFIRMÉ** : son champ `statut: libéré` (l.7, libération 2026-12-30 20:00). De même, « seul `[id]` est locké » est **infirmé** : ni `[id]`, ni la liste, ni l'API ne sont lockés — **0 lock actif sur `src/app/adherents/**`** → aucun STOP |
| `git status --porcelain -- src/app/adherents` | **vide (0 ligne)** | arbre propre sur le périmètre, aucune écriture concurrente en cours |
| `docs/coord-tasks.md` — tâche EN_COURS ? | **aucune sur ce fichier** | seule occurrence `adherents` : l.221, note historique « familles non auditées car lockées » → **obsolète** (4b17 a livré liste + `[id]`, locks libérés) ; `T-025 EN_COURS` = doublon drizzle 0022 (hors périmètre) ; grep `ff3b` → aucune tâche EN_COURS sur cette page |
| Cible du rapport | absente avant audit | glob `docs/coord-audit-ff3b-*.md` → 16 rapports ff3b, **pas** `coord-audit-ff3b-page-adherents.md` → pas de STOP |
| Tests / QA | non applicable | audit lecture seule, 0 code modifié → `lint`/`test`/`tsc`/`build` non exécutés (inutiles + risque de polluer l'arbre concurrent) |

---

## Constats

### P1 (3)

#### P1-1 — Aucune autorisation par rôle : session exigée, MATRICE ignorée (CONFIRMÉ)

- **Fichier:ligne** : `src/app/adherents/page.tsx:1-4` (imports : `Link`, `eq`, `db`, schémas — **aucun import auth** : ni `cookies`, ni `verifierJetonSession`, ni `estAutorise`, ni `redirect`) ; `:8-17` (aucune garde avant la lecture DB) ; grep `verifierDroit|estAutorise|verifierJetonSession` sur `src/app/**/page.tsx` → **0 occurrence dans `adherents/`** (les pages gardées : `pilotage`, `erreurs`, `mes-*`, `parametres-financiers`, `retours-utilisateurs`).
- **Justification** : le proxy exige **une session** pour `/adherents` (hors `CHEMINS_PUBLICS`, `proxy.ts:8-63` → redirect 307 `/login`, `proxy.ts:81-91`, fail-closed) mais son filet RBAC central est **conditionné à `pathname.startsWith("/api/")`** (`proxy.ts:96-99`) → **zéro contrôle rôle × table × droit sur les pages** (règle E06 : RBAC centralisé limité à `/api/*`). Or la MATRICE `adherents` (`autorisation.ts:75-79`) n'accorde la lecture qu'à `administrateur`, `gestionnaire`, `pilotage` — **deny-by-default** (`estAutorise` `?? false`, `autorisation.ts:277-279`) : `mc`, `artiste`, `editeur` ouvrent `/adherents` **en URL directe** et reçoivent la liste complète, alors que l'API homologue **refuse en 403** (`src/app/api/adherents/route.ts:9-10` `verifierDroit(request,"adherents","lecture")`). Le lien est masqué dans la nav (`barre-navigation.tsx:21` déclare la section, `:139` filtre par `estAutorise(...,"lecture")`) mais ce filtre est **cosmétique** : il ne couvre que l'affichage. `artiste` n'a aucun droit table-wide et consulte pourtant ce module.
- **Recommandation** : patron `pilotage/page.tsx:63-77` — `cookies()` + `verifierJetonSession` + garde `estAutorise(session.role, "adherents", "lecture")` (aligné MATRICE, pas liste de rôles codée en dur) + `redirect("/")` en tête de page. Correctif sous GO COORD1 (cf. Recommandations).

#### P1-2 — PII `contacts.nom` exposée par la jointure sans droit `contacts` (CONFIRMÉ)

- **Fichier:ligne** : `page.tsx:14` (`contactNom: contacts.nom`), `:17` (`leftJoin(contacts, ...)`), `:36` (rendu `{adherent.contactNom ?? "Contact supprimé"}`).
- **Justification** : la jointure contourne la MATRICE `contacts` (`autorisation.ts:44-47` = **administrateur + gestionnaire uniquement**) : un rôle autorisé sur `adherents` mais **pas** sur `contacts` — `pilotage` (`autorisation.ts:78` lecture seule) — reçoit l'annuaire des noms via ce canal ; et avec P1-1, `mc`/`artiste`/`editeur` le reçoivent aussi. **Amplitude bornée, notée honnêtement** : la projection (`:10-15`) ne prend que `id`, `dateAdhesion`, `alerte`, `contactNom` — `email`, `telephone`, `siret`, `adresse`, `tvaIntracommunautaire` (`schema-metier.ts:100-108`) **ne sont pas rendus**, ni `rangAlerte`/`version` (`schema-metier.ts:337-338`). La fuite est donc **noms d'adhérents, en volume (liste non bornée)**, pas la fiche contact complète.
- **Recommandation** : la garde P1-1 limite déjà aux 3 rôles légitimes ; trancher ensuite (arbitrage Q-C1 déjà ouvert côté API) soit « portefeuille partagé » (informer la MATRICE `contacts`/`adherents`), soit masquer `contactNom` aux rôles sans `contacts:lecture` (`pilotage`), soit jointure scopée.

#### P1-3 — RLS applicatif absent : `clauseResponsable` jamais appliqué à la jointure (CONFIRMÉ)

- **Fichier:ligne** : `page.tsx:9-17` (aucun `where`, aucun `clauseResponsable`).
- **Justification** : le RLS applicatif vise explicitement à limiter `gestionnaire` à son portefeuille (`rls.ts:5-10`), `ROLES_FILTRES = {gestionnaire, mc}` (`rls.ts:18`), helper `clauseResponsable` (`rls.ts:31-37`). `adherents` **n'a pas** de colonne périmètre (`schema-metier.ts:332-339`) → le scoping n'est possible que par jointure sur `contacts.responsableId` (`schema-metier.ts:115`), et **il est absent** : un gestionnaire filtré voit ici les noms des contacts rattachés à d'autres gestionnaires. Asymétrie avec `GET /api/contacts` qui applique `clauseResponsable` + `.limit(500)` (`src/app/api/contacts/route.ts:26` — **cité d'après** `docs/coord-audit-adherents-20261230.md:50` ; la zone `contacts` n'a pas été ouverte, respect du périmètre). Nuance structurelle : `grep clauseResponsable` sur toutes les pages `page.tsx` du projet → 0 (RLS structurellement appliqué côté API seulement, cf. 4b17 I-40) — le défaut est transverse, pas spécifique à ce fichier.
- **Recommandation** : si l'option Q-C1(b) est retenue, ajouter `where: clauseResponsable(session, contacts.responsableId)` ; sinon acter par écrit « vue globale assumée sur la liste adhérents » et documenter dans la MATRICE.

### P2 (3)

#### P2-1 — Divergence de contrat page vs API sur la même donnée

- **Fichier:ligne** : `page.tsx:9-17` vs `src/app/api/adherents/route.ts:9-10` (+ filet central `PREFIXES_RBAC`, `rbac-middleware.ts:18`, cité via `coord-audit-adherents-20261230.md:50`).
- **Justification** : l'API applique **double contrôle** (`verifierDroit` + RBAC central) sur `GET /adherents`, la page lit **les mêmes colonnes avec zéro contrôle** → deux niveaux de sécurité inégaux sur un objet de données identique ; dette de modèle pour tout futur contributeur (« les pages sont derrière le proxy, donc protégées » = faux pour l'autorisation).
- **Recommandation** : corriger avec P1-1 (même ligne de code) ; à terme, extraire une fonction de chargement partagée page/API.

#### P2-2 — Requête non bornée (ni `limit`, ni `orderBy`, ni pagination)

- **Fichier:ligne** : `page.tsx:9-17` — `db.select(...).from(adherents).leftJoin(contacts, ...)` sans `.limit()`, sans `orderBy`, sans pagination.
- **Justification** : le homologue API a le **même défaut** (`route.ts:12`, pattern partagé, cf. `coord-audit-adherents-20261230.md` P2-3) ; volume réaliste = association locale derrière session → **risque performance/UI, pas brèche d'autorisation** → calibrage **P2** (convergence avec le reclassement 4b17 P1→P2 sur ce même point).
- **Recommandation** : `.limit(500)` + `orderBy` déterministe, ou pagination/tri côté client sur un jeu borné ; trancher la convention transverse (Q24 déjà ouverte côté API).

#### P2-3 — Jointure `contacts` sans index sur la FK

- **Fichier:ligne** : `page.tsx:17` + `drizzle/0000_neat_darkstar.sql:232` (FK `adherents_contact_id_contacts_id_fk` créée **sans index** ; grep `adherents` dans `drizzle/` → **0 `CREATE INDEX`** — Postgres n'indexe pas les FK).
- **Justification** : sur volume, `leftJoin` = seq scan + hash join côté Postgres ; coût de rendu qui croît avec le nombre d'adhérents, sur une page `force-dynamic` donc re-exécutée à chaque requête.
- **Recommandation** : migration **additive** `CREATE INDEX ... ON adherents (contact_id)` (jamais modifier une migration appliquée) — lot à regrouper avec l'index éventuel de Q-C1.

### P3 (4)

#### P3-1 — Aucun état vide

- **Fichier:ligne** : `page.tsx:31-43` — `liste.map(...)` seul, `<tbody>` vide si 0 adhérent ; le bon motif existe sur la sœur `/contacts/page.tsx:23-26` (« Aucun contact pour le moment » — **cité d'après** 4b17 P3-1, la zone `contacts` n'a pas été ouverte).
- **Recommandation** : message « Aucun adhérent pour le moment. » + lien `/adherents/nouveau` dans le tableau vide.

#### P3-2 — Ordre non déterministe entre deux rendus

- **Fichier:ligne** : `page.tsx:9-17` (aucun `orderBy`) + `:6` (`force-dynamic`) → l'ordre des lignes dépend du plan du serveur, il peut changer d'un rendu à l'autre (lecture de liste instable, impossible à trier côté client sans rechargement).
- **Recommandation** : `orderBy(asc(contacts.nom))` (ou `dateAdhesion`).

#### P3-3 — Aucune recherche ni pagination dans l'UI

- **Fichier:ligne** : `page.tsx:23-44` — tableau statique ; au-delà de quelques dizaines d'adhérents, la liste devient illisible (couplé à P2-2).
- **Recommandation** : filtre texte local (client) sur un jeu borné, ou pagination serveur.

#### P3-4 — Affordance d'écriture « Nouvel adhérent » rendue sans droit `ecriture` (NOUVEAU vs 4b17/eaa3)

- **Fichier:ligne** : `page.tsx:22` — `<Link href="/adherents/nouveau">Nouvel adhérent</Link>` rendu **inconditionnellement**.
- **Justification** : `pilotage` n'a que `["lecture"]` sur `adherents` (`autorisation.ts:78`) et `mc`/`artiste`/`editeur` rien du tout (P1-1) → ces rôles cliquent, arrivent sur le formulaire et échoueront en **403** au POST (`route.ts:17-18`) — message générique, bouton mort. Même classe que le « bouton Supprimer pour tout rôle » coté P3 par 4b17 sur `materiel/[id]` (`4b17-report:764`). **Non noté par 4b17 sur CE fichier** (leur P3 liste = état vide / ordre / recherche-pagination) ni par eaa3 (qui ne cite que l'absence de garde).
- **Recommandation** : conditionner le lien à `estAutorise(role, "adherents", "ecriture")`, ou le laisser et documenter (moins bien).

### Info (7)

| # | Fichier:ligne | Constat |
|---|---|---|
| **I-1** | `page.tsx` + `barre-navigation.tsx:21,139` | **Filtre de nav cosmétique** : le lien `/adherents` est masqué aux rôles sans droit, l'URL directe ne l'est pas — la sécurité est déléguée à l'UI. *Recouvre 4b17 I-37.* |
| **I-2** | grep tests | **0 test** : `grep adherents` dans `src/**/*.test.ts` → 0 occurrence ; aucun test de la page ni du module → aucune non-régression sur l'absence de garde. *Recouvre 4b17 (« Tests: AUCUN », `4b17-report:692`).* |
| **I-3** | `page.tsx:6` | **`force-dynamic`** : pas de cache ISR partagé du payload, la garde future s'appliquera à chaque requête (pas de HTML stale) — point positif. *Recouvre 4b17 P3-4 (points corrects).* |
| **I-4** | `page.tsx:10-15` | **Projection minimale** : 4 colonnes seulement — pas de `select()` complet, pas de `rangAlerte`/`version`, pas d'email/tél/SIRET/adresse ; contrairement au cas `lieux/[id]` (eaa3 V-P1-1, ligne DB complète en flight), ici **aucun composant client ne reçoit la ligne brute**. Amplitude bornée = déjà notée par 4b17 P1-2. |
| **I-5** | `page.tsx:14,17,32-42` | **Flight RSC = HTML rendu, pas de surcroût** : `contactNom`/`dateAdhesion`/`alerte` figurent dans le payload RSC mais uniquement comme contenu de nœuds texte de Server Components (aucun prop objet vers un client component) → l'exposition réelle est **exactement** celle du HTML, redondante avec P1-1/P1-2. *Formulation nouvelle (eaa3 a raisonné en flight sur `lieux/[id]`), aucune trouvaille supplémentaire.* |
| **I-6** | `page.tsx:23-30,39` | **A11y/UX mineur (NOUVEAU)** : `<table>` sans `<caption>` ni `scope` sur les `<th>` ; `dateAdhesion` brute `AAAA-MM-JJ` non localisée `fr-FR` (`:39`) ; pas de `metadata`/titre de page. *Non noté par 4b17 sur la liste ni par eaa3.* |
| **I-7** | `page.tsx` (contexte famille) | **Pages sœurs du même défaut** : `[id]/page.tsx` (audit 4b17 livré, lock libéré) et `nouveau/page.tsx` (eaa3 L-ADH-P1-1) — les 3 pages convergent vers **un seul correctif transverse** ; traiter ensemble, pas au cas par cas. *Recouvre 4b17 I-39 / eaa3.* |

---

## Points forts

- **Authentification réelle, fail-closed** : `/adherents` hors `CHEMINS_PUBLICS` (`proxy.ts:8-63`) → redirect `/login` sans session valide (`proxy.ts:81-91`), aucune branche de dégradation ; je ne conclus donc PAS « page publique ».
- **Projection restreinte** (`page.tsx:10-15`) : 4 colonnes sur 6 + 15 de `contacts` — pas de fuite de coordonnées (email/tél/adresse/SIRET) ni de métadonnées internes (`rangAlerte`, `version`).
- **Jointure nulle gérée** : fallback `?? "Contact supprimé"` (`:36`) — pas de cellule vide ni de crash sur `contactId` NULL.
- **`key` stable** : `key={adherent.id}` (`:33`) ; **échappement correct** `&apos;` (`:27`) ; **`force-dynamic`** (`:6`).
- **Zéro `dangerouslySetInnerHTML`**, zéro lecture de `searchParams`, zéro écriture, requête Drizzle 100 % paramétrée (aucune concaténation SQL) — pas d'injection possible.
- **Conventions respectées** : code et libellés en français, noms métier explicites, RSC par défaut, aucun rôle codé en dur dans la page (elle ne teste rien — cohérente avec son défaut).

---

## Recommandations (aucun correctif appliqué — GO COORD1 requis)

**Patron de garde à reprendre tel quel, sur le modèle `src/app/pilotage/page.tsx:64-77`** (déjà appliqué avec succès sur `pilotage`, `erreurs`, `parametres-financiers`, `retours-utilisateurs`, `mes-*`) :

```ts
// en tête de AdherentsPage, avant toute lecture DB
const magasinCookies = await cookies();
const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
if (!session || !estAutorise(session.role as Role, "adherents", "lecture")) {
  redirect("/");
}
const liste = await db.select({ ... })...
```

1. **P1-1 + P2-1** : ci-dessus — une seule ligne de garde couvre les deux. Préférer `estAutorise(role, "adherents", "lecture")` à la liste de rôles en dur de `pilotage:74` (le patron codé en dur dérive de la MATRICE ; ici la MATRICE est la source de vérité).
2. **P1-2 / P1-3** : arbitrage **Q-C1 déjà ouvert** — (a) acter « vue globale » et documenter, ou (b) `clauseResponsable(session, contacts.responsableId)` sur le WHERE (nécessite `session` déjà lue par la garde). Traitement **cohérent avec `adherents/[id]`** (audit 4b17, lock libéré) et l'API (audit `coord-audit-adherents-20261230.md` P1-1).
3. **Remédiation TRANSVERSE** (décision COORD1) : plutôt que N correctifs ponctuels — helper partagé `exigerDroit(role, table, "lecture")` appelé en tête de chaque Server Component **ou** extension du filet RBAC central (`proxy.ts:96-99`) aux chemins non-`/api/`. Le défaut est confirmé sur toute la famille `adherents` + `materiel` + `lieux` + `contacts` (4b17 I-33 : deux familles de pages, gardées vs non gardées).
4. **P2-2 / P2-3 / P3-1..3** : lot « confort liste » (limit + orderBy + état vide + index FK) — indépendant de l'arbitrage sécurité, réalisable en annexe.
5. **P3-4** : conditionner le lien `Nouvel adhérent` à `ecriture` dans la même passe que la garde.
6. **Process** : écrire le lock `docs/lock-audit-4b17-page-adherents-liste.md`/`-id` n'est **pas** nécessaire (les deux sont libérés et clôturés) ; le prochain éditeur doit re-scan `docs/lock-*.md` (règle notée `coord-tasks.md:230`).

---

## Dédup vs eaa3 / 4b17 (honnetete : non recompté si déjà noté)

### eaa3 — `L-ADH-P1-1` (`docs/coord-20261230-160415-eaa3-report.md:162`)

- **VERDICT : CONFIRMÉ** sur `adherents/page.tsx:8-17` (la constatation couvrait les 3 pages de la famille).
  - « aucune garde de rôle » → **vérifié** : 0 import auth dans le fichier, 0 match `verifierDroit|estAutorise|verifierJetonSession` dans `adherents/**/page.tsx` ;
  - « MATRICE = admin + gestionnaire + pilotage (`autorisation.ts:75-79`) » → **vérifié ligne à ligne** ;
  - « l'API homologue refuse en 403 » → **vérifié** (`route.ts:9-10`) ;
  - **Précision apportée (ni exagéré, ni infirmé)** : la page n'est PAS « sans auth » au sens session — `proxy.ts:81-91` exige une session valide (E06) ; ce qui manque est **l'autorisation par rôle**. La formulation « page sans import auth » est littéralement exacte, à lire « sans garde d'autorisation ».
- **Non recompté** : c'est une antériorité explicite ; mon P1-1 en est la **reconfirmation indépendante**, pas une nouveauté.

### 4b17 — audit individuel de CE MÊME fichier (`docs/coord-coord-20261230-160429-4b17-report.md:688-734`, vague 13, 20:15, **3 P1 / 4 P2 / 4 P3 / 5 Info**, lock `lock-audit-4b17-page-adherents-liste.md` libéré 20:20)

| Ce rapport | Équivalent 4b17 | Statut |
|---|---|---|
| P1-1 autorisation | 4b17 P1-1 | **recouvrement total** — reconfirmé avec les mêmes preuves |
| P1-2 PII `contacts.nom` | 4b17 P1-2 | **recouvrement total** (y compris l'amplitude bornée : seuls les noms) |
| P1-3 RLS absent | 4b17 P1-3 | **recouvrement total** (même nuance `adherents` sans `responsableId`) |
| P2-1 contrat page/API | 4b17 P2-1 | **recouvrement** |
| P2-2 non bornée | 4b17 P1-4 **reclassée P2** | **recouvrement** — je confirme le reclassement P2 (pas de brèche, page interne) |
| P2-3 index FK | 4b17 P2-3 | **recouvrement** (grep `drizzle/` refait : 0 index) |
| P3-1 état vide | 4b17 P3-1 | **recouvrement** |
| P3-2 ordre | 4b17 P3-2 | **recouvrement** |
| P3-3 recherche/pagination | 4b17 P3-3 | **recouvrement** |
| **P3-4 affordance « Nouvel adhérent »** | — | **NOUVEAU** (non noté par 4b17 sur ce fichier) |
| I-1..I-4, I-7 | 4b17 I-37 / tests / I-36 / I-32+P1-2 / I-39 | **recouvrements** |
| I-5 flight | — | formulation nouvelle, **0 trouvaille supplémentaire** |
| **I-6 a11y/UX (caption/scope, date brute, metadata)** | — | **NOUVEAU** (non noté par 4b17 sur la liste) |
| — | 4b17 **P1-5 « fail-open » INFIRMÉ** | je **confirme l'infirmation** : `proxy.ts:84-91` fail-closed, aucun `try/catch` dégradant dans la page → je ne relève aucun fail-open (non recompté) |

- **Point de méthode** : 4b17 a livré un audit **complet et solide** sur ce fichier 40 minutes avant cette mission (lock libéré, rapport commité `d9ec890`). Cette mission en est une **relecture de contrôle indépendante** : les 3 P1 sont **reconfirmés preuve par preuve**, la calibration est identique, et seuls **2 constats** (P3-4, I-6) sortent de l'antériorité. **Je ne revendique donc aucun P1/P2 nouveau.**

### Autres antériorités consultées (non recomptées)

- `docs/coord-audit-adherents-20261230.md:65,110` (INFO-6 / I-6, audit de la route API) : cite déjà `page.tsx:14,17` « sans garde de rôle » → simple renvoi, pas un constat propre.
- `coord-20261230-004111-3ouu-report.md:1787,3232` et `coord-3ouu-redo-audit-28-adherents.md:49` : citent la jointure de la page comme illustration du P2/P1 portefeuille — hors périmètre page, non recompté.
- `adherents/[id]/page.tsx` : audit 4b17 délivré (4 P1, lock libéré) — **hors périmètre, non ouvert**.
- Les mentions « famille non auditées car lockées » (`coord-tasks.md:221`) sont **obsolètes** : locks 4b17 libérés avec livraison.

---

## Bilan — **3 P1 / 3 P2 / 4 P3 / 7 Info**

- **Nouveautés réelles vs eaa3/4b17 : 0 P1 / 0 P2 / 1 P3 (P3-4) / 1 Info (I-6)** — tous les P1/P2 sont des **reconfirmations** de l'audit 4b17 du même fichier et de `L-ADH-P1-1` (eaa3), explicitement non recomptés comme trouvailles.
- 0 fichier hors `docs/` créé ou modifié, 0 commande npm, 0 git, 0 lock pris ni libéré, zones interdites respectées.

*Fin du rapport — lecture seule respectée, aucune question utilisateur, aucune écriture hors ce fichier.*
