# Audit P1 — Vérification de jeton API publique (lecture seule)

**Réf. coord :** ff3b · **Date :** 2026-12-30 · **Nature :** audit LECTURE SEULE, aucun correctif appliqué.
**Mémoire libre au lancement :** `FreePhysicalMemory=5275864` KB (~5,0 Go).

## 1. Périmètre

**Module principal retenu : `src/lib/jeton-api-publique.ts`** (170 lignes) — c'est le module qui
contient la vérification cryptographique Ed25519 du jeton Bearer
(`verifierJetonApiPublique`, lignes 127-170) et son émission (`signerJetonApiPublique`,
lignes 107-125). C'est aussi le seul des candidats proposés (`api-publique*.ts`,
`jeton-api-publique.ts`) qui porte effectivement la vérif Ed25519.

**Test lu intégralement :** `src/lib/jeton-api-publique.test.ts` (188 lignes).

**Contexte de lecture (non modifié) :**
- `src/lib/autorisation.ts:304-351` — chaîne d'appel réelle : `obtenirJetonApiPublique`
  (parsage `Authorization` + contrôle `clientId`) et `verifierDroitApiPublique` (401/403) ;
- `src/lib/api-publique-scopes.ts` (liste fermée des scopes) + son test ;
- Routes `/api/public/*` et `/api/public/v1/*` (grep, ordre `verifierDebit` → auth) ;
- `src/lib/api-publique-v1.ts:66-82` (double wrapper `verifierDroitApiV1`, contexte) ;
- `src/lib/env.ts` (déclaration des variables de clé) — sans écriture.

Zones hors périmètre respectées (contacts, documents, prospection, support, webhooks, vitrine,
finance lot 25, `src/lib/auth.ts`, store/panier/commander) : consultées uniquement par grep
de structure, jamais analysées en profondeur.

## 2. Constats

### P1 — aucun

Aucun défaut de sévérité P1 : pas d'accès non authentifié, pas de falsification de jeton
possible, pas de fuite de clé, pas de contournement de scope démontrable par un attaquant
externe. Le contrôle est en gros conforme (détails ci-dessous).

### P2 — 2 constats

**P2-1 — Payload non validé après signature : expiration en fail-open, 500 possibles.**
`src/lib/jeton-api-publique.ts:146-155`
Le payload est récupéré par `JSON.parse(...) as JetonApiPublique` : cast de type pur, **aucune
validation runtime** des champs. Trois conséquences :
1. `src/lib/jeton-api-publique.ts:155` — `payload.expiresAt < Date.now()` : si `expiresAt` est
   absent ou non numérique (JSON signé mais non conforme), `undefined < Date.now()` vaut `false`
   → **le jeton est accepté indéfiniment** (fail-open sur le contrôle d'expiration) ;
2. `src/lib/jeton-api-publique.ts:155` — si le JSON signé est `null` ou un primitif,
   `payload.expiresAt` lève un `TypeError` **non intercepté** (le `try/catch` couvre uniquement
   le `JSON.parse`, lignes 147-153) → l'exception remonte jusqu'à la route → **500 au lieu de 401** ;
3. `src/lib/autorisation.ts:317` — si `scopes` est absent ou non tableaux,
   `scopes.includes(...)` lève un `TypeError` → **500 au lieu de 403** dans
   `verifierDroitApiPublique` et `verifierDroitApiV1`.

Justification de P2 et non P1 : le prérequis est une **signature Ed25519 valide** (clé du
registre central) — un attaquant externe ne peut pas fabriquer un tel payload ; le défaut est
donc un fail-open/fail-crash de défense en profondeur sur un émetteur défaillant, un futur
réémetteur divergent ou une corruption, pas une vulnérabilité exploitable à distance.
*Recommandation :* appliquer après vérification de signature un schéma zod léger
(`jti?` string, `clientId` string non vide, `scopes` array de strings, `expiresAt` number) et
rejeter (`null`) sur échec ; au minimum exiger `typeof payload.expiresAt === "number"` avant
la comparaison.

**P2-2 — Aucun test du contrôle `clientId === CLIENT_ID` ni du parsage Bearer.**
`src/lib/autorisation.ts:320-351` (module non testé)
Le contrôle inter-tenants le plus sensible du chemin (`jeton.clientId !== process.env.CLIENT_ID`,
ligne 327) et le parsage de l'en-tête (lignes 321-324) n'ont **aucun test unitaire** :
`src/lib/autorisation.test.ts` ne mentionne ni `obtenirJetonApiPublique` ni
`verifierDroitApiPublique` (grep sans résultat) ; `src/app/api/public/contacts/route.test.ts:15`
se contente de **mocker** la fonction. Dans `src/lib/jeton-api-publique.test.ts`, le cas
« signataire invalide » (ligne 74) et « jeton expiré » (ligne 65) sont couverts, mais le cas
« clientId différent » (jeton signé du client A accepté par le conteneur du client B) ne l'est
nulle part — or c'est précisément la garantie documentée en `src/lib/autorisation.ts:304-311`.
*Recommandation :* tests unitaires de `obtenirJetonApiPublique` (jeton valide du bon client →
ok ; clientId différent → `null` ; `CLIENT_ID` absent → `null` ; sans en-tête, sans schéma,
mauvaise casse) et de `verifierDroitApiPublique` (401 jeton absent/invalide, 403 scope absent,
`null` quand autorisé).

### P3 — 2 constats

**P3-1 — Schéma `Bearer` sensible à la casse.**
`src/lib/autorisation.ts:322`
`entete.startsWith("Bearer ")` rejette `bearer <jeton>` ou `BEARER <jeton>` : RFC 7235, le
schéma d'authentification est insensible à la casse. Le refus est *fail-closed* (401, aucun
risque de sécurité) mais non conforme et déroutant pour certains clients HTTP.
*Recommandation :* matcher avec une regex insensible à la casse, ex.
`/^bearer\s+(\S+)$/i`, et ajouter les cas de figure d'en-tête (casse, jeton vide, espaces
multiples) aux tests demandés en P2-2.

**P3-2 — Les scopes du jeton ne sont pas re-filtrés contre la liste fermée à la vérification.**
`src/lib/autorisation.ts:312-318` (avec `src/lib/api-publique-scopes.ts:7-14`)
`estAutoriseParScope` fait un `includes` strict sur les scopes **tels quels** : le déni par
défaut sur une table/droit inconnu est correct (aucune correspondance possible avec une
demande hors périmètre), mais la liste fermée `SCOPES_API_PUBLIQUE_DISPONIBLES` n'est
appliquée **qu'à l'émission** (`src/app/api/cles-api/route.ts:83`,
`src/app/api/parametres-api/cles/route.ts:38`) et jamais à la vérification. Un jeton signé
portant un scope hors liste (base de clés corrompue, régression future d'un émetteur) serait
honoré tel quel. Le format de jeton n'a pas de contrôle d'appartenance à la liste côté
vérification (défense en profondeur).
*Recommandation :* intersecter `jeton.scopes` avec `SCOPES_API_PUBLIQUE_DISPONIBLES` dans
`obtenirJetonApiPublique` ou `estAutoriseParScope` (coût nul, six entrées).

### Info — 7 constats

**Info-1 — Segments de jeton supplémentaires ignorés.**
`src/lib/jeton-api-publique.ts:130`
`jeton.split(".")` déstructure sans compter : `data.sig.troisième` est accepté si `data.sig`
est valide. Non exploitable (c'est `data`, le segment vérifié, qui est signé), mais le parsing
est permissif. *Recommandation :* exiger exactement deux segments.

**Info-2 — Pas de `nbf`.**
`src/lib/jeton-api-publique.ts:19,28-29`
Seule l'expiration absolue (`expiresAt`, durée 1 h) est gérée ; aucun `nbf`. Acceptable :
émission = usage immédiat, durée courte, pas de jeton pré-émis. *Recommandation :* rien à
faire tant que le modèle d'émission inchangé ; documenter si un diffusé différé apparaît.

**Info-3 — Comparaison `clientId` non constant-time.**
`src/lib/autorisation.ts:327`
`!==` sur string. Le `clientId` n'est pas un secret et la comparaison n'intervient
qu'**après** vérification Ed25519 (aucun oracle adaptable côté attaquant) : risque
négligeable. *Recommandation :* optionnelle (`timingSafeEqual` sur buffers égalisés) si l'on
veut aligner sur une politique « constant-time partout ».

**Info-4 — Liste de révocation en mémoire, par processus.**
`src/lib/jeton-api-publique.ts:41-51`
Store `Map` local : remis à zéro au redémarrage, non partagé entre instances, plafond 5 000
entrées évacuées FIFO. Déjà documenté en commentaire (lignes 41-46). *Recommandation :* suivi
de la décision « store partagé » annoncée en commentaire.

**Info-5 — `jti` optionnel : jetons non révocables individuellement.**
`src/lib/jeton-api-publique.ts:159-163`
Un jeton signé sans `jti` reste accepté (rétrocompatibilité délibérée, testée
`src/lib/jeton-api-publique.test.ts:142-154`) : ces jetons ne peuvent pas être révoqués avant
leur expiration (1 h max). Comportement documenté et testé — aucun changement requis.

**Info-6 — Double wrapper d'autorisation publique.**
`src/lib/api-publique-v1.ts:66-82` vs `src/lib/autorisation.ts:332-351`
Deux fonctions, même cœur (`obtenirJetonApiPublique` + `estAutoriseParScope`), formats
d'erreur différents (problem+json vs `{ error }`) — intentionnellement documenté
(`api-publique-v1.ts:66-68`). Risque de divergence faible mais réel si l'un des deux évolue
seul. *Recommandation :* garder le cœur unique partagé (déjà le cas) et le test commun.

**Info-7 — Clés API publique typées `texte` et non `secret` dans le schéma env.**
`src/lib/env.ts:70-71`
`API_PUBLIQUE_CLE_PRIVEE` / `API_PUBLIQUE_CLE_PUBLIQUE` passent par `texte` (aucun contrôle
placeholder/longueur) alors que `SESSION_SECRET`, `DB_PASSWORD`, `CLES_API_CLE_INTERNE` sont en
`secret` (`env.ts:38-49`). Vérifié : **aucune valeur n'est journalisée** — les messages
d'erreur ne contiennent que le nom de la variable (`env.ts:191-199`), et aucun `console.*`
ne touche aux en-têtes ou aux clés (grep sans résultat). *Recommandation :* passer la clé
privée en `secret` pour la cohérence (placeholder `changez-moi` rejeté au démarrage).

## 3. Points forts

1. **Pas d'attaque par confusion d'algorithme** : le format de jeton ne contient **aucun
   champ `alg`** (`src/lib/jeton-api-publique.ts:112-124`, données.signature en base64url) et
   la clé est épinglée par l'environnement (`clePublique()`, lignes 99-105). Vérifié
   expérimentalement : `crypto.verify(null, …)` sélectionne l'algorithme d'après le **type de
   clé** (Ed25519 ici), une clé RSA forcée lèverait `ERR_OSSL_INVALID_DIGEST` en cas de
   tentative de `sha256` sur une clé Ed25519 — aucune voie de confusion depuis le jeton.
2. **Signature vérifiée avant toute interprétation** : `src/lib/jeton-api-publique.ts:133-144`
   (vérif) précède le `JSON.parse` (146-153) — aucun champ non signé n'est jamais lu.
3. **Échec fermé uniforme** : toute anomalie (jeton malformé, signature invalide, clé d'env
   absente ou mal formée — `clePublique()` est appelée **dans** le `try`, ligne 137, expiration,
   révocation) renvoie `null` → **401**, jamais de 500 depuis le parsing. L'en-tête malformé
   (`src/lib/autorisation.ts:321-325`) aussi : `null` → 401.
4. **Pas d'oracle d'erreur, pas de fuite** : message unique générique
   (`src/lib/autorisation.ts:341`) qui masque signature/expiration/révocation ; grep sans
   résultat pour tout `console.*` sur `authorization` / clés ; messages d'erreur d'env
   limités au nom de variable (`src/lib/env.ts:191-199`) ; clé privée jamais présente côté
   conteneur client (commentaire `jeton-api-publique.ts:9-14`, conforme au déploiement).
5. **Constant-time sur la vérification cryptographique** : la comparaison de signature est
   déléguée à `crypto.verify` (Ed25519, constant-time) ; `exp` et le jti ne sont lus
   qu'après validation, donc non fiables pour un oracle temporel adaptatif.
6. **Limiteur appelé avant toute vérification de jeton** : `verifierDebit` précède
   `verifierDroitApiPublique` dans les routes (ex.
   `src/app/api/public/evenements/route.ts:15-18`) → le coût CPU des vérifications Ed25519
   invalides est borné par IP avant la signature.
7. **Expiration + révocation gérées** : `expiresAt` contrôlé (ligne 155), liste de révocation
   par `jti` avec purge TTL alignée et plafond (lignes 56-66), testée (purge, isolation,
   révocation immédiate).
8. **`clientId` bien contrôlé** : `src/lib/autorisation.ts:327` compare à `CLIENT_ID` **de ce
   conteneur** ; si `CLIENT_ID` est absent, `undefined !== string` → toujours refusé
   (fail-closed). Jeton du client A jamais accepté par le conteneur B — sauf P2-2 (non testé).
9. **Couverture du cœur cryptographique réelle** : signataire invalide
   (`jeton-api-publique.test.ts:74`), expiré (65), altéré (36), payload falsifié après
   signature (44), malformé (61), révocation/isolation/purge (104-188), `jti` absent
   documenté (142) — 14 tests ciblés sur le module.
10. **Typage strict** : `JetonApiPublique` exporté et commenté, retours `JetonApiPublique |
    null`, pas de `any`, `Droit` restreint aux trois droits dans les signatures publiques
    (`src/lib/api-publique-v1.ts:72`).

## 4. Recommandations priorisées

1. **(P2-1)** Valider le payload **après** la signature (schéma zod léger : `clientId`,
   `scopes: string[]`, `expiresAt: number`, `jti?`) et rejeter sur échec — corrige le
   fail-open d'expiration et les 500 `TypeError`.
2. **(P2-2)** Ajouter les tests de `obtenirJetonApiPublique` (clientId différent/absent,
   variations d'en-tête `Authorization`) et de `verifierDroitApiPublique` (401 / 403 / autorisé).
3. **(P3-1)** Rendre le schéma `Bearer` insensible à la casse (RFC 7235), en conservant le
   refus fail-closed.
4. **(P3-2)** Intersecter les scopes du jeton avec `SCOPES_API_PUBLIQUE_DISPONIBLES` à la
   vérification (défense en profondeur, coût nul).
5. **(Info-1/Info-7)** Exiger exactement deux segments dans le jeton ; passer
   `API_PUBLIQUE_CLE_PRIVEE` en `secret` dans `src/lib/env.ts`.
6. **(Info-4)** Suivre la décision store partagé pour la révocation multi-instances, déjà
   tracée en commentaire.

**Bilan : 0 P1 / 2 P2 / 2 P3 / 7 Info.**
