# Audit P1 — Lecture seule — `src/lib/validation.ts`

- **Date** : 30/12/2026
- **Agent** : sous-agent audit (lecture seule)
- **Mémoire libre au démarrage** : `FreePhysicalMemory = 3 321 044 KB` (~3,17 Go)
- **Verdict** : **0 P1** — aucun fail-open critique permettant de faire passer une donnée dangereuse (bypass d'auth, injection de masse, contournement d'authentification) tel que constaté dans le périmètre. Les anomalies relevées sont des fail-open **de données** (invalidité faible → 500 Postgres ou données sales) et des lacunes de couverture de tests.

---

## 1. Périmètre

| Élément | Détail |
|---|---|
| Fichiers lus | `src/lib/validation.ts` (751 lignes, intégral), `src/lib/validation.test.ts` (113 lignes, intégral) |
| Contexte lu (read-only, hors analyse fine) | `package.json` (version zod), `node_modules/zod/v4/*` (comportements v4), greps d'usage de `validerCorps` dans `src/app/api/**` (contexte uniquement) |
| Écritures | uniquement ce rapport |
| Interdits respectés | aucun npm/test/commit ; aucune écriture hors rapport ; zones interdites (contacts, documents, prospection, support, webhooks, vitrine, finance lot25, `auth.ts`, `store/panier/commander`) non analysées **au niveau des routes** — les schémas correspondants vivant dans le fichier audité sont traités pour ce qu'ils sont (définitions de validation), sans lecture des routes concernées |
| Vérifications techniques faites | zod installé = `^4.6.7` (package.json:54) ; `z.number()` v4 rejette `NaN` **et** `Infinity` (vérifié `node_modules/zod/v4/core/schemas.js:686`) ; `.email()/.url()/.uuid()` marqués `@deprecated` au profit de `z.email()/z.url()/z.uuid()` (`zod/v4/classic/schemas.d.ts:113-129`) ; `z.url()` sans option `protocol` accepte tout schéma (`javascript:`, `data:`, `file:` — `schemas.js:218-311`) |

Fait notable : 68 schémas exportés, tous des `z.object` sauf `dateSchema` (string+regex) et `rapprochementLigneSchema` (+ `.refine`). Aucun `.strict()` dans le fichier (grep négatif).

---

## 2. Constats

### 2.1 Tableau P1

*Aucun constat P1. Classement honnête : rien dans ce fichier ne constitue un fail-open critique (bypass d'autorisation, acceptation d'un type non objet, échappement de la validation vers la base avec impact sécurité).*

### 2.2 Tableau P2 (fail-open de données / robustesse / couverture)

| # | Fichier:ligne | Constat | Justification | Recommandation |
|---|---|---|---|---|
| P2-1 | `src/lib/validation.ts:7-9` | `dateSchema` valide le **motif** `AAAA-MM-JJ` mais pas le **calendrier** : accepte `2027-13-45`, `2027-02-30`, `2027-00-01`. | Utilisé par **tous** les champs date de l'app (lignes 37, 143, 147, 162, 168, 183, 191, 197, 307, 707, 718, 728). Une date calendrier invalide atteint la route puis Postgres → erreur 500 (au lieu d'un 400 propre) ; si une colonne est `text`, donnée sales stockée. Commentaire lignes 4-6 promet « un seul motif » fiable. | Ajouter un `.refine()` de validité calendrier (ou `z.iso.date()` de zod v4 qui vérifie la réelle validité) **et** un test `2027-02-30` rejeté. |
| P2-2 | `src/lib/validation.ts:204-224` | `rapprochementLigneSchema` : le `.refine()` n'impose l'exclusivité des liens que si `statut === "rapproche"` ; pour `a_rapprocher`/`ignoree`, des `cotisationId`/`donId`/`referenceFacture` sont **acceptés**, contrairement au commentaire lignes 201-203 (« ignoree et a_rapprocher ne prennent aucun lien »). De plus le comptage `.filter((valeur) => valeur)` traite `""` comme absent alors que `referenceFacture: ""` est une valeur acceptée par le schéma (nullable+optional, pas de literal ""). | Fail-open vs intention documentée : une ligne « ignorée » peut véhiculer un lien ; `referenceFacture: ""` peut passer pour « aucun lien ». | Étendre le refine : aucun lien autorisé si `statut !== "rapproche"` ; comparer avec `!== null && !== undefined && !== ""` plutôt que la vérité JS ; ajouter 2 tests. |
| P2-3 | `src/lib/validation.ts:260` et `:353` | `pagePubliqueSchema.date` et `documentMetaSchema.dateDocument` sont des chaînes libres (`trim/nullable/optional/or("")`) alors que tout le reste du fichier utilise `dateSchema`. | Incohérence directe avec la règle « dates au format AAAA-MM-JJ via `dateSchema` » (AGENTS + commentaire lignes 4-6) : format libre (`15/01/2027`, `n'importe quoi`) atteint la couche persistante → 500 ou donnée sale. | Remplacer par `dateSchema.nullable().optional().or(z.literal(""))` et ajouter un test de rejet. |
| P2-4 | `src/lib/validation.ts:27-33` | `webhookAbonnementSchema.url` : `z.string().trim().url()` **sans restriction de schéma ni longueur max**. | zod v4 `.url()` sans `protocol` accepte `javascript:`, `data:`, `file:` (vérifié). Un webhook URL non http(s) et de taille illimitée est stocké puis appelé par le dispatch : vecteur de stockage/XSS si le champ est rendu en lien cliquable, et surface SSRF élargie. (Schéma dans le périmètre ; analyse des routes webhooks hors périmètre.) | `z.url({ protocol: /^https?$/ })` (API v4) + `.max(500)` ; tester le rejet de `javascript:alert(1)`. |
| P2-5 | `src/lib/validation.ts:282-286` | `utilisateurSchema.motDePasse` : `.min(12).optional().or(z.literal(""))` — le schéma **accepte la chaîne vide**, y compris (potentiellement) à la création d'un utilisateur. | Le commentaire (« requis à la création, optionnel à l'édition ») place la distinction **dans la route**, hors périmètre : si la route de création ne re-vérifie pas, un utilisateur est créé sans mot de passe exploitable (fail-open latent d'authentification). Aucun `.max()` non plus (voir P3-3). | Séparer `utilisateurCreationSchema` (`.min(12)` strict) de `utilisateurMajSchema` (`min(12).optional()` sans literal ""), et vérifier côté route (hors périmètre de cet audit). |
| P2-6 | `src/lib/validation.test.ts` (12 tests, 8 schémas) | Couverture réelle : **8 schémas testés sur 68 exportés (~12 %)** ; aucun test ne porte sur les comportements fail-open (champs inconnus strippés, validité calendrier des dates, `refine` du rapprochement, contenu du message d'erreur, `champVersion`, schémas d'import). | Les 12 tests ne testent que le booléen `succes` ; une régression silencieuse sur 60 schémas passerait. Le test « date mal formée » (lignes 30-36) teste `15/01/2027` mais **pas** `2027-02-30`, qui échoue aujourd'hui (P2-1). | Plan de tests : 1 cas nominal + 1 cas limite par schéma exporté, tests de strip des clés inconnues, tests du message d'erreur, tests des `refine`. |

### 2.3 Tableau P3 (qualité, cohérence, durcissement)

| # | Fichier:ligne | Constat | Justification | Recommandation |
|---|---|---|---|---|
| P3-1 | ex. `:28, :38, :41, :78, :88, :129, :389, :406, :421, :455, :548, :596` | APIs **dépréciées zod v4** : `.email()`, `.url()`, `.uuid()`, `.uuid(...)` utilisées partout. | zod `^4.6.7` marque ces méthodes `@deprecated` (`zod/v4/classic/schemas.d.ts:113-129`) au profit de `z.email()`, `z.url()`, `z.uuid()`. Fonctionnel aujourd'hui, mais dette technique + messages d'erreur moins précis en v4. | Migration progressive vers `z.email()` / `z.url()` / `z.uuid()` (grep de remplacement, mécanique). |
| P3-2 | `:139-140, :150, :169, :175-176, :230` | Nombres **sans bornes** : `montantSaisi`, `montantCalcule`, `mouvementSchema.montant`, `echeanceSchema.montant`, `financementSchema.montantDemande/montantObtenu`, `budgetSchema.montantPrevu`. | `1e308` ou valeurs déraisonnables passent la validation → overflow/type `numeric` en base = 500, ou données aberrantes. (NaN/Infinity sont rejetés par zod v4, donc pas d'ouverture là.) | Bornes `.min(-1e9).max(1e9)` (ou `.multipleOf(0.01)` pour les montants en euros). |
| P3-3 | `:28, :255, :261, :269, :326, :423, :282-286` | Chaînes **sans `.max()`** : `webhookAbonnementSchema.url`, `identifiantsSchema.motDePasse` (login), `pagePubliqueSchema.contenu`, `vitrineInformationsSchema.texte`, valeurs de `reponseQuestionnaireSchema.reponses`, éléments de `cleApiCreationSchema.scopes`, `utilisateurSchema.motDePasse`. | Charge mémoire/stockage bornée uniquement par `request.json()` ; un mot de passe de 10 Mo côté login fait travailler le hash inutilement (coût CPU). | Ajouter des `.max()` raisonnables (url 500, mdp 200, contenu 50 000, réponses 10 000, scope 100). |
| P3-4 | `:93-99` vs `:671` ; `:101-110` vs `:677` | **Incohérence de formats** : `contactSchema.siret` exige `^\d{14}$` et `tvaIntracommunautaire` `^[A-Z]{2}[A-Z0-9]{2,13}$`, alors que `parametresEntiteSchema` accepte `siret` en `max(20)` et `tvaIntracommunautaire` en `max(30)` **libres**. | Deux niveaux de rigueur pour la même donnée métier : les paramètres d'entité (données de facturation !) passent avec n'importe quoi. | Extraire `siretSchema` / `tvaSchema` communs et les réutiliser partout. |
| P3-5 | `:149, :177, :236` | Champs « sens »/« statut »/« état » en **texte libre** (`max(50/50/200)`) alors que le fichier utilise partout des `z.enum` fermés. | Valeurs arbitraires possibles en base (`sens: "n'importe quoi"`), incohérent avec la règle « liste fermée, jamais une valeur libre » (cf. `:471-477`, `:517-524`). | Passer en `z.enum([...])` aligné sur les valeurs réelles des colonnes (à confirmer hors périmètre). |
| P3-6 | `:739-751` | `validerCorps` join les messages **sans chemin de champ** : `issues.map(i => i.message).join(", ")`. | Un client reçoit « Le nom est requis, Date invalide » sans savoir **quel champ** ; et la concaténation n'est pas bornée (nombre d'issues illimité → réponse potentiellement très longue). | Inclure `i.path.join(".")` (ex. `date: Date invalide…`) et borner la longueur du message final. |
| P3-7 | fichier entier (68 objets) | **Aucun `.strict()`** : mode `strip` par défaut de zod. | Double tranchant : (sécurité) les clés inconnues sont **strippées** → pas de mass-assignment **si** la route consomme `validation.donnees` (hors périmètre, à confirmer) ; (qualité) une faute de frappe (`nom_`) est silencieusement ignorée au lieu d'un 400. | Tester que les routes utilisent bien `validation.donnees` (audit routes dédié) ; envisager `.strict()` sur les PATCH pour détecter les typos. |
| P3-8 | `:455-460` (et `:508-513`) | `slug` : `.regex(...)` **avant** `.max(100)` — l'ordre fait remonter l'erreur « Slug invalide » pour une entrée de 10 000 caractères, jamais l'erreur de longueur. | Messages d'erreur trompeurs pour l'utilisateur ; sans impact de sécurité (regex linéaire). | Placer `.max(100)` avant `.regex(slugRegex)`. |
| P3-9 | `:420-424` | `cleApiCreationSchema.scopes: z.array(z.string())` — éléments de format libre, non bornés ; la liste fermée est vérifiée « dans la route » (commentaire `:417-419`). | Défense en profondeur déléguée : si une route oublie le contrôle `api-publique-scopes.ts`, des scopes arbitraires sont créés. | Valider au moins le motif `table:droit` dans le schéma (`regex /^[a-z_]+:(lecture|ecriture|suppression)$/`) en plus du contrôle de liste. |
| P3-10 | `:577-581` | `executionModuleClientSchema.entree: z.unknown()` — charge d'entrée totalement libre et illimitée. | Par design (paramètre polymorphe exécuté côté serveur), mais c'est la porte la plus large du fichier : toute borne dépend de la fonction exportée elle-même. | Documenter explicitement que `entree` doit être re-validé par la fonction exécutée ; borner la taille globale du corps côté route (hors périmètre). |

### 2.4 Tableau Info (constats neutres / hors périmètre / points de vigilance)

| # | Fichier:ligne | Constat | Justification |
|---|---|---|---|
| I-1 | `:739-751` | **Corps vide / JSON invalide** : hors de la portée du helper. | `validerCorps` reçoit `unknown` et rejette proprement `null`/`undefined`/string (z.object → « expected object »), donc ces cas donnent bien 400 **si** la valeur arrive au helper ; en revanche `await request.json()` **lève** sur corps vide/JSON cassé **avant** l'appel. La couverture de ce cas dépend du `try/catch` des routes → hors périmètre, à vérifier dans l'audit des routes. |
| I-2 | `:739-751` | Typage : `schema: z.ZodType<T>` + union discriminée `{succes:true, donnees:T} \| {succes:false, erreur:string}` — correct et strict en zod v4 (`ZodType<out Output, out Input>` covariant). | Aucun `any`/`unknown` fuite dans le type de retour ; `T` = type de **sortie** (donc `.default()` lignes 477/496 typés correctement). |
| I-3 | n/a (vérif. `zod/v4/core/schemas.js:686`) | `z.number()` v4 **rejette `NaN` et `Infinity`**. | Pas de fail-open numérique sur les montants (contrairement à zod v3 qui acceptait `Infinity`). |
| I-4 | `:7-9, :93-99, :104-107, :449` | **Aucun ReDoS** : toutes les regex du projet sont linéaires (`^\d{4}-\d{2}-\d{2}$`, `^\d{14}$`, `^[A-Z]{2}[A-Z0-9]{2,13}$`, `slugRegex = /^[a-z0-9]+(-[a-z0-9]+)*$/`). | Aucun quantificateur imbriqué ni alternance ambiguë ; la segmentation du slug est déterministe (le second bloc exige un `-` initial). La validation `email`/`url` de zod v4 est une implémentation dédiée, pas une regex projet. |
| I-5 | `:733-737` + usage `configuration-initiale/import/route.ts:43-45` | `importSoldeOuvertureRequestSchema.lignes` est laxiste (`z.record(z.string(), z.unknown())`, max 5000) **mais** chaque ligne est re-validée ensuite par `importSoldeContact/Materiel/TresorerieSchema`. | Fail-open évité par conception (validation en deux temps) — constat d'usage tiré du grep, routes hors analyse fine. |
| I-6 | `:276-288` | `utilisateurSchema.role` est un `z.enum` **sans `"editeur"`**. | Volontaire (AGENTS.md : rôle éditeur non assignable via l'UI) — comportement confirmé, à ne pas « corriger ». |
| I-7 | routes (hors périmètre) | Les 100+ appels `validerCorps(...)` repassent par `await request.json()` (grep) ; rien ne prouve dans ce périmètre que chaque route consomme `validation.donnees` plutôt que le corps brut. | Si une route faisait `{...await request.json()}`, le strip de zod serait contourné (mass-assignment). Point de vigilance pour l'audit des routes, pas un constat de ce fichier. |

---

## 3. Points forts

1. **`validerCorps` bien conçu** (`:739-751`) : entrée `unknown` (aucun `any`), sortie typée `T`, résultat discriminé (impossible d'ignorer l'échec côté route), messages d'erreur FR agrégés, pas d'exception propagée (`safeParse`).
2. **Anti-mass-assignment par défaut** : les 68 `z.object` en mode strip + le fait que le helper renvoie la **donnée parsée** (et non l'entrée brute) protègent contre l'injection de colonnes non voulues, à condition que les routes consomment `validation.donnees` (I-7).
3. **zod v4.6.7** : `NaN`/`Infinity` rejetés sur tous les `z.number()` (I-3) ; `z.record` à deux arguments conforme v4 (`:324`, `:736`) ; aucune API v3-only résiduelle (pas de `.errorMap`, `z.record` mono-arg, etc.).
4. **Enums fermés systématiques** pour les statuts, rôles, priorités, types de documents, capacités (`CAPACITES_DISPONIBLES` via `modules-capacites`, D3) et événements webhook (`EVENEMENTS_WEBHOOK_DISPONIBLES`, `:22-25`) : jamais de valeur libre là où le domaine est connu.
5. **Borages constants** : `.trim()` + `.min(1)` + `.max(N)` sur la quasi-totalité des chaînes ; `.uuid()` sur toutes les FK ; bornes intelligentes ailleurs (`annee` 2000-2100, `taux` 0-100, `tauxReserve` 0-1, `delaiRelanceJours` 1-90, `signataires` max 50, `lignes` max 5000).
6. **Centralisation des dates** (`dateSchema`, commentaire `:4-6`) et du verrouillage optimiste (`champVersion`, `:15-17`) : un seul motif, un seul objet à `.extend()` — design économe et auditable.
7. **Contraintes métier exprimées dans le schéma** : exclusivité des liens de rapprochement (`refine`, `:211-224`), acceptation explicite de la charte (`versionGuidelineAcceptee`, `:480-483`), panier non vide (`:548`), capacités approuvées ⊆ demandées commenté (`:489-491`).
8. **Messages d'erreur français** homogènes et destinés à l'utilisateur final (pas de texte brut d'anglais zod).

---

## 4. Recommandations priorisées

| Priorité | Action | Constats couverts | Effort |
|---|---|---|---|
| **1** | Rendre `dateSchema` valideur calendrier réel (+ test `2027-02-30` rejeté) et remplacer les dates libres (`pagePubliqueSchema.date`, `documentMetaSchema.dateDocument`) par `dateSchema` | P2-1, P2-3 | Faible |
| **2** | Compléter le `refine` de `rapprochementLigneSchema` (aucun lien si statut ≠ rapproche, comptage `""` inclus) + 2 tests | P2-2 | Faible |
| **3** | Séparer schéma de création / d'édition pour `utilisateurSchema.motDePasse` (éliminer le literal `""` à la création) | P2-5 | Faible (route à revoir hors périmètre) |
| **4** | Restriction de schéma `https?://` + `.max(500)` sur `webhookAbonnementSchema.url` (et idem `siteWeb`, `urlRessource`) | P2-4 | Faible |
| **5** | Plan de couverture : 1 nominal + 1 limite par schéma (68), tests de strip de clés inconnues, tests du message d'erreur, tests des `refine` | P2-6 | Moyen |
| **6** | Bornes numériques sur tous les montants ; `.max()` sur les chaînes non bornées (P3-2, P3-3) | P3-2, P3-3 | Faible |
| **7** | Unifier SIRET/TVA en schémas communs réutilisés par `contactSchema` et `parametresEntiteSchema` | P3-4 | Moyen |
| **8** | Chemin de champ dans les messages de `validerCorps` + longueur bornée | P3-6 | Faible |
| **9** | Migration des APIs dépréciées `z.email()/z.url()/z.uuid()` ; ordre `.max()` avant `.regex()` sur le slug ; passer `sens`/`statut`/`etat` en enums | P3-1, P3-5, P3-8 | Moyen, mécanique |
| **10** | Audit des routes (hors périmètre ici) : consommation de `validation.donnees`, `try/catch` sur `request.json()`, `strict` sur PATCH, contrôle des scopes API | I-1, I-7, P3-7, P3-9 | Moyen |

---

## 5. Décompte

**0 P1 / 6 P2 / 10 P3 / 6 Info**
