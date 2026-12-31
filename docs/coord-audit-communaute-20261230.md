# Audit P1 lecture seule — Routes `src/app/api/communaute/**` (2026-12-30)

- **Périmètre assigné** : les **8 fichiers `route.ts`** sous `src/app/api/communaute/**` (glob → 8 fichiers, **0 fichier `.test.ts`** ; le périmètre primaire existe → aucun repli requis).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question à l'utilisateur. **Seul fichier créé : `docs/coord-audit-communaute-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Modèle** : `docs/coord-audit-questionnaires-20261230.md` (P1/P2/P3/INFO, `fichier:ligne`, constat + recommandation, chiffres exacts en fin).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/communaute/**` → **8 fichiers `route.ts` = 470 lignes = 11 handlers**)

```
src/app/api/communaute/
├── contributions/
│   ├── route.ts                     70 l.  GET (L14-42) + POST (L44-70)                 2 handlers
│   └── [id]/
│       ├── route.ts                158 l.  GET (L23-52) + PATCH (L59-130) + DELETE (L132-158)  3
│       └── signalements/
│           └── route.ts             46 l.  POST (L12-46)                                 1
├── signalements/
│   └── [id]/
│       └── route.ts                 35 l.  PATCH (L8-35)                                 1
├── moderation/
│   └── route.ts                     43 l.  GET (L12-43)                                  1
└── auth/
    ├── inscription/route.ts         49 l.  POST (L12-49)                                 1
    ├── connexion/route.ts           61 l.  POST (L16-61)                                 1
    └── deconnexion/route.ts          8 l.  POST (L4-8)                                   1
```

- **470 lignes** de code de route (8 fichiers) ; **11 handlers** : **GET ×3, POST ×5, PATCH ×2, DELETE ×1** ; 0 `PUT`, 0 `HEAD`, 0 `OPTIONS`.
- **0 fichier de test** sous le périmètre (grep `*.test.ts` → 0) ; seul `src/lib/communaute-auth.test.ts` (7 tests) couvre les helpers de session.
- Contexte lu (non audité) : `src/proxy.ts` (L1-106), `src/lib/rbac-middleware.ts` (L1-113), `src/lib/communaute-auth.ts` (L1-62), `src/lib/auth.ts` (L1-69), `src/lib/limiteur.ts` (L1-39), `src/lib/validation.ts` (L253-256, L583-625, L739-751), `src/lib/ecriture-auditee.ts` (L34, L70, L119, L138), `src/db/schema.ts` (L457-537), UI `src/app/communaute/**` (10 fichiers), `node_modules/react-dom/cjs/react-dom-client.development.js:3043`.

### Contrôle des locks (scans : **67 signalés → 81 → 82 fichiers `docs/lock-*.md`** au re-scan final, volatils pendant l'audit ; locks actifs 10 → 6 → **4** en quelques minutes)

- **Grep du périmètre (`api/communaute`) dans TOUS les locks → 0 fichier** : aucun lock, actif ou libéré, ne cite `src/app/api/communaute/**`.
- **Lock signalé `r3x9-communaute-auth`** (`docs/lock-audit-r3x9-communaute-auth.md`) : périmètre **`src/lib/communaute-auth.ts`** (fichier de libellé, lu ici en **contexte**, jamais modifié) — **`statut : libéré`** (L6-7, « audit livré » 17:45Z) → **non bloquant, 0 route exclue**.
- **Locks actifs au scan final (statut ≠ libéré), périmètres vérifiés un par un** : `23vr-instrumentation-client` (`src/instrumentation-client.ts`), `3ouu-moi-documents-route` (`src/app/api/moi/documents/route.ts`), `4b17-modules-capacites` (`src/lib/modules-capacites.ts`), `efje-modeles-questionnaires` (`src/lib/modeles-questionnaires.ts`), `t025-migration-doublon-0022` (`drizzle/0022_*`), `t035-modules-client` (`src/lib/modules-client.ts`) — **aucun ne couvre le périmètre**. **Dernier re-scan (avant livraison)** : 82 fichiers, **4 actifs** (`3ouu-documents-route`, `efje-modeles-questionnaires`, `t025-migration-doublon-0022`, `t035-modules-client`) — périmètres inchangés, **toujours 0 lock sur `src/app/api/communaute/**`**.
- **Chevauchements de lecture uniquement** : `src/lib/limiteur.ts` (cité en recommandation T2/T5, lu seul) ; `src/lib/communaute-auth.ts` (lock `r3x9` libéré, lu seul).
- **Résultat : 0 route exclue, 8/8 fichiers auditable.**

---

## Méthode

- **Fichiers lus** : les 8 routes intégralement ; en contexte : `src/proxy.ts`, `src/lib/rbac-middleware.ts`, `src/lib/communaute-auth.ts`, `src/lib/auth.ts`, `src/lib/limiteur.ts`, `src/lib/validation.ts` (schémas communauté), `src/lib/ecriture-auditee.ts`, `src/lib/erreurs-postgres.ts`, `src/db/schema.ts` (L457-537), UI `src/app/communaute/**` (dont `nouveau/page.tsx`, `[id]/page.tsx`, `[id]/formulaire-signalement.tsx`, `mes-contributions/page.tsx`, `moderation/actions-*.tsx`).
- **Grille** : 1) auth/RBAC (helper en tête, `PREFIXES_RBAC`, qui peut publier/modérer/supprimer) · 2) idempotence/écritures (comptage → 404, verrou `version`, double-insert, audit transactionnel) · 3) validation zod + dates `AAAA-MM-JJ` + `request.json()` canonné + `id` UUID + GET bornés · 4) exposition (PII, XSS stockée, méthodes, tests).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Constats transverses (T1-T14) — traités d'abord car impactent toutes les routes

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **T1** | **P1** | `src/app/api/communaute/contributions/[id]/signalements/route.ts:12-45` (+ `limiteur.ts:23-35`) | **Endpoint d'écriture 100 % anonyme, sans rate-limit ni dédoublonnage** : le POST est explicitement public (commentaire L10-11), **grep `estLimite\|enregistrerEchec` dans tout `src/app/api/communaute/**` → 1 seule occurrence** (`auth/connexion/route.ts:11,25`) donc **10/11 handlers non couverts**. Aucune clé d'idempotence, aucun unique partiel, l'UI (`formulaire-signalement.tsx:16-36`) ne désactive pas le bouton → n'importe qui insère `contributions_communaute_signalements` **en illimité** (croissance disque, noyage de la file `GET /moderation` L22-40), sans compte, sans IP ni quota. Même classe de faille que T1 de l'audit questionnaires. | Brancher `estLimite("communaute:signalement:" + ipNormalisee)` (clé cf. T2) + plafond par `(contributionId, ip)` sur 15 min ; dédoublonnage serveur (hash `contributionId+motif+description`, fenêtre 60 s) ou `unique` partiel en migration additive ; désactiver le bouton pendant l'envoi. |
| **T2** | **P2** | `src/app/api/communaute/auth/connexion/route.ts:23` vs `src/app/api/auth/login/route.ts:22-29,45` | **Clé de limiteur construite avec l'en-tête `x-forwarded-for` entier** : `communaute:${request.headers.get("x-forwarded-for") ?? "local"}:${email}` — ni la première valeur, ni le repli `x-real-ip` de `ipCliente()` du login. L'attaquant fait varier l'en-tête (`X-Forwarded-For: 1.2.3.<n>`) et obtient une **clé neuve à chaque requête** → `TENTATIVES_MAX = 5` (`limiteur.ts:6`) devient non pertinent : **brute-force illimité** des mots de passe communautaires. Repli `"local"` en l'absence d'en-tête : clé partagée par email → lockout d'un tiers possible. | Réutiliser `ipCliente()` (extraction 1re valeur + `x-real-ip` + repli neutre) et, plus robuste, privilégier la **dernière** valeur fournie par Traefik (IP réelle) ; tester avec un en-tête variable. |
| **T3** | **P2** | `src/app/api/communaute/contributions/[id]/route.ts:69-129` vs `src/db/schema.ts:500-518` | **Lecture puis écriture sans garde de statut ni verrou** : `obtenirContribution(id)` (L69) puis `UPDATE … WHERE id = id` (L126) **sans `AND statut = 'soumis'`** → TOCTOU : une modification d'auteur en vol **écrase une décision de modération** (remet `statut: "soumis"`, `motifDecision: null`, L122-124 après publication L88), et deux modérateurs se écrasent mutuellement (L83-93). `contributions_communaute` **n'a aucune colonne `version`** (`schema.ts:500-518`) → pas de concurrence optimiste possible en l'état, contrairement à `adherents`/`lieux` (`reponseConflitVersion`, `ecriture-auditee.ts:119`). | Ajouter la garde `and(eq(id), eq(statut, "soumis"))` sur la branche auteur + vérifier le `returning()` (0 ligne → **409**), même chose pour la branche modérateur ; migration additive `version integer NOT NULL DEFAULT 1` si la concurrence est réelle. |
| **T4** | **P3** | `src/app/api/communaute/contributions/[id]/signalements/route.ts:18-25` | **Aucun filtre `statut = "publie"`** alors que le commentaire L10-11 promet « une contribution publiée » : le 404 (L23-25) n'est renvoyé que si l'id n'existe pas → on peut **signaler une contribution `soumis`, `rejete` ou `suspendu`** (pollution de la file de modération, et couple 201/404 utilisable pour confirmer l'existence d'un id déjà deviné). | Exiger `contribution.statut === "publie"` avec le **même** 404 « Introuvable » (pas de message différencié). |
| **T5** | **P2** | `src/app/api/communaute/auth/inscription/route.ts:12-48` + `src/app/api/communaute/contributions/route.ts:44-70` | **Deux écritures sans quota ni limiteur** : (a) l'inscription est **ouverte et illimitée** (0 appel `estLimite`, 0 captcha, 0 vérification d'email — `inscriptionCommunauteSchema`, `validation.ts:585-589`) : chaque compte coûte un `scryptSync` (`auth.ts:13-17`) → coût CPU par requête + création de comptes en masse ; (b) `POST /contributions` n'a **aucun rate-limit** (grep → 0) et aucune unicité (`titre`/`description` non dédupliqués) → un seul compte génère une file de modération illimitée. Chaîne : inscription en masse → flood de la file. | `estLimite("communaute:inscription:"+ip)` + plafond global d'inscriptions/jour ; `estLimite("communaute:contribution:"+contributeurId)` sur le POST ; unicité partielle `(contributeur_id, titre)` si le produit l'accepte. |
| **T6** | **P3** | 6 sites : `contributions/route.ts:51`, `contributions/[id]/route.ts:74`, `contributions/[id]/signalements/route.ts:29`, `signalements/[id]/route.ts:18`, `auth/inscription/route.ts:15`, `auth/connexion/route.ts:17` | **`await request.json()` non canonné** : **0 `try/catch` de parse** dans le périmètre (grep `try {` → 1 seul, `inscription:23`, qui protège l'INSERT, pas le parse) → corps non-JSON ⇒ `SyntaxError` non attrapé ⇒ **500 page HTML** au lieu de **400 `{ error }`** (convention `validerCorps`, `validation.ts:739-751`). Le login ERP, lui, canonne déjà (`api/auth/login/route.ts:32-37`) : la route `connexion` communautaire est **moins robuste que son homologue**. | Canner avec `await request.json().catch(() => null)` + rejet 400 `Corps JSON invalide` sur les 6 sites ; mêmes exceptions DB (FK/22P02) à mapper en 400/409 `{ error }`. |
| **T7** | **P3** | 5 routes `[id]` : `contributions/[id]/route.ts:16,63,136`, `contributions/[id]/signalements/route.ts:21`, `signalements/[id]/route.ts:27` | **`params.id` jamais validé en UUID** → `eq(colonne uuid, "n'importe quoi")` déclenche l'erreur Postgres `22P02` ⇒ **500 non-JSON**, y compris sur les endpoints **publics** (`GET/PATCH/DELETE /contributions/[id]`, `POST …/signalements`). Aucun `z.string().uuid()` sur `params.id` (grep → 0). | Valider `params.id` en UUID et renvoyer **404** (message identique à l'introuvable, pas d'énumération) avant toute requête DB. |
| **T8** | **P3** | `contributions/route.ts:23-28` (`?mine=1`), `contributions/route.ts:36-41` (liste publique), `moderation/route.ts:16-40` (2 listes) | **Aucun GET borné** : grep `\.limit(` dans le périmètre → **2 occurrences, uniquement `.limit(1)` sur une recherche par id** ; les 3 listes (dont la file de modération et la liste publique) reviennent **sans `LIMIT` ni `offset`**. | `.limit()` avec défaut 100 / max 1000 + paramètres `limit/offset` sur les 3 listes (et sur les 2 sous-listes de `/moderation`). |
| **T9** | **P3** | 7 écritures : `contributions/route.ts:57-67`, `contributions/[id]/route.ts:34-39,83-93,114-127,154-156`, `contributions/[id]/signalements/route.ts:35-43`, `auth/inscription/route.ts:24-31` | **Zéro écriture auditée** : grep `creerAvecAudit\|modifierAvecAudit\|supprimerAvecAudit\|supprimerParId` dans le périmètre → **0 occurrence**, alors que `ecriture-auditee.ts:34,70,138` sert ~30 routes du codebase. Conséquence gênante pour une **file de modération** : aucune trace « quel modérateur a publié/rejeté/suspendu, quand, et avec quel motif » (le jeton ne porte que `contributeurId` + `role`, `auth.ts:35-44`), aucune trace avant/après d'une modification d'auteur, et la **suppression cascade des signalements** (`schema.ts:526`, `onDelete: "cascade"`) est invisible du journal. | Faire passer les 7 écritures par `creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit` (migration de code sans changement de contrat) ; compter les filles avant suppression pour consigner le décompte. |
| **T10** | **P3** | `contributions/[id]/route.ts:33-40` + `src/app/communaute/[id]/page.tsx:42-48` | **Compteur `vues` incrémenté par un GET public non authentifié** : chaque requête = 1 `UPDATE … + 1` (`sql\`…+1\``) ; le GET n'est plus idempotent, un robot gonfle le compteur et exécute des écritures DB en volume illimité (0 limiteur, cf. T1). De plus le `RETURNING` peut être `undefined` si la ligne disparaît entre-temps → `NextResponse.json(undefined)` = **200 vide** (L39). | Accepter et documenter (compteur indicatif), ou déporter l'incrément (UPDATE borné `WHERE vues < …`, ou agrégation différée) ; renvoyer la ligne relue, avec 404 si absente. |
| **T11** | **P3** | `src/lib/rbac-middleware.ts:17-46` + `src/proxy.ts:53-54,73-75,96-99` | **`/api/communaute` absent de `PREFIXES_RBAC`** (28 préfixes listés, aucun `communaute`) **et** sous-arbre déclaré public dans `CHEMINS_PUBLICS` → le proxy sort à `proxy.ts:73-75` **avant** `verifierRbacCentralise` (L96-99) : **aucun filet central** sur les 11 handlers, tout repose sur les contrôles de route. Aujourd'hui **11/11 font bien leur contrôle** (voir synthèse Q1), mais l'oubli d'une future route serait **silencieux** — alors que la convention `AGENTS.md` prévoit « toute nouvelle table ajoutée explicitement à la MATRICE ». | Documenter l'exception dans le commentaire de `PREFIXES_RBAC` (« espace communautaire : rôles dédiés, contrôle par route — voir communaute-auth.ts ») et ajouter un test de non-régression qui énumère les routes `src/app/api/**` hors `PREFIXES_RBAC` + hors liste blanche explicite (le même exercice que l'audit `hdz4-couverture-rbac`). |
| **T12** | **P3** | `src/lib/auth.ts:35-44` + `src/lib/communaute-auth.ts:12-24` + `src/proxy.ts:81-91` | **Jeton sans claim de contexte, même `SESSION_SECRET`** pour les cookies `session` et `session_communaute` : le payload est `{userId, role, expiresAt}` sans audience/type → un jeton communautaire copié dans le cookie `session` **passe** la vérification du proxy (HMAC valide) et réciproquement. Atténuation réelle : `estRole()` rejette `contributeur`/`moderateur` (`rbac-middleware.ts:60-70,108`) et chaque route compare `session.role` (ex. `moi/evenements/route.ts:18`) ; résidu : les routes qui ne testent que la **présence** de session. | Ajouter `contexte: "communaute" | "erp"` au payload et le vérifier dans `obtenirSessionCommunaute` ET `obtenirSession` (rejet → 401 → reconnexion, migration transparente). |
| **T13** | **P3** | `src/lib/validation.ts:595-602` + `src/app/communaute/[id]/page.tsx:78-85` | **`z.url()` n'impose aucun schéma** — testé sur `zod@4.6.7` : `javascript:alert(1)` → **true**, `data:text/html,<script>` → **true** ; le champ devient un `<a href={urlRessource} target="_blank">` sur la fiche publique. **Pas d'exécution aujourd'hui** : React **19** bloque les URL `javascript:` à l'affichage (`react-dom-client.development.js:3043` : « React has blocked a javascript: URL as a security precaution »), et `rel="noopener noreferrer"` est bien présent (L81) — mais `data:`/`vbscript:` passent et la protection dépend de la version de React. | Restreindre le schéma côté validation : `.url().refine(u => /^https?:\/\//i.test(u), "URL http(s) requise")` (défense en profondeur indépendante de React). |
| **T14** | **P3** | `src/lib/communaute-auth.ts:19-24` vs `auth/connexion/route.ts:43` + `src/db/schema.ts:491` | **Le flag `actif` n'est jamais revérifié en session** : `obtenirSessionCommunaute` ne fait que vérifier le HMAC (aucune requête DB) → un contributeur désactivé conserve **tous** ses droits (publication, suppression, modération si modérateur) jusqu'à l'expiration du jeton (12 h, `auth.ts:3`). Seul `connexion` teste `actif` (L43). **Note** : grep des mises à jour de `contributeurs_communaute.actif` → **0 occurrence** dans le code (seul `promouvoir-moderateur-communaute.ts` écrit, sur `role`) → **contrôle aujourd'hui mort** : personne ne peut être désactivé. | Décider : soit retirer le champ `actif` (ou le laisser documenté « réservé à un futur outil »), soit revérifier `actif` dans `obtenirSessionCommunaute` lors des écritures (coût : 1 SELECT par requête authentifiée). |

---

## Route A — `GET/POST /api/communaute/contributions` (liste publique + création)

`src/app/api/communaute/contributions/route.ts` (70 lignes) · **2 handlers**.

**Points solides** : session vérifiée en tête du POST (`verifierSessionCommunaute`, L45-47 → 401 JSON) ; le GET `?mine=1` exige aussi la session (L18-20) et **scope par `contributeurId`** (L26) → impossible de voir les soumissions des autres ; sans `mine`, **seul `statut = "publie"`** est sélectionné (L31) → aucune fuite de soumission en attente ; le paramètre `type` est **blanchi** (`=== "module" || === "questionnaire"`, L32-34) — pas d'injection de filtre ; corps validé par `contributionCommunauteSchema` via `validerCorps` (L49-55) → 400 `{ error }` ; **le champ `role` n'est pas dans le schéma ni dans le `values`** (L59-66) → impossible de s'auto-promouvoir ; défaut `statut: "soumis"` (`schema.ts:510-512`) → tout passe par la modération.

- **A1 — P3** (transverse **T8**) : les deux GET sont non bornés (L23-28, L36-41).
- **A2 — INFO** : la liste publique renvoie la **ligne complète** (L28, L41) donc `contributeurId` (UUID interne) et, pour une contribution publiée, `motifDecision` (note éventuelle du modérateur) → voir **T16**.
- **A3 — INFO** : `POST` sans quota, sans unicité de titre, sans garde d'UI (`nouveau/page.tsx:17-47` n'a aucun `disabled`) → **T5** + **T15**.
- Transverses : **T5** (rate-limit), **T6** (`request.json()` L51), **T9** (insert brut L57-67).

## Route B — `GET/PATCH/DELETE /api/communaute/contributions/[id]`

`src/app/api/communaute/contributions/[id]/route.ts` (158 lignes) · **3 handlers**.

**Points solides** : **404 JSON** uniforme pour une contribution non publiée sans session (L47-49, message identique au vrai 404 → pas d'énumération) ; session exigée en tête de PATCH (L64-67 → 401) et de DELETE (L137-140) ; **IDOR bloqué** : ownership vérifié avant toute écriture (PATCH L96-98 → 403, DELETE L147-152 → 403) ; **409 explicite** quand l'auteur tente de modifier une contribution publiée/suspendue (L99-107) ; corps validé dans les **deux** branches du PATCH (L77-80 modérateur, L109-112 auteur) → 400 `{ error }` ; la branche modérateur exige `session.role === "moderateur"` (L76) — **un contributeur ne peut pas emprunter la branche décision** (le `z.object` par défaut **strippe** l'inconnu `statut` de `contributionCommunauteSchema`, `validation.ts:591-604`) ; DELETE renvoie **204** et **404** si absent (L142-145).

- **B1 — P2** (transverse **T3**) : TOCTOU / pas de garde de statut dans le `WHERE` (L69 puis L126), pas de colonne `version` (L83-93 écrasement entre modérateurs).
- **B2 — P3** (transverse **T7**) : `id` non validé en UUID (L16/L63/L136) → 500 sur les 3 handlers, dont un GET public.
- **B3 — P3** (transverse **T6**) : `await request.json()` non canonné (L74).
- **B4 — P3** (transverse **T9**, **T10**) : update décision/update contenu/delete/update `vues` non audités ; incrémentation de `vues` sur GET public (L34-39).
- **B5 — INFO** : le dispatch du PATCH se fait sur `typeof corps.statut === "string"` (L76) **avant** validation → un modérateur qui envoie `{ "statut": 123 }` ou `{}` tombe dans la branche auteur et reçoit **403** au lieu de 400 (incohérence de code d'erreur, pas de faille) ; un modérateur ne peut **jamais** corriger le contenu d'une contribution d'autrui (403 L96-98) — comportement à confirmer comme voulu.
- **B6 — INFO** : la suppression cascade les signalements (`schema.ts:526`) sans trace d'audit (**T9**).

## Route C — `POST /api/communaute/contributions/[id]/signalements` (**public**)

`src/app/api/communaute/contributions/[id]/signalements/route.ts` (46 lignes) · **1 handler** — le plus risqué du périmètre.

**Points solides** : choix produit assumé et commenté (signaler sans compte, L10-11) ; existence de la contribution vérifiée **avant** insert avec 404 JSON (L18-25) ; corps validé par `signalementCommunauteSchema` (L27-33) avec `motif` `min(1)/max(200)` et `description` `max(2000)` → bornes de taille présentes ; `signaleParEmail` facultatif et `.email()` (`validation.ts:614-620`) ; statut par défaut `ouvert` (`schema.ts:532-534`).

- **C1 — P1** (transverse **T1**) : aucune limite de débit, aucun dédoublonnage sur une écriture 100 % anonyme.
- **C2 — P3** (transverse **T4**) : pas de filtre `statut = "publie"` (L18-25).
- **C3 — P3** (transverse **T6**, **T7**) : `request.json()` non canonné (L29), `id` non validé UUID (L21) → 500 public.
- **C4 — INFO** : pas de contrôle de `content-length` (corps borné par zod mais le parse a lieu avant) ; pas de `Allow`/405 maison.

## Route D — `PATCH /api/communaute/signalements/[id]` (décision de modération)

`src/app/api/communaute/signalements/[id]/route.ts` (35 lignes) · **1 handler**.

**Points solides** : **`verifierModerateur` en première instruction** (L12-13 → 401 sans session, 403 pour un simple contributeur) ; corps validé par `decisionSignalementCommunauteSchema` en **enum fermé** (`"traite" | "rejete"`, `validation.ts:623-625`) → 400 `{ error }` (L16-22) ; **comptage → 404** : le `returning()` vide renvoie 404 JSON (L30-32) — c'est le **seul** handler du périmètre qui applique la règle « 0 ligne → 404 » sur une écriture.

- **D1 — P3** (transverse **T7**) : `id` non validé en UUID (L27) → 500 au lieu de 404.
- **D2 — P3** (transverse **T6**) : `request.json()` non canonné (L18).
- **D3 — P3** (transverse **T9**) : update non auditée (L24-28) — la décision « qui a traité le signalement » n'est pas journalisée.
- **D4 — INFO** : aucune machine à états (`ouvert → traite/rejete`) : on peut redécider un signalement déjà traité (idempotent en pratique, sans historique) ; le renvoi de `miseAJour` (L34) inclut `signaleParEmail` (PII) — **modérateur uniquement**, conforme.

## Route E — `GET /api/communaute/moderation` (file d'attente)

`src/app/api/communaute/moderation/route.ts` (43 lignes) · **1 handler**.

**Points solides** : **`verifierModerateur` en tête** (L13-14) → 401/403 JSON, file inaccessible à un simple contributeur ; deux listes cohérentes : `statut = "soumis"` (L19) et signalements `statut = "ouvert"` (L39) avec `INNER JOIN` contribution ; **sélection explicite des colonnes des signalements** (L24-30) : **`signaleParEmail` (PII) n'est pas renvoyé** à la liste → la PII ne transite que sur la décision individuelle (Route D) ; ordonnancement déterministe (`asc(createdAt)`, L20/L40).

- **E1 — P3** (transverse **T8**) : les deux listes non bornées (L16-40).
- **E2 — INFO** : `select()`* sur `contributionsCommunaute` (L17) renvoie `contributeurId` + `motifDecision` — accepté pour un modérateur ; aucune écriture ici (les décisions vivent sur `PATCH /contributions/[id]`) — **API scindée, à documenter** si un client consomme `/moderation` en s'attendant à des actions.

## Route F — `POST /api/communaute/auth/inscription` (public)

`src/app/api/communaute/auth/inscription/route.ts` (49 lignes) · **1 handler**.

**Points solides** : corps validé par `inscriptionCommunauteSchema` (L13-19) — **mot de passe ≥ 12 caractères** (`validation.ts:587`), email `.trim().email()`, `nomAffiche` borné à 100 ; hash `scrypt` avec sel aléatoire (`auth.ts:13-17`) ; **unicité email gérée en 409** (`estViolationUniciteEmail`, L40-46) ; **le jeton de session est créé avec le rôle par défaut `"contributeur"`** (L33) — le champ `role` ni `actif` ni `clientId` ne sont lisibles depuis le corps ; réponse **minimale** `{ ok, nomAffiche }` (L34-37) : **l'email n'est pas réémis** (pas d'écho de PII) ; cookie posé sur la réponse de succès uniquement.

- **F1 — P2** (transverse **T5**) : aucune limite de débit ni quota d'inscription.
- **F2 — P3** (transverse **T6**) : `request.json()` non canonné (L15) — un corps vide/non-JSON → 500 alors que le même cas renvoie 400 côté login ERP.
- **F3 — INFO** : **aucune vérification d'email** (le compte peut être créé avec l'adresse d'un tiers) et **pas de politique de mot de passe** au-delà de la longueur (pas de liste de mots de passe faibles) ; `estViolationUniciteEmail` (`erreurs-postgres.ts:17`) est vrai pour **toute** violation `23505` — exact ici (seule autre unique = PK `id`), à préciser si d'autres contraintes arrivent (**T20**).
- **F4 — INFO** : aucun audit de création (insert brut L24-31, **T9**).

## Route G — `POST /api/communaute/auth/connexion` (public)

`src/app/api/communaute/auth/connexion/route.ts` (61 lignes) · **1 handler**.

**Points solides** : **défense anti-timing complète** : `HASH_FACTICE` calculé une fois (L14) et comparé même si le compte n'existe pas (L38-41) → durée constante, **aucun énumération d'email** ; **rate-limit présent** (`estLimite` L25-30 → 429, `enregistrerEchec` L44, `reinitialiser` L51) — le **seul** du périmètre ; `identifiantsSchema` validé (L17-20) → 400 `{ error }` ; contrôle `actif` (L43) ; réponse minimale `{ ok, role, nomAffiche }` (L54-58) — **jamais le hash ni l'email** ; cookie `httpOnly + sameSite:lax + secure(prod) + maxAge 12 h` (`communaute-auth.ts:30-36`).

- **G1 — P2** (transverse **T2**) : clé de limiteur bâtie sur l'en-tête `x-forwarded-for` **entier** → contournement trivial par variation d'en-tête ; repli `"local"` partagé.
- **G2 — P3** (transverse **T6**) : `request.json()` non canonné (L17) — **le login ERP canonne (`api/auth/login/route.ts:32-37`), pas celui-ci**.
- **G3 — INFO** : `identifiantsSchema` impose `min(1)` sur le mot de passe (pas de longueur min) — normal pour la connexion (le hash existant fait foi).

## Route H — `POST /api/communaute/auth/deconnexion` (public)

`src/app/api/communaute/auth/deconnexion/route.ts` (8 lignes) · **1 handler**.

**Points solides** : volontairement sans session (un jeton périmé doit pouvoir supprimer son cookie, cf. `proxy.ts:5-7`) ; suppression du cookie (`communaute-auth.ts:39-41`) ; réponse JSON `{ ok: true }`.

- **H1 — INFO** : idempotent par nature (2e appel = même réponse) ; pas de `try/catch` inutile ; **`path: "/"`** sur le cookie (`communaute-auth.ts:34`) alors que l'usage est borné à `/communaute` + `/api/communaute` (**T19**).

---

## Hors route — UI, méthodes, tests

- **I1 — INFO · UI sans garde en vol** : `nouveau/page.tsx:17-47`, `formulaire-signalement.tsx:16-36`, `moderation/actions-moderation.tsx:15-22` — aucun `disabled` pendant l'envoi, `setEnvoye(true)`/`router.push` **après** succès seulement → double-clic = double ligne côté serveur (le serveur n'a **aucune** clé d'idempotence) → **T1** (signalements) et **T5** (contributions). → Désactiver le bouton + clé d'idempotence côté serveur.
- **I2 — INFO · XSS stockée : 0 faille** — tout le contenu utilisateur (titre, description, motif, `motifDecision`, `nomAffiche`) est rendu en **enfants React** → échappement automatique (`communaute/[id]/page.tsx:64-85`, `communaute/page.tsx:68-84`, `mes-contributions/page.tsx:57-68`) ; grep `dangerouslySetInnerHTML` dans le périmètre → **0** (les 5 du repo sont `pages-publiques`/`vitrine`/`store` avec `texte-riche`, hors périmètre) ; seul angle restant = `urlRessource` en `href` → **T13** (schéma d'URL, bloqué par React 19 aujourd'hui).
- **I3 — INFO · méthodes** : GET×3, POST×5, PATCH×2, DELETE×1 ; aucun `PUT`/`HEAD`/`OPTIONS` → **405 natif Next** (corps non JSON, sans `Allow` personnalisé) ; comportement standard, aucune fuite.
- **I4 — INFO · tests** : **0 fichier `*.test.ts` sous le périmètre → 0/11 handlers testés** (contrairement à l'audit questionnaires où 13 tests existaient) ; seul `src/lib/communaute-auth.test.ts` (7 tests) couvre la pose/lecture/suppression du cookie. → Tests avec `db` mocké : 401/403/404/400 sur les guards, en priorité le POST public de signalements (**T1**) et les garde-fous PATCH (**T3**).

---

## Synthèse sur les 4 questions du brief

| Question | Réponse | Références |
|---|---|---|
| **1. Auth/RBAC** | **Aucun appel `verifierDroit`** (0/11) : l'espace communautaire a sa **propre** session (`session_communaute`, `communaute-auth.ts`) et sa **propre** matrice binaire `contributeur`/`moderateur` — cohérent avec `proxy.ts:48-54` (sous-arbre déclaré public) et `schema.ts:487` (enum dédiée). **Contrôles en tête** : `verifierSessionCommunaute` (POST contributions L45), `verifierModerateur` (modération L13, signalements/[id] L12) ; **logique propre** sur les 4 handlers de `contributions/[id]` (session + ownership + 404 uniforme) ; **4 handlers volontairement publics** (GET liste, POST signalements, inscription, connexion) + deconnexion → **7/11 avec contrôle explicite, 4/11 publics assumés et documentés**. **Écritures** : *publier/rejeter/suspendre* = `role === "moderateur"` uniquement (L76) ; *modifier* = auteur et seulement si `soumis`/`rejete` (L96-107) ; *supprimer* = auteur **ou** modérateur (L147-152) ; *signaler* = sans compte ; *modérateur* créé **hors UI** (`db/promouvoir-moderateur-communaute.ts`), auto-promotion impossible (champ `role` absent du corps validé). **`PREFIXES_RBAC` : ABSENT** (28 préfixes, aucun `communaute`) → **aucun filet central**, tout repose sur les routes (**T11**). |
| **2. Idempotence / écritures** | **Comptage → 404** : 1/1 uniquement là où c'est possible (`signalements/[id]` L30-32) ; sur `contributions/[id]`, le `returning()` est **supposé non vide** sans vérification (L39, L93, L127) et `DELETE` renvoie 204 après contrôle d'existence préalable (L142-152) ✓. **Verrou optimiste `version`** : **absent** — la table n'a pas de colonne `version` (`schema.ts:500-518`) et **0/5 écritures** ne passe par `reponseConflitVersion` → écrasement mutuel + TOCTOU de statut (**T3**). **Double-insert** : **aucune clé d'idempotence ni unique partiel** sur les 3 créations (contributions, signalements, inscription — seule l'unicité `email` protège l'inscription) et **aucune UI n'a de garde en vol** (**T1**, **T5**, **I1**). **Audit transactionnel** : **0/7 écritures** ne passent par `creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit` (**T9**) ; les écritures sont individuelles (pas de `db.transaction`), mais aucune n'enchaîne 2 tables sauf la cascade FK. |
| **3. Validation** | **Zod `validerCorps` : 6/6 handlers avec corps** (L49, L77/L109, L27, L16, L13, L17) → 400 `{ error }` ✓ ; **dates `AAAA-MM-JJ` : N/A** (grep `dateSchema` dans le périmètre → 0 ; aucun champ date dans les 6 schémas communauté, `validation.ts:585-625`) ; **`request.json()` canonné : 0/6** → 500 HTML au lieu de 400 (**T6**) ; **`id` UUID : 0/5** routes `[id]` → erreur `22P02` → 500 (**T7**) ; **GET bornés : 0/3** listes (grep `\.limit(` → 2 × `.limit(1)` uniquement sur les recherches par id) (**T8**). |
| **4. Exposition / méthodes / tests** | **PII** : emails **jamais renvoyés** par une route (inscription → `{ok, nomAffiche}` L34-37, connexion → `{ok, role, nomAffiche}` L54-58, `motifDecision`/`signaleParEmail` exclus de la liste de modération par select explicite L24-30) ; **aucun `motDePasseHash`** dans aucune réponse ; **expositions résiduelles** : `contributeurId` (UUID) sur les listes **publiques** + `motifDecision` (note interne) visible sur une contribution publiée (**T16**) ; `signaleParEmail` lisible par le modérateur **sans journal d'accès** ; **0 endpoint d'export**. **XSS stockée** : **0** (rendu React échappé, 0 `dangerouslySetInnerHTML`, blocage React 19 des `javascript:`) ; angle restant `urlRessource` = **T13**. **Méthodes** : GET×3 / POST×5 / PATCH×2 / DELETE×1, 405 natif ailleurs (**I3**). **Tests** : **0 test, 0/11 handlers couverts** (**I4**) — « 0 test » est ici **exact**. |

---

## Bilan chiffré (exact)

- **Périmètre** : **8 fichiers `route.ts`**, **470 lignes**, **11 handlers** (GET×3, POST×5, PATCH×2, DELETE×1) ; **0 fichier de test** ; 10 fichiers d'UI concernés sous `src/app/communaute/**` (lus en contexte). Repli : non requis (périmètre primaire présent).
- **Locks** : **82 fichiers `docs/lock-*.md`** au re-scan final (67 signalés au début → 81 → 82 pendant l'audit ; locks actifs 10 → 6 → **4** en quelques minutes), **0 mentionne `src/app/api/communaute`** ; lock `r3x9-communaute-auth` = **libéré** (périmètre `src/lib/communaute-auth.ts`, lu en contexte) → **0 lock actif sur le périmètre, 0 route exclue, 8/8 fichiers auditable**.
- **RBAC** : `verifierDroit` **0/11** (modèle volontairement distinct) · helpers de session en tête **3/11** + logique de session/ownership propre **4/11** + publics assumés **4/11** · `PREFIXES_RBAC` **absent** (`rbac-middleware.ts:17-46`) → 0 filet central · modérateur créé hors UI, auto-promotion **impossible**.
- **Écritures** : **7 écritures DB**, **0 auditées** (`creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit` = 0 occurrence) ; **1/1** comptage → 404 ; verrou `version` **absent** (pas de colonne) ; clé d'idempotence **0/3** créations.
- **Validation** : zod **6/6** handlers à corps · `dateSchema` **0** (N/A) · `request.json()` protégé **0/6** · `id` UUID validé **0/5** · GET bornés **0/3** · rate-limit **1/11** handlers (`connexion` uniquement, et contournable → T2).
- **Exposition** : PII email **renvoyée 0 fois** · `contributeurId`/`motifDecision` exposés sur listes publiques (2 sites) · XSS stockée **0** (`dangerouslySetInnerHTML` 0 dans le périmètre, React 19 bloque les `javascript:`) · méthodes : **4** · tests : **0 test, 0/11 handlers**.
- **Détail des constats : 20 au total → 1 P1 · 3 P2 · 10 P3 · 6 INFO.**
  - **P1 (1)** : T1 (écriture anonyme sans rate-limit ni dédoublonnage sur `POST /contributions/[id]/signalements`).
  - **P2 (3)** : T2 (clé de limiteur contournable sur `connexion`), T3 (TOCTOU/absence de verrou sur `PATCH /contributions/[id]`), T5 (inscription + création de contributions sans quota).
  - **P3 (10)** : T4 (signalement sans filtre de statut), T6 (`request.json()` non canonné ×6), T7 (`id` non UUID ×5), T8 (GET non bornés ×3), T9 (écritures non auditées ×7), T10 (`vues` incrémenté sur GET public), T11 (`PREFIXES_RBAC` absent), T12 (jeton sans contexte), T13 (`z.url()` sans schéma), T14 (`actif` jamais revérifié / contrôle mort).
  - **INFO (6)** : I1 (UI sans garde en vol), I2 (XSS 0), I3 (méthodes), I4 (0 test), T16 (expositions PII résiduelles), T19+T20 (cookie `path: "/"`, `estViolationUniciteEmail` large) — détaillés dans les routes A-H.
- **Aucun P1 « accès non autorisé »** : le modèle d'autorisation tient sur les 11 handlers (ownership, rôles, 404 uniformes) ; le seul P1 est l'absence de limitation de débit sur l'écriture anonyme de signalements (correctif possible via `src/lib/limiteur.ts`, lock `t024` **libéré** au moment du scan).
- **Aucun fichier `src/` modifié, aucun lock posé/libéré, aucun commit, aucune commande npm exécutée.**
