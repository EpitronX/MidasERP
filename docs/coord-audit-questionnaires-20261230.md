# Audit P1 lecture seule — Routes `src/app/api/questionnaires/**` (2026-12-30)

- **Périmètre assigné** : les 6 fichiers `route.ts` sous `src/app/api/questionnaires/**` (repli `src/app/api/emails/**` **non requis** : `glob src/app/api/emails/**` → **0 fichier** ; le périmètre primaire existe → audit mené dessus).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question à l'utilisateur. **Seul fichier créé : `docs/coord-audit-questionnaires-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Modèle** : `docs/coord-audit-api-publique-20261230.md` (P1/P2/P3/INFO, `fichier:ligne`, constat + recommandation, chiffres exacts en fin).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/questionnaires/**` → **9 fichiers**, dont **6 `route.ts` = 12 handlers**)

```
src/app/api/questionnaires/
├── route.ts                                  43 l.   GET  (L8-17)  + POST (L19-43)     2 handlers
├── route.test.ts                            154 l.   6 tests
└── [id]/
    ├── route.ts                              67 l.   GET (L9-26) + PATCH (L28-59) + DELETE (L61-67)   3
    ├── route.test.ts                        169 l.   7 tests
    ├── statistiques/route.ts                 50 l.   GET (L15-50)                                  1
    ├── reponses/route.ts                    100 l.   POST (L16-83) + GET (L87-100)                 2
    └── questions/
        ├── route.ts                          59 l.   GET (L8-22) + POST (L24-59)                   2
        └── [qid]/
            ├── route.ts                      76 l.   PATCH (L9-48) + DELETE (L50-76)               2
            └── route.ts.patch                 7 l.   [parasite, non compilé — voir G2]
```

- **395 lignes** de code de route (6 fichiers) + **323 lignes** de tests (2 fichiers) + 7 lignes de `.patch`.
- **12 handlers** : 8 GET/POST/PATCH/DELETE « internes » + 2 sur `/reponses` (1 **public sans session**) + 2 `DELETE` délégués à `supprimerParId`.
- Repli `src/app/api/emails/**` : **absent** (0 fichier) → non applicable.

### Contrôle des locks (scan final : **67 fichiers `docs/lock-*.md`**, volatils pendant le scan : 65 → 67, `lock-t037-erreurs` est passé `libéré` → `locké` en cours d'audit)

- **Grep du périmètre dans TOUS les locks** (mot-clé `questionnaire` + chemins `src/app/api/questionnaires`) → **4 fichiers, tous libérés** :
  - `lock-audit-hdz4-questionnaires-id.md` (cible `src/app/api/questionnaires/[id]`) — **libéré** (L6, nettoyage orphelin 15:06:42Z) → non bloquant ;
  - `lock-audit-4b17-questionnaire-stats.md` (cible `src/lib/questionnaire-stats.ts`) — **libéré** (L7) ;
  - `lock-audit-4b17-modeles-questionnaires.md` — **libéré** (L7) ;
  - `lock-audit-c411-modeles-questionnaires.md` — **libéré** (L6, audit livré 17:10) ;
- **11 locks actifs** (statut ≠ libéré) au scan : `23vr-sentry-config` (`src/sentry.server.config.ts`), `4b17-diffusion-calcul` (`src/lib/diffusion-calcul.ts`), `efje-feature-flags` (`src/lib/feature-flags.ts`), `k9t4-modules-signalements-id` (`src/app/api/modules/signalements/[id]`), `r3x9-audit-lib` (`src/lib/audit.ts`), `r3x9-communaute-auth` (`src/lib/communaute-auth.ts`), **`t024-limiteur`** (`src/lib/limiteur.ts` — lu en lecture seule), **`t025-migration`** (`drizzle/0022_*`), `t035-modules-client`, `t036-brevo-quota`, `t037-erreurs` (`src/lib/erreurs.ts`).
- **Aucun lock actif ne couvre un fichier sous `src/app/api/questionnaires/**` ni `src/lib/questionnaire-stats.ts`** (le seul lib concerné, `diffusion-calcul.ts`, sert `src/lib/diffusion.ts` / événements — grep `diffusion-calcul` → 0 usage dans le périmètre).
- **Résultat : 0 route exclue, 6/6 fichiers auditable.** Seul chevauchement en lecture : `t024` (`src/lib/limiteur.ts`, cité en recommandation T1, jamais modifié ici).

---

## Méthode

- **Fichiers lus** : les 6 routes intégralement ; en contexte : `src/proxy.ts` (L8-102), `src/lib/rbac-middleware.ts` (L17-113), `src/lib/autorisation.ts` (`MATRICE.questionnaires` L135-141, `estAutorise` L277-279, `obtenirSession` L281-284, `verifierDroit` L286-302), `src/lib/api.ts` (`supprimerParId` L17-41), `src/lib/ecriture-auditee.ts` (audit écriture), `src/lib/validation.ts` (`questionnaireSchema` L290-296, `questionQuestionnaireSchema` L298-312, `reponseQuestionnaireSchema` L315-328, `validerCorps` L739-751), `src/lib/questionnaire-stats.ts` (91 l.), `src/db/schema-metier.ts` (L516-565), `src/app/repondre/[id]/repondre-form.tsx` (L15-64), `node_modules/drizzle-orm/utils.js:83` (`mapUpdateSet` filtre `undefined`).
- **Grille** : 1) auth/RBAC (helper en tête, écritures `pilotage`, `PREFIXES_RBAC`) · 2) RGPD/anonymat (PII exposée, export) · 3) validation zod + dates `AAAA-MM-JJ` + erreurs JSON + GET bornés · 4) idempotence + méthodes + tests.
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Constats transverses (T1-T9) — traités d'abord car impactent toutes les routes

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| **T1** | **P1** | `src/proxy.ts:68,77-79` + `src/app/api/questionnaires/[id]/reponses/route.ts:16-83` | **Aucun rate-limit sur la soumission publique** : le POST `/reponses` est explicitement exempté de session (regex `REPONSE_QUESTIONNAIRE_PUBLIQUE`), et grep `limiteur\|estLimite\|enregistrerEchec` dans `src/app/api/questionnaires/**` → **0 occurrence** (0/12 handlers couverts). Endpoint **sans authentification ni quota** : flood de lignes `reponses_questionnaire`/`reponses_valeurs`, falsification des stats KPI, croissance disque. Le seul correctif disponible (`src/lib/limiteur.ts`) est **`locké` (T-024)**, ce qui bloque la correction immédiate — déjà le constat T1 de l'audit API publique. | Après libération T-024 : brancher `estLimite` (clé IP + `questionnaireId`) sur `POST /reponses` en priorité. En attendant, garde-fou minimal sans dépendance externe : plafond de soumissions par questionnaire + par IP (fenêtre glissante en mémoire/DB) et plafond de taille de corps. |
| **T2** | **P2** | `src/app/api/questionnaires/[id]/reponses/route.ts:57-82` + `src/app/repondre/[id]/repondre-form.tsx:30-51` | **Aucune idempotence** : le POST crée toujours une nouvelle ligne (`INSERT` sans clé de dédoublonnage, ni nonce, ni `Idempotency-Key`, ni horodatage+hash). Côté UI, `soumettre()` ne pose **aucune garde en vol** (`setErreur(null)` L32 puis `await fetch` L34 ; `setEnvoye(true)` L50 n'est posé **qu'après succès**) et le bouton `Envoyer` (L172) n'est jamais désactivé → **double-clic = double réponse**, deux lignes, stats gonflées. Rejeu réseau/refresh identique = même effet. | (1) Clé d'idempotence générée côté form (UUID envoyé une fois, stocké dans un champ caché) + `unique()` partielle `(questionnaire_id, cle_idempotence)` en migration additive ; ou (2) dédoublonnage serveur `(questionnaireId, hash(repondantEmail+reponses), fenêtre 60 s)` ; et (3) désactivation du bouton pendant l'envoi. |
| **T3** | **P2** | `src/app/api/questionnaires/[id]/reponses/route.ts:91-99` vs `src/db/schema-metier.ts:554-555` | **`GET /reponses` expose les PII des répondants** : `select()` * (donc `repondantNom`, `repondantEmail`, `soumisLe`) renvoyées telles quelles à **tout rôle ayant `questionnaires:lecture`** = `administrateur`, `gestionnaire`, `mc`, `pilotage` (`autorisation.ts:135-141`) alors que `pilotage` n'a besoin que de KPI agrégés et que le schéma autorise l'anonymat (`schema-metier.ts:547-548` : « le répondant peut être anonyme »). **Sans pagination, sans borne, sans journal d'accès/export** (`ecriture-auditee.ts` ne journalise que les écritures ; grep `export` dans le périmètre → 0 endpoint) — l'export n'est pas borné ni tracé. Aucun consommateur UI n'utilise cette route (grep `fetch(/api/questionnaires…/reponses)` → uniquement le POST public) : **dump de PII sans usage**. | Restreindre `GET /reponses` aux rôles `administrateur`/`gestionnaire` (droit dédié ou filtre `estAutorise` dans la route), ne renvoyer que `repondantNom/repondantEmail` sur justification (ou les masquer par défaut : `***@***`), ajouter `?limit` borné (défaut 100, max 1000) + **journalisation d'accès** si conservation d'un export. Sinon supprimer la route (aucun appelant). |
| **T4** | **P2** | `src/app/api/questionnaires/[id]/statistiques/route.ts:12-14` vs `src/lib/questionnaire-stats.ts:37,49-55` | **La route promet l'anonymat mais renvoie des réponses individuelles identifiantes** : commentaire L12-14 « jamais les coordonnées individuelles des répondants », alors que `TYPES_TEXTE` inclut **`email` et `date`** (`questionnaire-stats.ts:37`) et que le type `texte` renvoie **`reponses: string[]` brutes** (L49-55, retournées telles quelles par `statistiques/route.ts:46-49`). Un questionnaire avec une question `email` (type autorisé, `validation.ts:306`) expose donc, à `pilotage` **et** `mc`, l'e-mail individuel de chaque répondant dans la « statistique ». | Exclure le type `email` du renvoi brut (compter seulement, ou hasher/masquer), ou annoncer explicitement dans l'UI stats que les questions libres sont visibles en clair par les rôles `mc`/`pilotage` ; au minimum corriger le commentaire pour qu'il décrive le comportement réel. |
| **T5** | **P2** | `src/app/api/questionnaires/[id]/reponses/route.ts:35` + `src/lib/validation.ts:324-327` | **Aucune borne de taille sur une écriture publique** : grep `bodySizeLimit\|bodyParser\|maxDuration` dans le repo → **0 occurrence** (les route handlers App Router n'ont pas de limite de corps par défaut, contrairement aux Server Actions à 1 Mo) ; `reponses: z.record(z.string().uuid(), z.union([z.string(), z.array(z.string())]))` **sans `max`** sur le nombre de clés ni sur la longueur des valeurs, `repondantNom` borné à 200 mais chaque valeur de réponse **illimitée**. Un client anonyme peut POSTer un corps de taille illimitée (mémoire + `INSERT` massif) — combiné à T1 (0 rate-limit). | `.max(200)` sur `reponses`, `.max(4000)` sur chaque valeur, `z.string().max(...)` systématique ; et/ou vérification `request.headers.get("content-length")` avec rejet 413 dans la route. |
| **T6** | **P3** | 5 sites : `questionnaires/route.ts:23`, `[id]/route.ts:37`, `[id]/questions/route.ts:35`, `[id]/questions/[qid]/route.ts:20`, `[id]/reponses/route.ts:35` | **`await request.json()` non canonné** : aucun `try/catch` dans tout le périmètre (grep `try {` → 0) → corps non-JSON ⇒ `SyntaxError` non attrapé ⇒ **500 page HTML** au lieu de **400 `{ error }`** (convention `validerCorps`, `validation.ts:739-751`). Même cas pour les requêtes DB (ex. violation FK sur `POST /questions` → 500). | Canner `request.json()` avec le motif `await request.json().catch(() => null)` + rejet 400 si `null`, et mapper les exceptions DB en 400/409 `{ error }`. |
| **T7** | **P3** | `questionnaires/route.ts:30-40`, `[id]/route.ts:42-52`, `[id]/questions/route.ts:46-56`, `[id]/questions/[qid]/route.ts:26-41` | **Écritures sans journal d'audit** : `db.insert`/`db.update` bruts, alors que ~30 routes du codebase passent par `creerAvecAudit`/`modifierAvecAudit` (`ecriture-auditee.ts:34,70`, grep `route.ts` → adherents, artistes, billets, budget, consentements, echeances, evenements, financements…). Seuls les 2 `DELETE` sont audités (via `supprimerParId` → `api.ts:26`). Conséquence : création/modification/suppression d'une question ou d'un questionnaire **sans trace « avant/après »** (la suppression cascade des réponses, cf. B3, n'est pas non plus tracée). | Faire passer les 4 écritures par `creerAvecAudit`/`modifierAvecAudit` (migration de code sans changement de contrat). |
| **T8** | **P3** | `questionnaires/route.ts:12-15`, `[id]/questions/route.ts:16-21`, `[id]/reponses/route.ts:95-99`, `[id]/statistiques/route.ts:36-42` | **Aucun GET borné** : grep `\.limit(` dans le périmètre → **0 occurrence** ; la liste des questionnaires, la liste des questions, la liste des réponses (avec PII) reviennent **sans `LIMIT` ni paramètre de pagination**, et les stats chargent toutes les valeurs en mémoire (`questionnaire-stats.ts:1-3` suppose des « volumes faibles » sans le garantir). | `.limit()` avec défaut/excédent (ex. 100) + paramètre `limit/offset` sur les 3 listes ; plafond de lignes sur le chargement des `reponsesValeurs` des stats. |
| **T9** | **P3** | `src/app/api/questionnaires/[id]/route.ts:61-67` vs AGENTS.md (« chaque route commence par `verifierDroit` en tête ») | **`DELETE` sans `verifierDroit` en tête** : la fonction ne fait que `supprimerParId(request, "questionnaires", …)` (`api.ts:17-24`) qui, lui, vérifie `suppression` (`api.ts:23`). **Aucune faille** (le filet central `PREFIXES_RBAC` `rbac-middleware.ts:39` + `droitPourMethode("DELETE")→"suppression" L85-86` doublent le contrôle, et `pilotage` n'a pas `suppression` → 403), mais c'est la **seule route du périmètre qui viole la convention d'écriture en tête** (les 11 autres l'appliquent, dont `questions/[qid]:54`). | Ajouter le triplet `const refus = verifierDroit(request, "questionnaires", "suppression"); if (refus) return refus;` avant l'appel (ou un commentaire explicite renvoyant à `api.ts:23`) ; test de non-régression `DELETE 403 pour pilotage`. |

---

## Route A — `GET/POST /api/questionnaires` (liste + création)

`src/app/api/questionnaires/route.ts` (43 lignes) · **2 handlers**.

**Points solides** : `verifierDroit(request, "questionnaires", …)` en **première instruction** des deux handlers (GET L9-10 `lecture`, POST L20-21 `ecriture`) → 401/403 JSON ; `pilotage` et `mc` = `lecture` **seulement** (`autorisation.ts:135-141`) donc **création impossible pour `pilotage`** (403, testé `route.test.ts:111`) ; corps validé par `questionnaireSchema` via `validerCorps` (L23-26) → 400 `{ error }` (testé L130) ; `createdBy` alimenté par la session (L28-38) ; préfixe couvert par `PREFIXES_RBAC` (`rbac-middleware.ts:39`).

- **A1 — INFO** · `route.ts:12-15,30-40` : aucun filtre de statut/propriétaire sur la liste (tous les questionnaires visibles par `mc`/`pilotage`) et aucune unicité de `titre` (double-clic sur « Nouveau » = 2 questionnaires identiques). → Décision produit : ajouter un `unique` ou un contrôle de doublon si non voulu ; sinon noter comme comportement assumé.
- Transverses applicables : **T6** (`request.json()` L23), **T7** (insert brut L30-40), **T8** (GET non borné L12-15).

## Route B — `GET/PATCH/DELETE /api/questionnaires/[id]`

`src/app/api/questionnaires/[id]/route.ts` (67 lignes) · **3 handlers**.

**Points solides** : `verifierDroit` en tête sur GET (L13) et PATCH (L32) ; **404 JSON** sur GET introuvable (L22-24) et PATCH introuvable (L54-56) ; corps validé (L37-40) ; `DELETE` audité + 404/409 via `supprimerParId` (`api.ts:28-39`) ; contrôle `pilotage` = lecture seule (403 sur PATCH, testé `route.test.ts:109` et `:155`).

- **B1 — P3** · `route.ts:44-50` : **PATCH à remplacement partiel** — `statut: validation.donnees.statut ?? "brouillon"` (L47) et `accesPublic: … ?? false` (L48), `description`/`modele` forcés à `null` (L46,49) : un PATCH partiel `{ "titre": "…" }` **repasse silencieusement le questionnaire en brouillon et coupe l'accès public** (les répondants actifs sur `/repondre` perdent l'accès, et le POST `/reponses` commence à renvoyer 404, `reponses/route.ts:27-33`). L'UI envoie toujours l'objet complet (`questionnaire-builder.tsx:42`) → défaut latent, pas exploité aujourd'hui. → Ne mettre à jour que les champs présents (`!== undefined`), ou exiger le corps complet via un schéma « update » distinct.
- **B2 — P3** · `route.ts:42-52` : **pas de concurrence optimiste** — contrairement à `adherents`/`artistes`/`budget`/`billets` (`reponseConflitVersion`, `ecriture-auditee.ts:119`), le PATCH écrase sans contrôle de version : deux gestionnaires qui éditent en même temps se perdent mutuellement. → Passer par `modifierAvecAudit` + version (cf. aussi T7).
- **B3 — INFO** · `route.ts:61-67` + `schema-metier.ts:535-537` : la suppression cascade (`onDelete: "cascade"`) détruit questions **et réponses/Pii** sans que l'audit « avant » (`ecriture-auditee.ts:138`) ne trace les lignes filles → trace d'effacement RGPD incomplète (le journal dit « questionnaire supprimé », pas « N réponses supprimées »). → Compter les filles avant suppression et consigner le décompte dans l'entrée d'audit.
- Transverses : **T6** (L37), **T7** (update brut L42-52), **T9** (DELETE L61-67).

## Route C — `POST/GET /api/questionnaires/[id]/reponses` (soumission **publique** + lecture)

`src/app/api/questionnaires/[id]/reponses/route.ts` (100 lignes) · **2 handlers** — le plus risqué du périmètre.

**Points solides** : le POST est **exempté de session uniquement** via `proxy.ts:68,77-79` (regex stricte `/reponses` en fin de chemin), puis la route impose elle-même `statut === "publie"` **et** `accesPublic` (L27-33) → 404 JSON identique dans les deux cas (pas d'énumération d'ids) ; corps validé par `reponseQuestionnaireSchema` (L35-38) avec `repondantEmail` en `.email()` (validation L317-323) ; **questions obligatoires contrôlées serveur** (L47-55, message d'erreur JSON 400) ; clés de `reponses` non connues de la questionnaire sont ignorées (boucle sur `questions` seulement, L66-76) ; le GET interne est bien protégé (L91-92) → `pilotage`/`mc` en lecture seule.

- **C1 — P3** · `route.ts:57-80` : **insertion non transactionnelle** — `INSERT reponses_questionnaire` (L57-64) puis `INSERT reponses_valeurs` (L78-80) hors transaction : si le second échoue, il reste une **réponse orpheline sans valeurs** (comptée dans `nombreReponses`, `statistiques/route.ts:47`) et le répondant reçoit un 500 alors que « sa » réponse existe. → `db.transaction` (le pattern existe, cf. `ecriture-auditee.ts:31-34`).
- **C2 — P3** · `route.ts:20-25` : **id de questionnaire non validé en UUID** → `eq(questionnaires.id, id)` sur une chaîne quelconque déclenche l'erreur Postgres `22P02` → **500 non-JSON sur un endpoint public** (idem sur `GET/DELETE /api/questionnaires/[id]` L16/L35, `questions`, `statistiques`). Aucun contrôle `z.string().uuid()` sur `params.id`. → Valider `params.id` et renvoyer 404 (ou 400) avant toute requête.
- **C3 — P3** · `route.ts:94-99` : le **GET** ne vérifie pas l'existence du questionnaire → `id` inconnu renvoie **200 `[]`** au lieu de 404 (incohérent avec le GET de `route.ts:22-24`). → Réutiliser le même 404.
- **C4 — INFO** · `route.ts:46-76` + `validation.ts:324-327` : les valeurs ne sont **pas vérifiées contre le type ni les `options` de la question** (une question `choix_unique` accepte n'importe quelle chaîne, une question `email` accepte du texte libre) → données sales dans les stats (le décompte crée alors des choix fantaisistes, `questionnaire-stats.ts:58-65`). Seul l'« obligatoire » est contrôlé. → Valider valeur ∈ `options` et format du type (uniquement si le volume de données sales n'est pas déjà réel).
- Transverses : **T1** (0 rate-limit), **T2** (idempotence), **T3** (GET PII), **T5** (taille), **T6** (L35), **T8** (GET non borné).

## Route D — `GET /api/questionnaires/[id]/statistiques`

`src/app/api/questionnaires/[id]/statistiques/route.ts` (50 lignes) · **1 handler**.

**Points solides** : `verifierDroit(…, "lecture")` en tête (L19-20) → **`pilotage` accède aux KPI, jamais à l'écriture** (conforme au rôle) ; sélect minimales (`select({ id })` L31 pour compter, pas de `select()`* sur `reponses_questionnaire`) → **les colonnes `repondantNom`/`repondantEmail` ne transitent pas** par cette route (contrairement à C3/T3) ; agrégation pure testée (`questionnaire-stats.ts`), `inArray` protégé contre la liste vide (L36-42).

- **D1 — P3** · `statistiques/route.ts:22-49` : aucun contrôle d'existence → questionnaire inconnu renvoie **200 `{ nombreReponses: 0, statistiques: [] }`** (pas de 404, cf. C3). → 404 JSON si `questions.length === 0` **et** questionnaire absent.
- **D2 — INFO** · `statistiques/route.ts:36-44` : toutes les `reponses_valeurs` sont chargées en mémoire puis agrégées côté JS (`questionnaire-stats.ts:1-3` justifie par des « volumes faibles » sans plafond) ; aucun `LIMIT` (T8). À surveiller si un questionnaire devient très consulté.
- Transverses : **T4** (réponses texte/`email` individuelles renvoyées malgré le commentaire L12-14), **T9** non concerné.

## Route E — `GET/POST /api/questionnaires/[id]/questions`

`src/app/api/questionnaires/[id]/questions/route.ts` (59 lignes) · **2 handlers**.

**Points solides** : `verifierDroit` en tête des deux handlers (L12-13 `lecture`, L28-29 `ecriture` → `pilotage`/`mc` en lecture seule) ; corps validé par `questionQuestionnaireSchema` (L33-39) avec `type` en **enum fermé** (validation L299-307) et `libelle` `min(1)/max(500)` ; GET ordonné par `ordre` (L20).

- **E1 — P3** · `questions/route.ts:41-56` : **pas de contrôle d'existence du questionnaire** avant `INSERT` → questionnaire inexistant ⇒ violation de FK (`schema-metier.ts:535-537`) ⇒ **500 non-JSON** (cf. T6) au lieu d'un 404 ; de plus `COUNT` (L41-44) puis `INSERT … ordre: nombreActuel` (L53) ne sont pas atomiques → deux créations concurrentes peuvent se voir attribuer le même `ordre` (tri alors non déterministe, `asc(ordre)` L20). → Vérifier le questionnaire (404) puis calculer `ordre` dans la transaction (ou `ordre` fourni obligatoirement).
- Transverses : **T6** (L35), **T7** (insert brut L46-56), **T8** (GET non borné L16-21).

## Route F — `PATCH/DELETE /api/questionnaires/[id]/questions/[qid]`

`src/app/api/questionnaires/[id]/questions/[qid]/route.ts` (76 lignes) · **2 handlers**.

**Points solides** : `verifierDroit` en tête sur PATCH (L13-14, `ecriture`) et sur DELETE (L54-55, `suppression`) ; **contrôle IDOR explicite** : la question est retrouvée par `and(eq(id, qid), eq(questionnaireId, id))` (L60-68 pour le DELETE, L35-40 pour le PATCH) → impossible de modifier/supprimer la question d'un autre questionnaire en devinant `qid` ; 404 JSON (L43-45, L70-72) ; corps validé (L18-24).

- **F1 — P3** · `questions/[qid]/route.ts:26-34` : même défaut que **B1** — `obligatoire: … ?? false` (L31) et `options: … || null` (L33) : un PATCH partiel `{ "libelle": "…" }` **passe la question à non obligatoire et efface ses options** (les réponses déjà collectées deviennent ininterprétables côté stats). → Ne mettre à jour que les champs présents.
- **F2 — INFO** · `questions/[qid]/route.ts:54` : `await verifierDroit(...)` sur une fonction **synchrone** (`autorisation.ts:286` ne retourne ni `Promise`) — inoffensif mais trompeur ; et le droit `suppression` est vérifié **deux fois** (L54 + `api.ts:23`), avec une requête d'existence préalable (L60-72) refaite par `supprimerParId` → 2 SELECT au lieu d'un. → Supprimer le `await` et/ou documenter la redondance voulue.
- Transverses : **T6** (L20), **T7** (update brut L26-41).

## Hors route — tests et fichiers parasites

- **G1 — INFO** · glob `src/app/api/questionnaires/**` → **2 fichiers de test, 13 tests** (`route.test.ts` : 6, `[id]/route.test.ts` : 7) couvrant **5 des 12 handlers** (GET/POST racine, GET/PATCH/DELETE `[id]`) avec la bonne couverture 401/403/400/404/201. **7 handlers sans aucun test** : `reponses` POST (public, le plus risqué : T1/T2/T5), `reponses` GET (T3), `statistiques` GET (T4), `questions` GET/POST (E1), `questions/[qid]` PATCH/DELETE (F1) — **la constatation « 0 test de route » du brief est donc fausse : 13 tests existent, mais 7 handlers sur 12 ne sont pas couverts.** → Tests des handlers manquants avec `db` mocké (pattern AGENTS.md), en priorité `POST /reponses` (garde `accesPublic`+`statut`, idempotence T2, 400 sur corps invalide).
- **G2 — INFO** · `src/app/api/questionnaires/[id]/questions/[qid]/route.ts.patch` (7 lignes) : fichier **parasite non compilé**, reste d'un diff non appliqué (importe `estViolationContrainteFk` qui n'est pas utilisé par le `route.ts` actuel). → Supprimer ou appliquer (hors de cet audit).
- **H1 — INFO** · méthodes : aucun `PUT` ni `HEAD` gérés ; les méthodes non autorisées retournent le **405 natif Next** (corps non JSON, sans `Allow` personnalisé) — comportement standard, aucune fuite. Aucune route n'implémente `OPTIONS` (preflight inutile : mêmes origines, cookie de session).

---

## Synthèse sur les 4 questions du brief

| Question | Réponse | Références |
|---|---|---|
| **1. Auth/RBAC** | **11/12 handlers** appellent `verifierDroit` en tête (les 2 `DELETE` le font via `supprimerParId`, `api.ts:23` → **T9**, convention seule violation). **Écritures interdites à `pilotage`** : `MATRICE.questionnaires` = `pilotage: ["lecture"]` (`autorisation.ts:135-141`, « uniquement ce droit dans tout l'ERP ») → POST/PATCH/DELETE = 403, testés (`route.test.ts:111`, `[id]/route.test.ts:109,155`). `mc` = lecture seule, `artiste`/`editeur` absents de la table → deny-by-default (`estAutorise`, `autorisation.ts:277-279`). **`PREFIXES_RBAC` : présent** (`rbac-middleware.ts:39`, `/api/questionnaires` → table `questionnaires`, droits dérivés de la méthode L77-90) → double couche sur les 10 handlers internes ; **exception publique assumée** sur `POST /reponses` (`proxy.ts:68,77-79`, court-circuit avant session). |
| **2. RGPD/anonymat** | **Deux failles P2** : `GET /reponses` renvoie `repondantNom`+`repondantEmail` à `mc`/`pilotage` sans besoin ni journal (**T3**), et `GET /statistiques` renvoie les réponses texte/`email` individuelles alors que le commentaire promet l'inverse (**T4**). `POST /reponses` accepte l'anonymat (champs facultatifs, `validation.ts:316-323`) et le schéma prévoit l'absence de FK (`schema-metier.ts:547-548`). **Export : aucun endpoint d'export n'existe** (grep `export` → 0) → l'exigence « export borné/journalisé » est **N/A en l'état**, mais `GET /reponses` en tient lieu de fait et n'est ni borné ni journalisé (**T3**, **T8**). Suppression cascade des réponses non tracée à l'audit (**B3**). |
| **3. Validation** | **Zod `validerCorps` présent sur les 5 handlers avec corps** (L23, L37, L35, L33-36, L18-24, L35) ; **dates `AAAA-MM-JJ` : N/A** (aucune date dans le périmètre — grep `dateSchema` → 0 occurrence ; `type: "date"` des questions est un simple texte stocké). **Erreurs JSON : 5 `request.json()` non canonnés** → 500 HTML au lieu de 400 (**T6**) ; exceptions DB non mappées (**E1**, **C2**). **GET bornés : 0 sur 5** (grep `\.limit(` → 0) → **T8**. |
| **4. Idempotence / méthodes / tests** | **Idempotence : absente** sur la soumission publique (**P2, T2**) — double-clic = double ligne, UI sans garde en vol. **Méthodes** : GET×5, POST×3, PATCH×2, DELETE×2 ; 405 natif ailleurs (**H1**). **Tests : 13 tests / 2 fichiers sur 6**, 5/12 handlers couverts, **7 non testés dont le POST public** (**G1**) — « 0 test de route » est faux. |

---

## Bilan chiffré (exact)

- **Périmètre** : **6 fichiers `route.ts`**, **395 lignes**, **12 handlers** (+ 2 fichiers de test = 323 lignes, + 1 fichier `.patch` parasite de 7 lignes ; 9 fichiers au total). Repli `src/app/api/emails/**` : **0 fichier**.
- **Locks** : **67 fichiers `docs/lock-*.md`** scannés (65 → 67 pendant l'audit), **11 actifs** (statut ≠ libéré), **4 mentionnent « questionnaire » → tous libérés** → **0 lock actif sur le périmètre**, **0 route exclue**, **6/6 fichiers auditable**.
- **RBAC** : `verifierDroit` en tête **11/12** (1 via helper) · écritures `pilotage` **interdites et testées** · `PREFIXES_RBAC` **présent** (`rbac-middleware.ts:39`) · 1 exception publique documentée (`proxy.ts:77-79`).
- **Validation** : zod **5/5** handlers à corps · `dateSchema` **0** (N/A) · `request.json()` protégé **0/5** · GET bornés **0/5**.
- **Tests** : **13 tests**, **5/12 handlers** couverts, **7 handlers sans test**.
- **Détail des constats : 25 au total → 1 P1 · 4 P2 · 12 P3 · 8 INFO.**
  - **P1 (1)** : T1 (aucun rate-limit sur `POST /reponses` public).
  - **P2 (4)** : T2 (idempotence), T3 (PII via `GET /reponses`), T4 (réponses individuelles dans les stats), T5 (taille de corps/valeurs illimitée).
  - **P3 (12)** : T6 (`request.json()` non canonné ×5), T7 (écritures non auditées ×4), T8 (GET non bornés ×5), T9 (`DELETE` sans `verifierDroit` en tête), B1, B2, C1, C2, C3, D1, E1, F1.
  - **INFO (8)** : A1, B3, C4, D2, F2, G1, G2, H1.
- **Aucun P1 « accès non autorisé »** : le modèle d'autorisation (matrice + middleware + helper) tient sur tout le périmètre ; le seul P1 est l'absence de limitation de débit sur l'écriture publique (corrigible après libération du lock **T-024** `src/lib/limiteur.ts`).
- **Aucun fichier `src/` modifié, aucun lock posé/libéré, aucun commit, aucune commande npm exécutée.**
