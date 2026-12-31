# Audit P1 — `src/lib/api-publique-scopes.ts` (lecture seule)

**Agent** : sous-agent audit — **Date** : 2026-02-10 — **Verdict** : 0 P1 / 1 P2 / 3 P3 / 5 Info

## Périmètre

- **Cible auditée (lecture seule)** : `src/lib/api-publique-scopes.ts` (20 lignes) et `src/lib/api-publique-scopes.test.ts` (16 lignes).
- **Contexte de lecture seule utilisé** : `src/lib/autorisation.ts` (`estAutoriseParScope`, `verifierDroitApiPublique`, `Droit`), `src/lib/api-publique-v1.ts` (`verifierDroitApiV1`), `src/lib/jeton-api-publique.ts`, `src/lib/validation.ts` (schéma clé), routes `/api/public/*` et `/api/public/v1/*` + `/api/cles-api`, `/api/parametres-api/cles` (grep et lecture).
- **Contraintes respectées** : aucune écriture de code source, aucun npm/test, aucun commit ; seul fichier écrit = ce livrable. Zones interdites (contacts/module, documents, prospection, support, webhooks, vitrine, finance lot25, `src/lib/auth.ts`, `store/panier/commander`) non touchées.
- **Mémoire** : `FreePhysicalMemory = 4 936 432 KB` (`wmic OS get FreePhysicalMemory /Value`).
- **Méthode** : lecture intégrale des 2 fichiers cibles + traçage complet du cycle de vie d'un scope (création de clé → émission de jeton → vérification de route → documentation OpenAPI) et bijection scopes ↔ routes réelles.

## Constats

### P1 — Aucun

Aucun constat de gravité P1. La liste est **réellement fermée** et le déni par défaut tient sur les deux couches :

1. `scopeValide` (`src/lib/api-publique-scopes.ts:18-20`) fait un `includes` sur un tableau `as const` → toute entrée inconnue renvoie `false` (type guard `valeur is ScopeApiPublique`).
2. Les seuls chemins d'écriture de `clesApi.scopes` valident chaque scope contre cette liste : `src/app/api/cles-api/route.ts:83-89` et `src/app/api/parametres-api/cles/route.ts:38-44` (400 `Scope(s) inconnu(s)`). Aucun autre écriturier de `scopes` trouvé (grep `scopes : [` : uniquement des fixtures de tests).
3. L'exécution ne dépend jamais de la liste : chaque route appelle `verifierDroitApiPublique(request, "<table>", "<droit>")` (`src/lib/autorisation.ts:332-351`) ou `verifierDroitApiV1` (`src/lib/api-publique-v1.ts:69-82`) avec `table`/`droit` **codés en dur**, puis `estAutoriseParScope` compare la chaîne exacte `${table}:${droit}` (`src/lib/autorisation.ts:312-318`). Une entrée inconnue ou malformée dans un jeton ne peut donc jamais ouvrir une route : **fail-closed**.

### P2

**P2-1 — `contacts:lecture` (et `billets:lecture`) : scope à granularité « table entière » donnant un export en masse de données personnelles non paginé.**
- **Fichiers:lignes** : `src/lib/api-publique-scopes.ts:13` (`"contacts:lecture"`), `src/lib/api-publique-scopes.ts:11` (`"billets:lecture"`) ; conséquence dans `src/app/api/public/contacts/route.ts:19` (`db.select().from(contacts)` — toutes les colonnes, aucune pagination) et `src/app/api/public/billets/route.ts:17` (`db.select().from(billets)` — idem).
- **Justification** : la table `contacts` porte des données personnelles nom/ e-mail / téléphone / `accepteEmails` (`src/db/schema-metier.ts:99-112`) et `billets` expose l'historique d'achats rattaché (`contactId`, `prix`, `dateAchat`). Le modèle de scope `table:droit` ne connaît ni sélection de colonnes ni filtre de lignes : un **seul** scope accordé = dump complet de la table en un appel, y compris via le chemin legacy non paginé. C'est un choix délibéré et documenté (avertissement RGPD `src/app/api/public/contacts/route.ts:7-11` : « n'est à accorder qu'à une intégration qui en a réellement besoin »), ce qui exclut le P1, mais l'export en masse reste le principal risque résiduel de ce fichier.
- **Recommandation** : (a) faire déléguer les routes legacy `/api/public/contacts` et `/api/public/billets` vers les options déjà présentes sur `/v1` (pagination par curseur + sélection de champs, `src/lib/api-publique-v1.ts:135-197`) ; (a bis) ou restreindre explicitement les colonnes renvoyées (ne jamais renvoyer `telephone`/`accepteEmails` si inutile) ; (b) conserver l'avertissement RGPD à l'écran d'attribution des clés ; (c) documenter dans `/api/public/docs` que `contacts:lecture` est un export complet.

### P3

**P3-1 — La liste fermée n'est pas ré-appliquée à l'émission du jeton ni à la vérification (couche manquante, défense en profondeur).**
- **Fichiers:lignes** : `src/lib/autorisation.ts:312-318` (`estAutoriseParScope` : `scopes.includes(...)` sur `string[]` brut), `src/app/api/cles-api/jeton/route.ts:40` (`signerJetonApiPublique(clientId, trouvee.scopes)` — scopes repris de la DB sans re-passer par `scopeValide`), `src/lib/jeton-api-publique.ts:107-125,127-170` (signature/expiration/révocation mais aucune validation de scope).
- **Justification** : la liste fermée n'est appliquée qu'à la **création** des clés et dans la **doc** (`src/app/api/public/docs/route.ts:56`), jamais au moment de signer ni de vérifier. Inoffensif aujourd'hui (tous les `table:droit` vérifiés par les routes sont dans la liste, donc un scope inconnu dans un jeton ne matche jamais rien), mais si une écriture contournée un jour la DB (SQL direct, migration, futur code registre), le jeton emporterait un scope que personne n'a revu.
- **Recommandation** : intersecter les scopes avec `SCOPES_API_PUBLIQUE_DISPONIBLES` soit à l'émission (`signerJetonApiPublique` ou la route `/api/cles-api/jeton`), soit dans `estAutoriseParScope` (`scopeValide(table + ":" + droit) && scopes.includes(...)`) — une ligne, fail-closed.

**P3-2 — Le typage TS n'empêche pas une entrée malformée dans la liste.**
- **Fichiers:lignes** : `src/lib/api-publique-scopes.ts:7-14` (`as const` : n'importe quel littéral string compile) et `:16` (`ScopeApiPublique` en devient membre).
- **Justification** : `"evenements:admin"`, `"evenementslecture"` ou `"contacts:ecriture"` sont des littéraux valides TypeScript ; le type `Droit = "lecture" | "ecriture" | "suppression"` (`src/lib/autorisation.ts:7`) n'est pas réutilisé, la grammaire `table:droit` n'est pas typée. Conséquence limitée (fail-closed : un scope mort ne matche aucune route, donc pas d'escalade de privilège) mais silencieuse : scope accordé par l'admin qui renvoie 403 à vie, et liste OpenAPI faussée.
- **Recommandation** : typer avec un type template literal dérivé (`\`${string}:${Droit}\`` au minimum, ou mieux : dériver la liste d'un `Record<table, Droit[]>`), ou ajouter une regex dans `scopeValide` (`/^[a-z_]+:(lecture|ecriture|suppression)$/`) pour que l'entrée malformée soit rejetée à la création de clé avec une erreur claire.

**P3-3 — Tests : le déni par défaut est verrouillé, mais ni le contenu exact de la liste, ni la grammaire, ni la cohérence scope↔route.**
- **Fichiers:lignes** : `src/lib/api-publique-scopes.test.ts:5-15` (3 tests : accepte `evenements:lecture`, rejette `utilisateurs:lecture`, rejette une chaîne arbitraire) ; duplication du filtre `src/app/api/cles-api/route.ts:83` et `src/app/api/parametres-api/cles/route.ts:38` ; justification discutable du schéma zod `src/lib/validation.ts:417-423`.
- **Justification** : le test de rejet d'une entrée inconnue est le bon test de déni par défaut ✔, mais (a) rien ne verrouille la **liste exacte** (un `toEqual([...6 scopes])` empêcherait une modification accidentelle non revue), (b) aucun test ne vérifie que chaque entrée matche la grammaire `table:droit` avec un droit valide, (c) aucun test ne vérifie la bijection scope ↔ route (un scope orphelin ou une route ajoutée sans scope passerait inaperçu), (d) la logique `filter(!scopeValide)` est dupliquée dans 2 routes : un futur 3e chemin de création de clé pourrait l'oublier. Le commentaire `validation.ts:419` (« un zod enum figerait la liste ») est discutable : `z.enum(SCOPES_API_PUBLIQUE_DISPONIBLES)` référence le const et suivrait la liste.
- **Recommandation** : ajouter un test `expect(SCOPES_API_PUBLIQUE_DISPONIBLES).toEqual([...])`, un test de grammaire par entrée, factoriser un helper `validerScopes(scopes): string[] | null` (ou dériver `z.enum` de la liste) appelé par les deux routes.

### Info

**Info-1 — Bijection stricte scopes ↔ routes réelles : aucun scope orphelin, aucune route scopée sans scope.**
Les 6 scopes déclarés (`src/lib/api-publique-scopes.ts:8-13`) correspondent exactement aux vérifications trouvées : `evenements:lecture`/`ecriture` (`/api/public/evenements/route.ts:18,30` + `/v1:41,92`), `lieux:lecture` (`/api/public/lieux/route.ts:13` + `/v1:26`), `billets:lecture`/`ecriture` (`/api/public/billets/route.ts:14,26` + `/v1:37,88`), `contacts:lecture` (`/api/public/contacts/route.ts:16` + `/v1:40`). Aucun scope déclaré sans route, aucune route sans scope. Recommandation : pérenniser par un test de cohérence (P3-3).

**Info-2 — Aucun scope `suppression` n'est exposé et aucune route publique DELETE/PUT n'existe** : la surface en écriture de l'API publique se limite à POST (`evenements`, `billets`), conforme au cadrage D1-D5. Recommandation : conserver cette règle explicite lors de toute évolution (ex. refuser par défaut tout `*:suppression` sauf décision tracée).

**Info-3 — Deux routes sont volontairement hors modèle de scope, de façon documentée et cohérente** : `/api/public/demandes-amelioration` POST (jeton valide quel que soit le scope — `route.ts:39-74`, choix explicité `schema-metier.ts:654-660`) et GET (session + MATRICE `demandesAmelioration:lecture`, `route.ts:26-29`), plus `/api/public/docs` (anonyme mais limité en débit, `docs/route.ts:43-47`). La doc OpenAPI génère la liste des scopes depuis la constante (`docs/route.ts:56`) : **pas de risque de dérive documentation/code**. Recommandation : maintenir cette génération dynamique.

**Info-4 — `ScopeApiPublique` est exporté mais jamais importé ailleurs** (grep : uniquement `api-publique-scopes.ts:16`). Export mort aujourd'hui ; deviendrait utile si P3-2/P3-3 sont appliqués (helper partagé typé). Recommandation : s'en servir dans le helper `validerScopes` plutôt que de l'ajouter à un zod `z.array(z.string())` brut.

**Info-5 — Observation hors périmètre direct** : `src/db/schema-metier.ts:659` documente `origine: "api:<id clé>"` alors que la route écrit la valeur literal `"api"` (`src/app/api/public/demandes-amelioration/route.ts:73`). Aucun impact sécurité (champ de tri), incohérence commentaire/code à trancher par un audit dédié. Recommandation : corriger le commentaire ou la valeur lors du prochain lot sur ce module.

## Points forts

- **Déni par défaut structurel** : `scopeValide` est un type guard sur une liste `as const` (`api-publique-scopes.ts:18-20`) ; toute entrée inconnue est rejetée, testé explicitement (`api-publique-scopes.test.ts:9-15` avec `utilisateurs:lecture` et une chaîne arbitraire).
- **Double indépendance de contrôle** : validation à la création des clés (2 routes, 400 explicite listant les scopes fautifs) **et** vérification à l'exécution sur `table`/`droit` codés en dur — la fermeture ne repose sur aucune seule couche.
- **Liste courte et cohérente** : 6 entrées, aucune doublon, nommage homogène `table:droit` minuscules, droits tous dans `lecture|ecriture` (jamais `suppression`), tables toutes réelles (`schema-metier.ts`).
- **Documentation synchronisée** : `/api/public/docs` construit la description OpenAPI à partir de `SCOPES_API_PUBLIQUE_DISPONIBLES` — impossible qu'elle dérive du code.
- **Prudence RGPD tracée dans le code** : avertissement explicite sur `contacts:lecture` (`contacts/route.ts:7-11`), rate-limiting dédié par scope sur chaque route publique, et commentaires de cadrage (D1-D5) présents à chaque point d'entrée.
- **Côté jeton, au-delà du périmètre** : `clientId === CLIENT_ID` (`autorisation.ts:327`), expiration 1 h + liste de révocation `jti` (`jeton-api-publique.ts:127-167`) — le transport des scopes est lui-même bien verrouillé.

## Recommandations priorisées

1. **(P2-1)** Supprimer l'export en masse non paginé : basculer `/api/public/contacts` et `/api/public/billets` sur la pagination + sélection de champs de `/v1`, ou limiter les colonnes renvoyées — réduit le blast radius d'une clé `contacts:lecture`/`billets:lecture` compromise.
2. **(P3-1)** Ré-appliquer `scopeValide` à l'émission du jeton ou dans `estAutoriseParScope` : une ligne, transforme la liste en vraie frontière exécutée à chaque requête (aujourd'hui elle n'est exécutée qu'à la création de clé).
3. **(P3-2)** Faire respecter la grammaire `table:droit` au typage (type template literal dérivé de `Droit`) et/ou par une regex dans `scopeValide` : rejette bruyamment une entrée malformée à la création au lieu d'un scope silencieusement mort.
4. **(P3-3)** Renforcer les tests : verrouillage `toEqual` du contenu exact de la liste, test de grammaire par entrée, test de bijection scope ↔ route, et factorisation du filtre `scopeValide` dupliqué dans 2 routes (helper typé `validerScopes` ou `z.enum` dérivé de la constante).

---

**Bilan : 0 P1 / 1 P2 / 3 P3 / 5 Info**
