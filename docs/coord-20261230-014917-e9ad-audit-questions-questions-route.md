# Audit P1 — `src/app/api/questionnaires/[id]/questions/route.ts`

- Coordinateur : `coord-20261230-014917-e9ad`
- Date : 2026-12-30T03:03:03+01:00 (début) — voir lock pour fin
- Mode : **lecture seule** (aucune modification hors `docs/`)

## Périmètre

- Cible : `src/app/api/questionnaires/[id]/questions/route.ts` (GET + POST ; le POST de création est le cœur de l'audit).
- Contexte lu (lecture seule) :
  - `src/app/api/questionnaires/[id]/route.ts`
  - `src/app/api/questionnaires/[id]/questions/[qid]/route.ts`
  - `src/app/api/questionnaires/[id]/reponses/route.ts`
  - `src/lib/validation.ts`
  - `src/lib/autorisation.ts` (MATRICE)
  - `src/lib/rls.ts`
  - `src/db/schema-metier.ts` (tables `questionnaires`, `questionsQuestionnaire`)
- Hors périmètre (zones interdites non lues) : `src/app/api/contacts/**`, `documents/**`, `prospection/**`, `support/**`, `vitrine-informations/**`, `webhooks/abonnements/**`, `webhooks/universign/**`.

## Méthode

Lecture du fichier cible et des routes sœurs, comparaison des contrats (droits, validation, codes HTTP, erreurs JSON), vérification de la MATRICE `questionnaires`, du schéma Drizzle (FK, enums, bornes) et de la couverture de test existante (`glob` des `route.test.ts`). Aucune commande exécutée, aucun test lancé, aucun fichier modifié hors `docs/`.

---

## Constats

### P1

Aucun constat P1 (pas de contournement d'autorisation, pas d'injection, pas de fuite de données identifiée).

### P2

**P2-1 — POST sans vérification d'existence du questionnaire parent → 500 au lieu de 404**
- Fichier : `src/app/api/questionnaires/[id]/questions/route.ts:41-56`
- Preuve : le POST enchaîne directement `count()` puis `insert(questionsQuestionnaire).values({ questionnaireId: id, ... })` sans aucun `select` préalable sur `questionnaires`. `questionnaireId` porte une FK : `schema-metier.ts:535-537` → `.references(() => questionnaires.id, { onDelete: "cascade" })`. Un `id` inexistant (ou non-UUID) déclenche une erreur Postgres non catchée → 500, au lieu du 404 `{ error: "Introuvable" }` attendu par la convention.
- Incohérence avec les routes sœurs qui vérifient toutes l'existence :
  - `reponses/route.ts:22-33` → `if (!questionnaire || ...) return ...404`
  - `[id]/route.ts:22-24` → `if (!trouve) ... 404`
  - `questions/[qid]/route.ts:60-72` → contrôle IDOR → 404
- Fuite d'existence : limitée (l'utilisateur authentifié avec `ecriture` peut déjà lister les questionnaires via GET), mais le couple réponse 500 vs 201 révèle néanmoins l'existence/validité de l'UUID à un acteur qui ne devrait recevoir qu'un 404 stable.

**P2-2 — Corps JSON malformé → 500, contrat d'erreur `{ error }` non respecté**
- Fichier : `src/app/api/questionnaires/[id]/questions/route.ts:33-39`
- Preuve : `validerCorps(questionQuestionnaireSchema, await request.json())` sans `try/catch` ; `await request.json()` lève une exception sur corps vide/non-JSON → 500 Next.js, alors que la convention du projet est `{ error: "Corps JSON invalide" }` en 400, cf. `src/app/api/auth/login/route.ts:33-37` (`try { corps = await request.json() } catch { ...400 }`), `src/app/api/contacts/route.ts:40`, `src/app/api/cles-api/route.ts:80` (et ~15 autres routes).
- Nuance : le motif `validerCorps(schema, await request.json())` sans garde est répandu ailleurs (`adherents`, `artistes`, `budget`…), mais il reste un écart au standard « erreurs JSON : `{ error: string }` » (AGENTS.md) et à la logique des routes déjà auditées de ce périmètre.

### P3

**P3-1 — `ordre` sans borne nonnegative dans le schéma zod**
- Fichier : `src/lib/validation.ts:310` (utilisé par la cible `questions/route.ts:53`)
- Preuve : `ordre: z.number().int().optional()` — accepte un ordre négatif. Ailleurs dans le même fichier, les nombres utilisent `.nonnegative(...)` (ex. `validation.ts:16` `version: z.number().int().nonnegative(...)`, `validation.ts:131` `prix: z.number().nonnegative(...)`). Aucune borne haute non plus (incohérent avec `libelle` borné à 500).

**P3-2 — Calcul de `ordre` par `count()` : doublons possibles, pas de contrainte d'unicité**
- Fichier : `src/app/api/questionnaires/[id]/questions/route.ts:41-53` ; `src/db/schema-metier.ts:533-545`
- Preuve : `ordre: validation.donnees.ordre ?? nombreActuel` où `nombreActuel = count()` des questions existantes. Si une question intermédiaire est supprimée, le compteur recollise avec un `ordre` déjà pris (ex. ordres 0,1,2 → suppression de 1 → count = 2 → nouvel ordre 2 en doublon) ; aucune `unique().on(questionnaireId, ordre)` dans le schéma (grep `unique(` sur `schema-metier.ts` : aucune occurrence sur `questionsQuestionnaire`). Course également possible entre deux POST simultanés (count et insert non transactionnels). Conséquence : tri `asc(ordre)` ambigu — pas d'erreur serveur, d'où P3.

**P3-3 — GET de la même route : pas de 404 pour un questionnaire inexistant**
- Fichier : `src/app/api/questionnaires/[id]/questions/route.ts:16-21`
- Preuve : `db.select().from(questionsQuestionnaire).where(eq(...questionnaireId, id))` puis `NextResponse.json(liste)` — renvoie `[]` (200) pour un parent absent, alors que le GET de `questions/[id]/route.ts` (sœur) distingue bien 404/200 et que `GET /api/questionnaires/[id]` (`[id]/route.ts:22-24`) renvoie 404. Incohérence de contrat, sans impact de sécurité (droit `lecture` vérifié ligne 12).

**P3-4 — `createdBy` renseigné mais jamais exploité (ownership absent)**
- Fichiers : `src/db/schema-metier.ts:529` (`createdBy: uuid("created_by").references(() => utilisateurs.id)`) ; `src/app/api/questionnaires/route.ts:38` (`createdBy: session?.userId ?? null`) ; cible `questions/route.ts` (aucune lecture de `createdBy`).
- Preuve : grep `createdBy` sur `src/` : 3 occurrences, toutes en écriture ou définition, jamais dans un `where` ni dans `verifierDroit`. Aucun contrôle d'ownership du questionnaire parent sur le POST — tout rôle `administrateur`/`gestionnaire` (MATRICE `questionnaires.ecriture`, `autorisation.ts:135-141`) peut éditer n'importe quel questionnaire. Cela semble un choix d'architecture (pas de multi-tenant par ligne, cf. `rls.ts:5-17` : RLS applicative réservé aux tables à `responsableId`, que `questionnaires` n'a pas), mais la colonne `createdBy` est alors une donnée morte qui laisse croire à un modèle d'ownership non implémenté.

**P3-5 — Aucun test unitaire pour cette route**
- Preuve : `glob src/app/api/questionnaires/**/route.test.ts` → seulement `questionnaires/route.test.ts` et `questionnaires/[id]/route.test.ts`. Aucun test du POST questions (401/403, 400 `{ error }`, 201), alors que le pattern de test DB-mocké existe et est réutilisé côté sœurs. Dette de test au sens AGENTS.md (« mettre la logique testable dans des fonctions pures » — ici la logique est toute dans la route).

**P3-6 — Aucun commentaire explicatif là où les sœurs documentent leurs contrôles**
- Preuve : la cible ne contient aucun commentaire ; les routes sœurs portent des commentaires de justif. (`questions/[qid]/route.ts:59` « Contrôle IDOR », `reponses/route.ts:13-15` règle d'accès public). Pas une violation stricte, mais un écart au style du module.

---

## Points conformes

- **Contrôle de droit POST** : `questions/route.ts:28` → `const refus = verifierDroit(request, "questionnaires", "ecriture")` puis `if (refus) return refus` — conforme au schéma AGENTS.md (401 `Non authentifié` / 403 `Non autorisé`, `autorisation.ts:293-299`). Droit vérifié **avant** toute lecture/écriture DB. GET : `lecture` en ligne 12, idem.
- **MATRICE** : table `questionnaires` présente (`autorisation.ts:135-141`) — `administrateur`/`gestionnaire` en écriture, `mc`/`pilotage` lecture seule ; les rôles `artiste` et `editeur` n'y figurent pas → deny-by-default. Le refus 403 est donc correct pour `mc` sur le POST.
- **Validation zod** : `validerCorps(questionQuestionnaireSchema, ...)` + réponse 400 `{ error: validation.erreur }` (`questions/route.ts:33-39`), identique aux sœurs. `questionQuestionnaireSchema` (`validation.ts:298-312`) : `type` enum strictement alignée sur le `pgEnum type_question` (`schema-metier.ts:38-46`, 7 valeurs identiques), `libelle` trim min 1 / max 500, `options` max 2000 nullable.
- **Pas d'injection ni de champs non whitelistés** : `.values({ questionnaireId, type, libelle, obligatoire, ordre, options })` — liste explicite, aucun spread du corps ; l'objet zod strippe les clés inconnues par défaut ; `type`/`libelle` requis (jamais `undefined`), `obligatoire ?? false`, `ordre ?? nombreActuel`, `options || null` gèrent les `undefined`.
- **Isolation inter-clients / RLS** : non pertinente ici — isolation par déploiement (un Postgres par client, AGENTS.md), aucun `client_id` à filtrer, et `questions_questionnaire` n'est pas une table à `responsableId` donc hors périmètre `rls.ts`. Aucune exception relevée.
- **Proxy** : la route n'est pas dans `CHEMINS_PUBLICS` ni dans `REPONSE_QUESTIONNAIRE_PUBLIQUE` (`proxy.ts:68`, qui ne couvre que `POST .../reponses`) → session exigée en amont, double protection avec `verifierDroit`.
- **Pas de TODO/FIXME/HACK** dans l'arbre `questionnaires` (grep sans résultat).
- **Enum de statut** : le POST ne touche pas `statut` (contrairement au PATCH sœur) — pas de risque de remettre un questionnaire publié en brouillon.

---

## Recommandations

1. **(P2-1)** Avant l'insert, charger le questionnaire : `const [parent] = await db.select({ id: questionnaires.id }).from(questionnaires).where(eq(questionnaires.id, id));` puis `if (!parent) return NextResponse.json({ error: "Introuvable" }, { status: 404 });` — aligne le POST sur `reponses/route.ts:22-33` et `[id]/route.ts:22-24`, et supprime le 500 FK. Valider aussi que `id` est un UUID (zod `z.string().uuid()`) si on veut éviter l'erreur Postgres 22P02 sur les ids pathologiques.
2. **(P2-2)** Envelopper `await request.json()` dans `try/catch` → 400 `{ error: "Corps JSON invalide" }`, sur le modèle de `auth/login/route.ts:33-37` ; idéalement factoriser un helper `lireCorps()` réutilisable par toutes les routes (dette transverse à signaler au coordinateur).
3. **(P3-1)** Passer `ordre` à `z.number().int().nonnegative().optional()` (et éventuellement `.max(...)`), dans `questionQuestionnaireSchema` — impact partagé avec le PATCH `[qid]`.
4. **(P3-2)** Soit ajouter `unique().on(questionnaireId, ordre)` (migration additive), soit calculer `ordre = max(ordre)+1` dans une transaction — à trancher côté métier.
5. **(P3-3)** Renvoyer 404 dans le GET si le parent est absent, ou documenter volontairement le `[]`.
6. **(P3-4)** Clarifier en commentaire que `createdBy` est informatif (ou implémenter l'ownership) ; à remonter comme question de design, pas un correctif local.
7. **(P3-5)** Ajouter `questions/route.test.ts` sur le modèle de `[id]/route.test.ts` (401, 403 `mc`, 400 corps invalide, 201 DB-mocké, 404 parent absent une fois P2-1 corrigé).

## Non couvert

- Zônes interdites non lues : `src/app/api/contacts/**`, `documents/**`, `prospection/**`, `support/**`, `vitrine-informations/**`, `webhooks/abonnements/**`, `webhooks/universign/**`.
- Enfant `[qid]` : déjà audité par un autre coordinateur — seulement comparé, pas audité.
- Aucun test exécuté, aucun lint/build lancé (interdits `npm`/`npx`) : la vérification de non-régression est hors périmètre de ce passe P1.
- Comportement runtime réel des erreurs Postgres (FK, UUID invalide) déduit de la lecture du schéma et de Drizzle, non reproduit.
- Pages UI de l'éditeur de questionnaires (`src/app/questionnaires/**`) non lues : hors périmètre déclaré.
