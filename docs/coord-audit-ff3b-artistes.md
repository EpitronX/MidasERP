# Audit d'arbitrage P1 — `src/app/api/artistes/route.ts` + `src/app/api/artistes/[id]/route.ts`

**Agent** : ff3b — **Date** : 2026-12-30 — **Nature** : LECTURE SEULE (arbitrage de divergence entre 4 audits)
**Mémoire au lancement** : `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=6497328` (**6 497 328 KB** libres).
**Écritures** : aucun correctif appliqué ; seul fichier écrit = le présent rapport.

---

## 1. Périmètre

**Audité (lecture seule) :**
- `src/app/api/artistes/route.ts` (GET collection, POST) — 32 lignes, lu intégralement.
- `src/app/api/artistes/[id]/route.ts` (PATCH, DELETE) — 49 lignes, lu intégralement.

**Contexte de preuve (lecture seule) :**
- `src/lib/rls.ts` (51 lignes, intégral) : `clauseResponsable`, `accesAutorise`, `ROLES_FILTRES`.
- `src/lib/api.ts` (41 lignes, intégral) : `supprimerParId`.
- `src/lib/autorisation.ts` : `MATRICE.artistes` (lignes 40-43), `estAutorise` (277-279), `verifierDroit` (286-302).
- `src/lib/validation.ts` : `champVersion` (11-17), `artisteSchema` (76+).
- Pièces jointes nécessaires à l'arbitrage : `src/lib/ecriture-auditee.ts` (`modifierAvecAudit` 70-117, `supprimerAvecAudit` 138-167), `src/lib/rbac-middleware.ts:19`, `src/db/schema-metier.ts:73-94` (table `artistes` : `id` uuid, `responsable_id` uuid FK, `version`).

**Rapports d'antériorité confrontés :**
`docs/coord-coord-20261230-160428-7k2m-report.md` (Audit 12, l.162-167 ; Audit 5, l.98), `docs/coord-coord-20261230-135708-9swh-report.md` (repli `artistes/[id]`, l.379-411 — *note : le chemin cité dans la mission, sans le préfixe `coord-`, n'existe pas*), `docs/coord-20261230-015455-v0hf-report.md` (l.404), `docs/coord-20261230-160415-eaa3-report.md` (Q12, l.235 ; Audit #5, l.307), `docs/coord-20261230-160431-c411-report.md` (§ Audit A collection, l.253-274), `docs/coord-coord-20261230-020354-r9en-report.md` (P1-1 api.ts, l.295 ; P1-1 ecriture-auditee, l.334).

**Zones interdites respectées** : aucun code source modifié, aucun npm/test, aucun commit, aucun fichier hors `docs/coord-audit-ff3b-artistes.md` touché. Contacts, documents, prospection, support, webhooks, vitrine, finance lot25, `auth.ts`, `store/panier/commander` non ouverts.

---

## 2. Arbitrage (verdict tranché)

### Verdict

**Le DELETE ne protège PAS l'accès scopé (asymétrie confirmée), MAIS l'absence de `clauseResponsable` n'est PAS exploitable aujourd'hui : ce n'est PAS un P1. Classification retenue : P3 (dette structurelle latente, défense en profondeur cassée).**

- **swh a raison** (0 P1, asymétrie signalée) — le seul des quatre à avoir la classification correcte.
- **7k2m et r9en ont tort sur la sévérité (P1)** — leur constat factuel est exact, leur classement est excessif, et il est **auto-contradictoire** : 7k2m classe le même fait en P1 (Audit 5) et en P3 (Audit 12) dans le même rapport.
- **v0hf** : section `artistes/[id]` **absente du fichier** (voir §4) → non vérifiable, donc non retenu.
- **eaa3 (Q12)** : la question est légitime, la réponse est donnée en §5.

### Preuves fichier:ligne

**A. Le contrôle RBAC existe bel et bien sur le DELETE (aucun `verifierDroit` manquant).**
- `src/app/api/artistes/[id]/route.ts:48` → `return supprimerParId(request, "artistes", artistes, id)`.
- `src/lib/api.ts:23-24` → `const refus = verifierDroit(request, droitTable, "suppression"); if (refus) return refus;` — le refus 401/403 est retourné tel quel **avant** toute requête DB.
- Collection : `src/app/api/artistes/route.ts:10-11` (GET) et `:21-22` (POST) appellent explicitement `verifierDroit`. **Pas de `verifierDroit` manquant sur la collection** (conforme c411 § Audit A, l.264).
- Second filet central : `src/lib/rbac-middleware.ts:19` → `{ prefix: "/api/artistes", table: "artistes" }`.

**B. Qui peut réellement appeler `DELETE /api/artistes/[id]` ? (dénombrement exhaustif des 6 rôles + anonyme)**

| Appelant | Verdict | Preuve |
|---|---|---|
| anonyme | 401 | `autorisation.ts:292-295` |
| `artiste` | **403** | absent de `MATRICE.artistes` → `estAutorise` = `?? false` (`autorisation.ts:277-279`, `:297-299`) |
| `mc` | **403** | idem (aucune ligne `mc` dans `artistes`, `autorisation.ts:40-43`) |
| `pilotage` | **403** | idem |
| `editeur` | **403** | idem |
| `gestionnaire` | **403** | `MATRICE.artistes.gestionnaire = ["lecture","ecriture"]` (`autorisation.ts:42`) — **pas de `suppression`** |
| `administrateur` | 204/404/409 possible | `MATRICE.artistes.administrateur` inclut `suppression` (`autorisation.ts:41`) |

**Réponse à la question posée : un `artiste` ne peut PAS supprimer l'artiste d'autrui** (ni le sien) via cette route : il n'a aucun droit `artistes` table-wide, son accès passe par `/api/moi/*` (AGENTS.md, `autorisation.ts` commentaires).

**C. Le seul rôle autorisé est structurellement non filtré par le RLS → la clause serait un no-op.**
- `src/lib/rls.ts:18` → `const ROLES_FILTRES: ReadonlySet<Role> = new Set(["gestionnaire", "mc"])` — `administrateur` n'y figure pas.
- `src/lib/rls.ts:35` → `if (!session || !filtrageActif(session.role)) return undefined;` → pour un admin, `clauseResponsable(session, artistes.responsableId)` retourne **`undefined`**, c'est-à-dire exactement le comportement actuel du DELETE.
- Conséquence : **ajouter `clauseResponsable` dans le DELETE actuel ne changerait aucun comportement pour aucun appelant possible.** Il n'existe aujourd'hui **aucun** rôle à la fois (i) filtré par RLS et (ii) titulaire de `artistes:suppression`.

**D. L'asymétrie GET/PATCH vs DELETE est réelle et documentée.**
- GET liste : `src/app/api/artistes/route.ts:16` → `.where(clauseResponsable(obtenirSession(request), artistes.responsableId))` ✔
- PATCH : `src/app/api/artistes/[id]/route.ts:30` → `clauseResponsable(session, artistes.responsableId)` passé en `conditionAcces`, appliqué à la lecture **et** à l'écriture (`ecriture-auditee.ts:80-93`) ✔ — pas d'asymétrie intra-PATCH.
- DELETE : `src/app/api/artistes/[id]/route.ts:43-49` → **aucune condition de périmètre**, et `supprimerAvecAudit` (`ecriture-auditee.ts:138-143`) **n'accepte tout simplement pas de paramètre `conditionAcces`** (select `:145` et delete `:150` = `eq(table.id, id)` seul) — alors que `modifierAvecAudit` l'accepte (`ecriture-auditee.ts:77`). L'asymétrie est donc **structurelle au helper**, pas seulement un oubli de la route.

**E. Version / UUID.**
- Version : PATCH impose `champVersion` (`[id]/route.ts:15`, `validation.ts:11-17`) + verrou optimiste dans le `WHERE` (`ecriture-auditee.ts:91-93`) ✔ ; DELETE sans verrou de version = choix normal ✔.
- UUID : `id` **jamais validé** (`[id]/route.ts:13`, `:47`) alors que la colonne est `uuid` (`schema-metier.ts:74`) → un id malformé provoque SQLSTATE 22P02 hors du catch 23503 → **500 au lieu de 400/404** (voir P2-1 ci-dessous).

**F. RLS fail-open hors périmètre direct.** `rls.ts:35` retourne `undefined` si `session` est nulle (fail-open), alors que `accesAutorise` échoue en fail-closed (`rls.ts:48`) — **non exploitable ici** car `verifierDroit` renvoie 401 avant tout appel (`api.ts:293-295`, `route.ts:10-11`), mais c'est bien le mécanisme qui, une fois la session disparue chez un appelant futur, ferait disparaître le périmètre en silence. Dédup : 7k2m Audit 5 P1-1, r9en P1-3 (mêmes faits, même fichier).

### Chaîne d'exploitation du prétendu P1 — pourquoi elle est cassée

`DELETE /api/artistes/<uuid>` → `supprimerParId` → `verifierDroit("artistes","suppression")` → **403 pour tout rôle filtré (gestionnaire/mc)** → jamais atteint par un acteur qui pourrait abuser du périmètre. Le « IDOR de suppression » de 7k2m/r9en exige un rôle **filtré** ET **suppression** : la MATRICE rend cette intersection **vide** (`autorisation.ts:40-43` × `rls.ts:18`). C'est exactement ce que 7k2m écrit lui-même ligne à ligne : « latente, inexploitable : `suppression` = administrateur seul, non filtré » (`7k2m-report.md:166`) et r9en : « pas d'exploitation immédiate observée » (`r9en-report.md:295`). **Un P1 n'est pas « exploitable si la MATRICE change demain » : il l'est aujourd'hui.**

---

## 3. Constats

### P1
*Aucun.* (0 P1)

### P2
- **P2-1 — `id` non validé en uuid → 500 au lieu de 400/404.** `src/app/api/artistes/[id]/route.ts:13,47` : `const { id } = await params` sans `z.uuid()` ; colonne `uuid` (`src/db/schema-metier.ts:74`) → SQLSTATE 22P02 non intercepté par `estViolationContrainteFk` (catch limité à 23503, `ecriture-auditee.ts:151-153`) → 500 sur PATCH **et** DELETE. Aligné sur 7k2m Audit 12 P2-1 (`7k2m-report.md:164`) et Audit 1 P2-1 (`:23`).

### P3
- **P3-1 — DELETE sans condition de périmètre : asymétrie confirmée, latente, inexploitable aujourd'hui (le sujet de l'arbitrage).** `src/app/api/artistes/[id]/route.ts:48` → `src/lib/api.ts:26` → `src/lib/ecriture-auditee.ts:145,150` (`eq(table.id, id)` seul) ; contrasté avec GET `artistes/route.ts:16` et PATCH `[id]/route.ts:30`. Neutralisé par `MATRICE.artistes` (admin seul, non filtré — preuves B/C ci-dessus). Risque : **toute évolution future de la MATRICE** (ex. accorder `suppression` à `gestionnaire`) crée immédiatement un IDOR de suppression inter-portefeuille, sur **~24 routes** partageant `supprimerParId` (dette transverse, cf. r9en l.295, 7k2m `:172`).
- **P3-2 — `request.json()` sans garde → 500 sur JSON malformé.** `src/app/api/artistes/[id]/route.ts:15` (et `artistes/route.ts:24`) : pas de try/catch, `validerCorps` ne voit jamais l'exception de parse. (7k2m Audit 12 P3, `:166`.)
- **P3-3 — `responsableId` FK non contrôlée → 500 au lieu de 409.** `src/app/api/artistes/[id]/route.ts:30` + `validation.ts:83` (uuid nullable, aucune existence/rolécible testée) ; un UUID inexistant lève FK violation → rethrow (voir aussi 7k2m Audit 4/9 : le détecteur 23503 est mort sur `DrizzleQueryError`). Même motif en création `artistes/route.ts:29`. Dédup : r9en P1-7 (même fait, autre classement).
- **P3-4 — POST sans règle d'affectation du `responsableId`.** `src/app/api/artistes/route.ts:29` : `creerAvecAudit` sans clause ni auto-assignation → ligne créée soit `NULL` (« non repris » = visible par **tous** les rôles filtrés, `rls.ts:36`), soit assignée à n'importe quel UUID fourni par le client → un gestionnaire peut céder un artiste hors portefeuille ou se le faire disparaître. Dédup : r9en P1-7, 9swh P3-3 (`9swh-report.md:397`).

### Info
- **I-1** — Pas de GET unitaire dans `[id]/route.ts` : seul PATCH/DELETE exportés → 405 sur GET, conforme (7k2m Audit 12 Info, `:167`).
- **I-2** — `clauseResponsable` fail-open si session nulle (`rls.ts:35`) : **non exploitable sur ces routes** (`verifierDroit` 401 en amont) ; déduplicué avec 7k2m Audit 5 P1-1 (`:97`) et r9en P1-3 (`:295`), non recompté ici.
- **I-3** — Double filet RBAC central présent : `src/lib/rbac-middleware.ts:19` (`/api/artistes`) — renforce la conclusion « inexploitable ».
- **I-4** — PATCH conforme sur 5 points : `verifierDroit` avant parse (`[id]/route.ts:10-11`), zod strip anti mass-assign (`:15`), verrou optimiste `champVersion` (`:15,21,28`), `clauseResponsable` lecture+écriture (`:30`), audit transactionnel (`:23` → `ecriture-auditee.ts:107-113`).
- **I-5** — Collection `artistes/route.ts` conforme : `verifierDroit` GET+POST, `clauseResponsable` sur la liste, écriture via `creerAvecAudit` — **concordant avec c411 § Audit A** (0 P1, `c411-report.md:263-264`).
- **I-6** — `v0hf` : la section `artistes/[id]` (audits 6-8) a été **perdue par un restore externe** (`v0hf-report.md:379` note de bordereau + `:404` « audits 6 à 8 … artistes/[id] non couverts ») ; le décompte « 0 P1 / 2 P2 / 7 P3 » attribué à v0hf **n'est pas vérifiable dans le fichier actuel** → ignoré dans l'arbitrage.

---

## 4. Confrontation aux rapports d'antériorité — qui a raison ?

| Rapport | Position | Décision | Pourquoi |
|---|---|---|---|
| **7k2m** Audit 5 P1-2 (`:98`) | `supprimerParId` sans RLS = **P1** | **Tort sur la sévérité** | Auto-contradictoire : son propre Audit 12 (`:166`) classe le même fait « P3 — latente, inexploitable : suppression = administrateur seul, non filtré ». Un P1 doit être exploitable aujourd'hui ; l'intersection {filtré} ∩ {suppression} est vide (preuves B/C). |
| **7k2m** Audit 12 (`:162-167`) | 0 P1 / 2 P2 / 3 P3, DELETE en P3 | **Raison** | Concordant avec mon arbitrage sur le fond (P2-1 uuid confirmé, P3 DELETE confirmé). |
| **r9en** P1-1 api.ts (`:295`) | Suppression sans RLS = **P1** « fail-open structurel » | **Tort sur la sévérité, raison sur les faits** | Il écrit lui-même « impact actuel limité par la matrice … pas d'exploitation immédiate observée » : c'est la définition d'une P3, pas d'un P1. Sa recommandation R-A (aligner `supprimerAvecAudit` sur `modifierAvecAudit`) est correcte et reprise en §5. |
| **swh** repli (`9swh-report.md:383,394`) | « Asymétrie réelle = DELETE vs PATCH … neutralisée aujourd'hui par la MATRICE », **0 P1, P3-1** | **RAISON — le seul bon arbitrage** | Analyse complète : IDOR PATCH inexistant, droits exacts, latence conditionnée à une évolution de MATRICE (Q36), pattern répété 20+ routes. Identique à ma preuve B/C. |
| **v0hf** (0 P1 / 2 P2 / 7 P3) | section perdue | **Non vérifiable** | `v0hf-report.md:404` : audits 6-8 non couverts/lost ; le décompte allégué ne figure pas dans le fichier. S'il est exact, il converge avec « 0 P1 ». |
| **eaa3 Q12** (`:235`, `:307`) | demande si le « P1 » va au GO Q10 | **Question ouverte sans réponse — réponse en §5** | eaa3 reprend le classement 7k2m/r9en sans le trancher ; son constat factuel (`:307`) est exact, sa qualification « P1 » héritée est à corriger en P3. |
| **c411 § Audit A** (`:263-264`) | collection 0 P1 | **Raison** | Collection conforme ; ne traite pas le `[id]` DELETE, donc pas en concurrence — les deux sont complémentaires. |

**Synthèse : swh a raison. 7k2m et r9en ont raison sur les faits, tort sur P1. v0hf non vérifiable. eaa3 Q12 mérite la réponse ci-dessous. c411 hors sujet sur ce point mais juste.**

---

## 5. Réponse à eaa3 (Q12) — « intégrer ce P1 au GO Q10 ? »

**Q12 n'a plus lieu d'être en l'état : il n'y a plus de P1 à intégrer.** Réponse tranchée :
1. **Ne pas créer d'urgence P1** ni de GO dédié sur le seul DELETE.
2. **Traiter P3-1 en deux coups** :
   - **Immédiat, sans GO** : documenter l'invariant « **`artistes:suppression` = rôles globaux non filtrés (admin seul)** » dans `rls.ts` (commentaire de tête) + README, et répondre à **Q36** de swh — c'est ce qui rend le statu quo *délibéré* et non *oublie*.
   - **Sous le GO Q10 (chantier artistes, même fenêtre que les correctifs de pages `artistes/[id]`)** : option A (voir §6) sur cette route, ou option B si le GO couvre déjà `supprimerParId`.
3. **Ne pas fusionner avec Q10 mécaniquement** si Q10 ne touche que les Server Components : le correctif vit dans l'API + `ecriture-auditee.ts` (périmètre lib partagé 24 routes) — dans ce cas, l'option A (route seule) est le bon découpage.

---

## 6. Correctif minimal proposé (texte uniquement — RIEN n'a été appliqué)

**Option A — route seule, sans toucher à la lib (découpage recommandé si Q10 est centré UI) :**
Dans `src/app/api/artistes/[id]/route.ts`, avant l'appel de `supprimerParId` (ligne 48) :
1. `obtenirSession(request)` ;
2. charger la ligne par id (`select … where eq(artistes.id, id).limit(1)`) → **404 `{ error: "Introuvable" }` si absente ;
3. `if (!accesAutorise(session, ligne.responsableId)) return 404` (404 plutôt que 403 : anti-oracle, conforme au motif `evenements/[id]/route.ts:23` déjà cité par swh) ;
4. puis `return supprimerParId(request, "artistes", artistes, id)`.
- Limite assumée : TOCTOU lecture→suppression (fenêtre negligible, ligne déjà verrouillée par le RBAC admin) ; inutile aujourd'hui tant que la MATRICE ne change pas — c'est de la défense en profondeur.

**Option B — correctif structurel (transverse, GO dédié, ~24 routes) :**
1. `src/lib/ecriture-auditee.ts` : ajouter `conditionAcces?: SQL` à `supprimerAvecAudit`, appliqué à la lecture (L145) **et** au `delete … where` (L150), exactement au modèle de `modifierAvecAudit` (L77, 80-83, 91-93) ; ligne hors périmètre → `introuvable` → 404.
2. `src/lib/api.ts` : propager `conditionAcces?: SQL` dans `supprimerParId` (L17-26).
3. Routes des tables scopées (`artistes`, `contacts`, `evenements`) : passer `clauseResponsable(obtenirSession(request), <table>.responsableId)`.
4. Couverture : test unitaire `supprimerParId` (401/403/404 hors périmètre/409 FK/204) — cf. P2-2 de 7k2m `:25`.

**Correctifs indépendants (même GO que P2-1 si ouvert) :**
- **P2-1** : valider `id` en uuid en tête des deux verbes (`z.uuid().safeParse(id)` → 404/400 avant toute requête), idéalement dans `supprimerParId` pour les 22 routes.
- **P3-2** : envelopper `await request.json()` dans un try/catch → 400 `{ error: "JSON invalide" }` (PATCH `[id]/route.ts:15`, POST `route.ts:24`).
- **P3-3** : catcher la FK violation sur `responsableId` → 409 (dépend du fix `DrizzleQueryError.cause` — 7k2m Audit 9).

---

## 7. Recommandations

1. **Ne pas porter ce constat en P1 dans le GO** : corriger le libellé dans tout rapport qui l'a propagé (7k2m Audit 5 P1-2, r9en P1-1, eaa3 Q12) → **P3 latente** ; les compteurs de P1 du backlog sont surévalués d'au moins 2 unités sur ce point (7k2m + r9en = même fait compté deux fois et deux fois en trop).
2. **Répondre à Q36 (swh)** : figer l'invariant « suppression = rôles globaux » ou annoncer l'ouverture de `suppression` à `gestionnaire` — **c'est ce choix qui détermine P3 (documenter) vs P1 réel (corriger avant MATRICE)**.
3. **Dédupliquer le signal** : r9en et 7k2m ont remonté le **même** `supprimerParId` sur `api.ts`/`ecriture-auditee.ts` — un seul ticket transverse (modèle R-A/R-B de r9en, `:341`) ; idem pour le fail-open `rls.ts:35` (2 remontées P1 pour un fait unique, non exploitable sur ces routes).
4. **Ordre de traitement suggéré** : P2-1 (uuid, quick win, 2 routes) → documentation invariant (Q36) → Option A sous GO Q10 → Option B en chantier lib unique.
5. **Côté process** : exiger qu'un classement P1 soit accompagné d'une **chaîne d'exploitation nommant le rôle attaquant** (cf. §2 tableau) ; les quatre P1 « défense en profondeur » de ce périmètre (7k2m×2, r9en×2) se sont révélés inertes à l'analyse — même méthode sur les 19 P1 cumulés du rapport 7k2m.

---

**Bilan : 0 P1 / 1 P2 / 4 P3 / 6 Info.**
