# Audit P1 lecture seule — zone `src/app/api/chatter/**` (6 routes) + `suivi-erreurs-client.tsx`

- **Session** : COORD1 → VAGUE A, audit (lecture seule, GO accordé)
- **Branche** : `phase-2-conception-design` · **Date** : 2026-12-30
- **Modèle** : `opencode-go/mimo-v2.6-flash` · **Mode** : AUDIT LECTURE SEULE (0 fichier `src/` modifié, 0 commande npm, 0 commit)
- **Fichier créé** : `docs/coord-audit-chatter.md` (unique écriture)

---

## 1. FAITS (étapes)

1. **GATE MÉMOIRE (R2)** : `wmic OS get FreePhysicalMemory /Value` → **9 418 156 KB** (> 1 300 000 KB) → **GO**.
2. **Contrôle préalable locks** :
   - Glob `src/app/api/chatter/**/route.ts` → **6 routes** (conforme à la zone signalée non couverte par `docs/synthese-p1-2026-12-30.md`, qui ne contient aucune occurrence `chatter`).
   - Glob `docs/lock-*.md` + grep `chatter|pieces-jointes` sur tous les locks → **5 locks citant le périmètre**, états relevés :
     | Lock                                      | Cible                                                                 | Statut final                                                                                                                                                                                                                 |
     | ----------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
     | `lock-audit-c411-chatter-mentions.md`     | `mentions/route.ts` + `mentions/non-lues/route.ts`                    | **libéré** (19:40)                                                                                                                                                                                                           |
     | `lock-audit-hdz4-chatter-mentions-lu.md`  | `mentions/[id]/lu/route.ts` (+ lecture comparative mentions/non-lues) | **libéré** (19:43:23Z) — _fluctuation : lu `statut : locké` à une lecture intermédiaire de la session, `libéré` à la relecture finale ; état final conforme libéré, bus horodatages confirmant `libéré (vérifié 19:47:03Z)`_ |
     | `lock-audit-23vr-chatter.md`              | `src/lib/chatter.ts` (contexte)                                       | **libéré**                                                                                                                                                                                                                   |
     | `lock-audit-c411-chatter-stockage.md`     | `src/lib/chatter-stockage.ts` (contexte)                              | **libéré**                                                                                                                                                                                                                   |
     | `lock-audit-c411-suivi-erreurs-client.md` | `src/components/suivi-erreurs-client.tsx`                             | **libéré** (21:05)                                                                                                                                                                                                           |
   - Re-scan `statut : lock*` sur tous les locks → **14 locks actifs** (`4035-stripe-lib`, `3ouu-billets-route`, `3ouu-adherents-route`, `efje-feature-flags`, `t050-universign-timeout`, `t049-commandes-payee`, `t048g-openreplay`, `k3m9-webhooks-dispatch`, `hdz4-store-signalements-id`, `t025-migration-doublon-0022`, `t048e-p21-post-ecriture`, `t048b-brevo-quota-cle-interne`, `t045`, + `hdz4-chatter-mentions-lu` vu `locké` puis `libéré`) → **aucun ne couvre l'un des 6 fichiers chatter** → **poursuite de l'audit sur les 6/6**.
3. **Lecture intégrale** des 6 routes + imports directs : `src/lib/chatter.ts`, `src/lib/chatter-tables.ts`, `src/lib/chatter-stockage.ts`, `src/lib/autorisation.ts` (MATRICE L12-275, `estAutorise` L277-279, `verifierDroit` L286-302), `src/lib/validation.ts` (`chatterMessageSchema` L116-118, `erreurClientSchema` L330-334, `validerCorps` L739-751), `src/lib/rbac-middleware.ts` (intégralité), `src/lib/rls.ts` (intégralité), `src/lib/push.ts` (`notifierMention` L108-126), `src/db/schema-metier.ts` L870-899, `src/app/api/utilisateurs/mentionnables/route.ts`, `src/app/api/erreurs/route.ts`, comparatifs `src/app/api/documents/[id]/fichier/route.ts`, `src/app/api/contacts/[id]/route.ts`, `src/app/api/evenements/[id]/route.ts`.
4. **Recoupement** avec les audits existants pour ne pas re-doubler : `docs/coord-20261230-160431-c411-report.md` (MEN1–MEN10, VAGUE 6 + BM1 VAGUE 10), `docs/coord-coord-202629-233403-do0t-report.md` (2 P1 chatter PJ), `docs/coord-coord-20261230-020354-r9en-report.md` (audit complet chatter), `docs/constats-securite-routes-{17,28,37}`.

---

## 2. Tableau route / constats

| Route                                     | L.     | Auth / RBAC                                                                                                                              | Scoping ligne                                                          | Validation                                                                            | Constat principal                                               |
| ----------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `chatter/route.ts` GET                    | 24-66  | `lireEtVerifierEntite` → `verifierDroit(tableDroitPour(entiteType),"lecture")` (:153) — allowlist fermée `CHATTER_ENTITES`               | **Aucun filtre RLS** (`clauseResponsable` absent)                      | params non zod                                                                        | **P1-1** cross-portefeuille                                     |
| `chatter/route.ts` POST                   | 68-130 | idem `"ecriture"` (:153)                                                                                                                 | **Aucun filtre RLS**                                                   | `validerCorps(chatterMessageSchema)` → 400 `{error}` (:75-78) ✓                       | **P1-1** + **P2-5** (push sans droit destinataire)              |
| `chatter/[id]/pieces-jointes` POST        | 19-87  | `verifierDroit` **après** fetch message (:25→:34) ; `"ecriture"` bonne table                                                             | **Aucun filtre RLS**                                                   | File ✓, MIME allowlist ✓, taille 10 Mo ✓ **mais après `formData()` complet**          | **P1-1** + **P2-3** + **P3-6**                                  |
| `chatter/pieces-jointes/[id]/fichier` GET | 11-55  | session (:15) + `estAutorise(role, tableDroitPour(entiteType),"lecture")` (:43) — équivalent MATRICE mais **404 avant 403** (:38 vs :43) | **Aucun filtre RLS**                                                   | params non zod                                                                        | **P1-1** + **P3-7/8/9/10**                                      |
| `chatter/mentions/route.ts` GET           | 14-62  | session + `verifierDroit("chatterMentions","lecture")` (:20) ✓                                                                           | **`utilisateurId = session.userId` (:51) ✓**                           | n/a (GET)                                                                             | **P2-4** (corps sans droit entité sous-jacente — MEN2 confirmé) |
| `chatter/mentions/non-lues` GET           | 9-26   | **session seule, AUCUN `verifierDroit` (:10-13)**                                                                                        | `utilisateurId = session.userId` + `luLe IS NULL` (:18-23) ✓           | n/a                                                                                   | **P2-2** (MEN1 confirmé, sévérité à trancher)                   |
| `chatter/mentions/[id]/lu` POST           | 7-44   | session + `verifierDroit("chatterMentions","ecriture")` (:16) ✓                                                                          | **`utilisateurId = session.userId` (:28) ✓ → 404 sinon**               | n/a                                                                                   | **conforme** (aucun constat)                                    |
| `suivi-erreurs-client.tsx`                | 1-93   | POST `/api/erreurs` = `verifierDroit("erreursApplication","ecriture")` (route :42) ✓, lecture `editeur` seul (MATRICE L154-161)          | signalement auto-scopé `utilisateurId` déduit session (route :50-57) ✓ | `erreurClientSchema` : message ≤2000, pile ≤10000, route ≤500 (validation :330-334) ✓ | **conforme** (constats Info seulement)                          |

---

## 3. Fichiers lockés rencontrés

**Aucun lock `statut=locké` sur les 6 fichiers au moment du GO final.** Locks citant le périmètre (tous **libérés**, voir tableau §1) + fluctuation `hdz4-chatter-mentions-lu` (`locké` lu en cours de session, re-vérifié `libéré` avant rédaction, bus horodatages concordant). Les 13 autres locks actifs au re-scan portent sur des périmètres hors chatter. Aucune exclusion appliquée, 6/6 routes auditées.

---

## 4. Constats P1 / P2 / P3 (ligne exacte)

### P1

- **P1-1 — Contournement RLS cross-portefeuille sur tout le chatter** (confirmé, famille déjà ouverte par do0t) — `src/app/api/chatter/route.ts:24-66` (GET), `:68-130` (POST) via `:153`, `src/app/api/chatter/[id]/pieces-jointes/route.ts:34-39`, `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts:42-45`.
  Les routes fiches appliquent la sécurité granulaire par ligne (`accesAutorise`/`clauseResponsable`, `src/lib/rls.ts:31-51`, `ROLES_FILTRES = {gestionnaire, mc}`) : `contacts/[id]/route.ts:55`, `evenements/[id]/route.ts:23,60`, `artistes/[id]/route.ts:30`. **Aucune des 4 routes chatter n'appelle `accesAutorise` ni `clauseResponsable`** → un `gestionnaire` (droit table-wide `contacts/adherents/artistes/evenements/paiements` dans la MATRICE) ou un `mc` (`evenements:lecture`) **lit, écrit et joint des fichiers dans le chatter de fiches dont `responsableId` est un autre utilisateur**, exactement là où l'accès à la fiche elle-même est refusé 403. La fiche est protégée, son fil ne l'est pas = incohérence exploitable.
  _Correctif_ : charger l'entité puis `accesAutorise(session, entite.responsableId)` dans `lireEtVerifierEntite` (GET/POST) et avant upload/download (après résolution `entiteType` du message).

### P2

- **P2-2 — `mentions/non-lues` sans `verifierDroit` (fail-open partiel)** — `src/app/api/chatter/mentions/non-lues/route.ts:10-13` : seul `obtenirSession` + 401, aucun `verifierDroit` alors que la route sœur `mentions/route.ts:20-21` l'appelle. Un `artiste`/`editeur` (aucun droit `chatterMentions` dans la MATRICE, `autorisation.ts:144-149`) reçoit 200 + compteur là où la sœur renvoie 403. Donnée exposée : **un entier scopé `session.userId` seulement** → je classe **P2** (aligné BM1), **divergence avec MEN1 (P1, c411 vague 6) à trancher par COORD1** (question déjà ouverte : c411 #74). Correctif : `verifierDroit(request, "chatterMentions", "lecture")` en tête.
- **P2-3 — Upload : contrôle de taille APRÈS `formData()` complet (DoS mémoire)** — `src/app/api/chatter/[id]/pieces-jointes/route.ts:41` (`await request.formData()`) puis `:55-62` (test `> TAILLE_MAX_OCTETS`). Le corps entier est bufferisé en mémoire avant tout contrôle ; aucune garde `Content-Length` préalable, pas de limite de body côté route handler → un appelant authentifié avec `ecriture` peut envoyer un payload massif avant d'être refusé (10 Mo seulement vérifiés après coup).
- **P2-4 — Mentions : corps + auteur + UUID fiche rendus sans droit sur l'entité sous-jacente** — `src/app/api/chatter/mentions/route.ts:42,51` (champs `corps`, `auteurNom`, `entiteType`, `entiteId` dans la réponse) : le scoping par `utilisateurId` est correct, mais aucun contrôle du droit de lecture sur la fiche citée → un `mc` (pas de `lecture` `contacts`/`paiements` dans la MATRICE) reçoit le corps complet d'un message de fiche qu'il ne peut pas ouvrir via `GET /api/chatter` = contournement du filtre d'entité (MEN2 confirmé).
- **P2-5 — Notification push à des rôles sans droit de lecture** — `src/app/api/chatter/route.ts:100-125` (insertion mentions pour tout `utilisateursValides` + `notifierMention` avec `corps.slice(0,200)` :121) vs `autorisation.ts:144-149` (MATRICE `chatterMentions` sans `artiste`/`editeur`) : un destinataire sans aucun droit sur l'entité reçoit quand même un extrait de message en push, puis 403 sur la liste (MEN3 confirmé — dégradation incohérente, extrait potentiellement sensible).

### P3

- **P3-6 — Oracle d'existence avant auth** — `src/app/api/chatter/[id]/pieces-jointes/route.ts:25-32` (fetch message → 404) **avant** `:34-39` (`verifierDroit` → 401/403) : un non-authentifié distingue « message existe » (401) de « message inexistant » (404) sur les UUID.
- **P3-7 — 404 avant 403 au téléchargement (énumération d'IDs authentifiée)** — `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts:38-45` : fetch → 404 puis `estAutorise` → 403 ; un authentifié sans droit sur la table discrimine l'existence des pièces.
- **P3-8 — `readFile` sans `try/catch` (500 opaque)** — `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts:47` : fichier orphelin/disque → exception non structurée (contraste : `documents/[id]/fichier/route.ts:59-63` renvoie 404 JSON). Pas de fuite `error.stack` en prod, mais réponse non-JSON.
- **P3-9 — Headers de téléchargement incomplets** — `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts:49-53` : `Content-Type` = MIME déclaratif stocké, **absence de `X-Content-Type-Options: nosniff` et `Cache-Control: private, no-store`** (présents sur `documents/[id]/fichier/route.ts:69-70`).
- **P3-10 — `cheminFichier` non validé côté serveur à la lecture (traversal défensif)** — `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts:47` : `path.join(DOSSIER_CHATTER, piece.cheminFichier)` sans vérification que le chemin résolu reste sous `DOSSIER_CHATTER`. Non exploitable aujourd'hui (écriture uniquement `randomUUID.ext`, `chatter/[id]/pieces-jointes/route.ts:64`, allowlist MIME `chatter-stockage.ts:9-13`) ; aucune défense si une ligne est altérée en base.
- **P3-11 — `entiteId` / `params.id` non validés UUID** — `src/app/api/chatter/route.ts:140` (query `entiteId`), `chatter/[id]/pieces-jointes/route.ts:23` : une valeur non-UUID déclenche une erreur Postgres (`invalid input syntax for type uuid`) → 500 non structuré au lieu de 400.
- **P3-12 — Aucun test sur 4 des 6 routes** — seuls `mentions/route.test.ts` et `mentions/[id]/lu/route.test.ts` existent ; sans non-régression sur `chatter/route.ts`, l'upload, le download et `non-lues` (route justement sans `verifierDroit`), les correctifs P1/P2 ne sont pas verrouillés.
- **P3-13 — Upload : `nomOriginal` non borné ni normalisé** — `src/app/api/chatter/[id]/pieces-jointes/route.ts:75` (`fichier.name` stocké tel quel, aucun `.max`) ; renvoyé en JSON (:82) et en header (:52 du download, encodé `encodeURIComponent` → pas d'injection header, mais longueur/contrôles non bornés). Fichiers orphelins si l'insert échoue après `writeFile` (:66-79), aucun quota de volume (`chatter-stockage.ts:15` : plafond 10 Mo **par fichier**, rien de cumulatif).

### Info

- **I-1** — `/api/chatter` est **absent de `PREFIXES_RBAC`** (`src/lib/rbac-middleware.ts:17-46`) : le filet middleware redondant ne couvre pas le chatter (logique de table dynamique non mappable statiquement) → le contrôle repose **uniquement** sur les 6 routes. Cohérent avec le commentaire L12-16, mais à garder en tête lors de l'ajout d'une route chatter.
- **I-2** — Warning build « path.join dynamique » sur `chatter/[id]/pieces-jointes` = tracing Turbopack (signalé récurrent dans les rapports QA), pas une faille ; le chemin disque est généré serveur.
- **I-3** — `mentions/route.ts` : `obtenirSession` doublé avec `verifierDroit` (L15 puis L20) ; `.limit(50)` sans cursor (badge >50 incohérent avec la liste) — reprise MEN6/MEN8.
- **I-4** — `suivi-erreurs-client.tsx` : envoie `route: window.location.pathname` (**sans query string** → pas de jeton/PII d'URL), `message` ≤2000 et `pile` ≤10000 bornés par zod ; stockage lecture `editeur` seul (MATRICE `erreursApplication`, `autorisation.ts:154-161`) ; `utilisateurEmail`/`nom` exposés par `GET /api/erreurs:26-27` = PII **volontaire** (support MIDAS), conforme. Un utilisateur authentifié peut injecter du contenu libre dans `message`/`pile` (affichage échappé React, pas d XSS côté serveur) — spam de la file d'erreurs, pas de quota.
- **I-5** — `GET /api/chatter` ne vérifie pas l'existence de l'entité (renvoie `[]`) — pas de fuite, mais masque une typo d'`entiteId` derrière un résultat vide.
- **I-6** — `utilisateurs/mentionnables/route.ts:21` : liste id+nom ouverte à tout rôle authentifié, `editeur` exclu, `actif=true` — documenté et assumé (hors MATRICE `utilisateurs`), conforme.

---

## 5. PREUVES (extraits)

- **P1-1** : `chatter/route.ts:153` `const refus = verifierDroit(request, tableDroitPour(entiteTypeBrut), droit);` — aucun `accesAutorise`/`clauseResponsable` dans le fichier (grep `rls|accesAutorise|clauseResponsable|responsableId` sur `src/app/api/chatter/**` → **0 occurrence**). Comparatif : `evenements/[id]/route.ts:23` `if (!accesAutorise(obtenirSession(request), evenement.responsableId))`.
- **P2-2** : `non-lues/route.ts:10-13` vs `mentions/route.ts:20-21` `const refus = verifierDroit(request, "chatterMentions", "lecture");`.
- **P2-3** : `pieces-jointes/route.ts:41` `const formulaire = await request.formData();` … `:55` `if (fichier.size > TAILLE_MAX_OCTETS)` — contrôle post-buffer, aucun `Content-Length` avant `:41`.
- **P2-4** : `mentions/route.ts:42` `corps: chatterMessages.corps,` + `:42` `entiteType/entiteId` renvoyés, jointure uniquement sur `messageId` (`:46-50`), aucune jointure/contrôle sur la table de l'entité.
- **P2-5** : `chatter/route.ts:115-125` `notifierMention(u.id, { … corps: validation.donnees.corps.slice(0, 200) … })` pour `utilisateursValides` issus d'une simple existence en base (`:102-105`).
- **Conformes** : `mentions/[id]/lu/route.ts:26-30` `and(eq(chatterMentions.id, id), eq(chatterMentions.utilisateurId, session.userId))` → `:33-35` 404 ; `chatter/route.ts:75-78` `validerCorps(chatterMessageSchema, corps)` → 400 `{ error }` ; `:142-151` allowlist `estEntiteChatterValide` → 400 ; `:64` `const nomFichier = \`${randomUUID()}.${extension}\``(aucun nom client au chemin) ; grep`console\.`/`error.stack`sur`src/app/api/chatter/**`+`src/lib/chatter*.ts` → **0 occurrence**.

---

## 6. AUCUN COMMIT

**0 commit, 0 push, 0 modification hors `docs/coord-audit-chatter.md`.** Aucune commande npm (lint/test/build/tsc non exécutés, conforme INTERDITS). Aucun lock posé ni libéré, bus (tasks/registry/log/locks) intact. Zone `src/**` non modifiée.

## 7. RISQUES

- **Exploitabilité P1-1** : un gestionnaire (ou mc sur `evenements`) lit/écrit/ joint des messages et justificatifs de fiches hors portefeuille — fuite inter-équipes de données personnelles/financières (contacts, paiements) et falsification de fils internes. Nécessite un compte `gestionnaire`/`mc` authentifié (pas d'accès anonyme).
- **P2-3** : DoS mémoire par upload massif avant contrôle (un seul appelant authentifié suffit).
- **P2-4/P2-5** : divulgation d'extraits de messages à des rôles sans droit sur la fiche (canal push + centre de notifications).
- **Couverture** : `/api/chatter` hors `PREFIXES_RBAC` → toute route ajoutée sans `verifierDroit` sera fail-open sans filet (cas `non-lues` déjà en prod).
- **Dette** : 4 des 6 routes sans test → non-régression des correctifs non garantie.

## 8. PROCHAINE ACTION

Transmettre à COORD1 : **1 P1 / 4 P2 / 8 P3 / 6 Info** sur 6 routes + 1 composant. Suggéré en priorité : (1) correctif P1-1 (`accesAutorise` dans `lireEtVerifierEntite` + upload + download), (2) `verifierDroit` sur `non-lues` (P2-2, une ligne), (3) garde `Content-Length` avant `formData()` (P2-3). Correctifs à assigner à un agent `db-api`/`general` en écriture (hors périmètre de cet audit lecture seule).

## 9. QUESTIONS POUR COORD1

1. **Divergence de sévérité MEN1/BM1** (déjà posée c411 #74) : `/api/chatter/mentions/non-lues` sans `verifierDroit` → **P1** (fail-open deny-by-default) ou **P2** (entier scopé seul) ? Je penche **P2** — trancher pour prioriser.
2. **P1-1** : confirmer que la RLS `responsableId` doit s'appliquer au chatter (ma recommandation : oui, cohérent avec les routes fiches) — le classement en P1 conditionne l'ordre des correctifs.
3. **P2-5** : voulez-vous que seuls les utilisateurs ayant `lecture` sur l'entité soient mentionnables/notifiés (filtre à la création), ou le push à un rôle sans droit est-il assumé (D-CHAT2) ?
4. **P3-9/10** : aligner le download chatter sur les headers `documents/[id]/fichier` (`nosniff`, `Cache-Control: private, no-store`) + garde de chemin résolu — GO correctif bas coût ?
