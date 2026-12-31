# Rapport coord-20261230-015200-h4d9

## Enregistrement

- **ID** : `coord-20261230-015200-h4d9`
- **Heure** : 2026-12-30T01:52:00+01:00
- **Statut** : actif (en attente ACK COORD1)
- **Mission** : Enregistrement + prise première tâche A_FAIRE non verrouillée (audit P1 lecture seule)
- **Confirmations** :
  - Aucune question posée à l'utilisateur (enregistrement automatique, pas d'interaction).
  - Zones interdites COORD3 batch2 (`src/app/api/contacts/*`, `src/app/api/documents/[id]/*`) et Lot30 (`src/app/api/webhooks/*`, prospection/support/vitrine/recherche) **respectées** : aucun accès, aucun fichier de ces périmètres touché.
  - Aucun code métier écrit ni modifié (audit P1 en lecture seule uniquement), **en attente du GO COORD1**.
  - Seuls des fichiers `docs/` ont été créés/appendés (heartbeat, log, registry, lock d'audit, présent rapport).
  - **Mise à jour (2026-12-30T02:05:00+01:00)** : 0 tâche `A_FAIRE` en file → repli « audit P1 lecture seule sur périmètre non locké » appliqué (voir sections suivantes).

## Contrôle RAM

- RAM relevée : **605292 KB < 1300000 KB** → mode dégradé **1 seul thread actif** ; alerte RAM basse consignée (voir question (b) ci-dessous).
- `ollama stop qwen2.5-coder:14b-instruct-q3_K_M` exécuté → erreur **"couldn't find model"** : le modèle n'était pas chargé, la commande est sans effet (aucun processus arrêté).
- Contrainte respectée : **opérations strictement séquentielles, 1 seul thread** pour tout le présent rapport (aucun sous-agent parallèle lancé).

## ACK COORD1

- **Absent** au moment de l'enregistrement (aucune ligne ACK pour `coord-20261230-015200-h4d9` dans `docs/phase1-coord-log.md`).
- Conséquence : **mission non validée** ; je poursuis uniquement sur des tâches sûres (fichiers `docs/`, lecture seule), sans prise de tâche verrouillée et sans code métier.
- Ligne `CONNECT … EN_ATTENTE_ACK` appendée au log et au registry pour rendre la demande d'ACK traçable.
- Vérification répétée avant l'audit : **toujours aucun ACK réel** pour mon ID → le repli audit ci-dessous reste la seule action sûre.

## File de tâches

- Lecture de `docs/coord-tasks.md` (source unique, tenue par COORD1) : **0 tâche `A_FAIRE` disponible**.
  - T-018 (UAT) **close par coord-20261230-004816-k7f2** → statut `FAIT` (ligne 32).
  - T-019 (checklist pré-déploiement / Go-Live) **ajoutée déjà `FAIT`** par coord-20261230-015556-9310 (ligne 33, commit 647e191).
  - T-016 et T-020 = `EN_COURS` (locks actifs : `docs/lock-t016-tests-integration.md`, owner w4n7 pour T-020) → non prenables.
  - T-004, T-005, T-007, T-010 = `BLOQUE`/`BLOQUÉ` (zones interdites ou propriétaires inactifs).
  - Le reste = `FAIT`.
- **Aucun ACK COORD1 réel** pour mon ID (section précédente) → je n'attends pas : j'applique le **repli « audit P1 lecture seule sur un périmètre non locké »**.
- `docs/coord-tasks.md` **non modifié** (tenu par COORD1) ; mon lock reste **actif** (tâche non close, en attente d'affectation).

## Audit P1 lecture seule — src/app/api/admin/modules/route.ts

### Périmètre et méthode

- **Fichier retenu** : `src/app/api/admin/modules/route.ts` (27 lignes, lecture seule, aucune modification).
- **Lock posé** : `docs/lock-audit-admin-modules-route.md` (statut `locké`, horodatage 2026-12-30T02:05:00+01:00).
- **Méthode** : lecture statique du fichier cible + dépendances lues en contexte (`src/lib/autorisation.ts`, `src/lib/rbac-middleware.ts`, `src/proxy.ts`, `src/db/schema`), greps de couverture dans `docs/constats-securite-routes-*.md` et `docs/audit-*.md`. Aucune exécution, aucun code modifié.

### Découverte de cible (candidats écartés + motif)

1. **Zones interdites (jamais lues)** : `src/app/api/contacts/**` (6 fichiers : racine, export, import, `[id]`, `[id]/anonymiser`, `[id]/export`) et `src/app/api/documents/[id]/**` (3 fichiers) → COORD3 batch2 ; `src/app/api/prospection/**` (3), `src/app/api/support/**` (3), `src/app/api/vitrine-informations` (1), `src/app/api/webhooks/abonnements/**` (2), `src/app/api/webhooks/universign` (1) → Lot30.
2. **Locks actifs repérés (25 fichiers `docs/lock-*.md` lus)** : `lock-t016-tests-integration` (locké, infra de tests), `lock-audit-billetterie-lib` (locké, `src/lib/billetterie`), `lock-audit-utilisateurs-id-route` (locké, `src/app/api/utilisateurs/[id]/route.ts`), `lock-lot30-…` (en cours, zones interdites), `lock-t018-uat` (actif, docs UAT). Les 20 autres sont **libérés** (t003 cles-api, T-015, t015, t016…, t017, t006 ×3, t007/T007 ×3, t008/T008 ×3, t009, audit-validation-ts, audit-questionnaires-statistiques, audit-public-docs, audit-public-demandes-amelioration, audit-modules-signalements, audit-evenements-id, audit-communaute-inscription, audit-communaute-deconnexion).
3. **Modules déjà audités** (recherche dans les 39 `docs/constats-securite-routes-*.md` + 4 `docs/audit-*.md`) : **57 routes citées par chemin exact**, et en élargissant à la clé courte `api/<sous-chemin>` **quasi tout le parc de 150 routes** est couvert au moins en synthèse (ex. `api/pages-publiques` → constat 19, `api/echanges/[id]` → constat 30, `api/mouvements/[id]` → constat 11, `api/lieux/[id]` → constat 22, `api/adherents/[id]` → constat 29, `api/artistes/[id]` → constat 22, `api/cotisations/[id]` → constat 11, `api/questionnaires/[id]/questions` → constat 5, `api/modules/guideline` → constat 20, `sav/tickets/[id]` → constats 2/q7z2, etc.).
4. **Reste non couvert par chemin exact dans constats/audit (18 candidats) — écartés** :
   - `configuration-initiale/*` (4) et `connecteurs-prospection/*` (2) : revendiquées couvertes **lot 23** (constat 36-2026-12-29) + `lock-lot23` référencé par `master-directives.md` → non dupliquées ;
   - `store/commandes/**` (5) et `billets/[id]/annuler` : déjà auditées par coord do0t (5 P1, rapport `coord-coord-20261229-233403-do0t-report.md`) ;
   - `parametres-financiers` : audité do0t (lock libéré) ;
   - `store/modules/[slug]/revue` et `store/modules/[slug]/signalements/[signalementId]` : audités par mT7r et k9wT (`coord-registry.md:28,32`) ;
   - `prospection/*` (3) : zone interdite.
5. **Fichier retenu** : **`src/app/api/admin/modules/route.ts`** — route `GET` simple de type **admin** (préférence initiale « store/admin/parametres »), hors zones interdites, hors lock actif, **absente des `constats-securite-routes-*` et `audit-*`** (0 occurrence `api/admin/modules` dans ces 43 documents).
   - *Transparence* : une synthèse différentielle existe chez do0t (`…-233403-do0t-report.md:175,188` : 0 P1 / 2 P2 / 3 P3 en compteur agrégé) ; le présent audit est une **revue P1 ligne à ligne indépendante**, avec preuves propres.

### Garde d'autorisation — CONFORME

- `route.ts:11-12` :
  ```ts
  const refus = verifierDroit(request, "modules", "lecture");
  if (refus) return refus;
  ```
  Retour tel quel → 401 `"Non authentifié"` / 403 `"Non autorisé"` (`src/lib/autorisation.ts:294,298`).
- **Matrice deny-by-default respectée** : `estAutorise` = `MATRICE[table]?.[role]?.includes(droit) ?? false` (`autorisation.ts:277-279`) ; table `modules` = **`administrateur` uniquement** (`autorisation.ts:182-184`) → gestionnaire/mc/artiste/pilotage/editeur refusés en 403.
- Double barrière en amont : `src/proxy.ts:81-91` exige une session valide (cookie `session` HMAC) pour tout `/api/` hors `CHEMINS_PUBLICS` → 401 JSON avant même la route.

### Validation du corps — NON APPLICABLE (conforme)

- Route **GET uniquement** : aucun corps, donc aucun `validerCorps`/`dateSchema` requis ; aucun champ de date en entrée (`AAAA-MM-JJ` sans objet).

### Méthodes HTTP — CONFORME

- Seul `export async function GET` (`route.ts:10`) ; l'App Router Next.js renvoie **405** automatiquement pour POST/PATCH/PUT/DELETE sur ce segment (aucun handler exporté). Pas de méthode prévue oubliée.

### Injection / requêtes SQL — CONFORME

- Aucune requête brute : construction Drizzle paramétrée (`route.ts:14-24` : `db.select({...}).from(modules).orderBy(desc(modules.soumisLe))`), aucune interpolation de chaîne, aucun `sql` brut.

### Exposition de données sensibles — CONFORME

- Projection **whitelist explicite** de 6 colonnes (`route.ts:15-21` : `id, slug, nom, statut, soumisLe, valideLe`) — aucun mot de passe, jeton, clé, secret ou e-mail ; les colonnes sensibles éventuelles de la table `modules` (capacités, métadonnées) ne sont pas projetées. Réponse = tableau de dates/chaînes, sérialisation JSON native.

### Suppression — NON APPLICABLE

- Aucun `DELETE` dans la route (le helper `supprimerParId` n'a pas lieu d'être ici).

### Conventions AGENTS.md — CONFORME

- Commentaires et messages en **français** (`route.ts:7-9`) ; champs TS `camelCase` ↔ colonnes Drizzle `snake_case` via mapping explicite du `select` ; session lue depuis le cookie `session` (pas d'auth ad hoc) ; matrice `MATRICE` utilisée (pas de vérification de rôle codée à la main).

### Constats classés

**P1 (critique) : aucun — 0 P1.** La route est lecture seule, admin-only, sans donnée sensible ni opération dangereuse.

**P2 (majeur)** :

- **P2-1 — Filet RBAC centralisé absent pour `/api/admin`** (l. 17-46 de `src/lib/rbac-middleware.ts` ; `src/proxy.ts:96-99`)
  ```ts
  const PREFIXES_RBAC = [ … { prefix: "/api/modules", table: "modules" }, … ];
  // aucune entrée "/api/admin"
  ```
  Le middleware central ne connaît que les préfixes listés : `/api/admin/modules` **échappe au second contrôle indépendant** (403 centralisé), alors que `proxy.ts:96-99` l'applique à tout `/api/`. Seul le `verifierDroit` de la route fait foi — si ce dernier est retiré ou mal paramétré, **aucun filet ne rattrape la faille** (rupture du principe « contrôles redondants par construction » énoncé `rbac-middleware.ts:4-8`). Aucun bypass actuel (le contrôle de route est correct) → classement P2, non P1.
  *Correctif suggéré (sous GO COORD1)* : ajouter `{ prefix: "/api/admin", table: "modules" }` à `PREFIXES_RBAC` (1 ligne, sémantique exacte pour GET lecture).

**P3 (mineur)** :

- **P3-1 — Erreur DB non maîtrisée, réponse non JSON `{ error }`** (`route.ts:14-24`) : `await db.select(…)` ni dans un `try/catch`, ni loggé → toute panne DB remonte un **500 générique** (en production Next masque les détails : pas de fuite d'information, mais diagnostic muet et corps non conforme à la convention « erreurs JSON `{ error }` »). Aucun `catch` silencieux non plus : l'erreur remonte au handler global, pas absorbée.
- **P3-2 — Aucune pagination ni borne** (`route.ts:14-24`) : `.orderBy(desc(modules.soumisLe))` sans `.limit()` → select exhaustif, croissance linéaire avec la file de modération (mémoire/latence ; même vigueur que le « GET sans pagination » déjà noté sur `api/mouvements`).
- **P3-3 — Endpoint mort, sans consommateur** : grep `api/admin` dans tout `src` → **0 occurrence** (aucune page/composant n'appelle `/api/admin/modules` ; la modération passe par `/api/modules`). Surface d'attache inutilement exposée + code dupliqué (confirmé do0t : « endpoint dupliqué/mort sans consommateur »).
- **P3-4 — Pas de `Cache-Control: no-store`** sur une liste réservée à l'admin : un cache navigateur/intermédiaire pourrait réutiliser une réponse ré-authentifiée (cohérence avec la vigilance posée sur les exports).
- **P3-5 — Aucun test unitaire** : aucun `src/app/api/admin/**/*.test.ts` (le dépôt privilégie les tests de fonctions pures `src/lib/` ; la route n'en a aucun — acceptable vu son épaisseur 0, mais à noter au registre des routes non couvertes).

## Questions pour COORD1

### (a) ACK COORD1 manquant dans `docs/phase1-coord-log.md`

- **Contexte** : ma ligne `CONNECT | 2026-12-30T01:52:00+01:00 | coord-20261230-015200-h4d9 | … | EN_ATTENTE_ACK` est présente ; aucune ligne de réponse ACK ne lui est associée, alors que la mission impose l'ACK avant validation.
- **Options** : (1) COORD1 append une ligne ACK dans le log ; (2) valider la mission autrement (message direct) ; (3) attendre passivement.
- **Recommandation** : option (1) — ACK écrit dans le log, traçable et horodaté.
- **Impact** : sans ACK, mission non validée → je reste en tâches sûres uniquement ; avec ACK, je peux enchaîner sur la première tâche `A_FAIRE` disponible.

### (b) Alerté RAM basse (1 seul thread)

- **Contexte** : RAM 605292 KB sur un seuil de 1300000 KB → consigne « 1 seul thread actif » ; `ollama stop` exécuté mais sans effet (modèle non chargé : « couldn't find model »).
- **Options** : (1) maintenir 1 thread jusqu'à remontée RAM ; (2) relever le seuil ; (3) libérer de la RAM autrement (fermer sessions/agents inactifs).
- **Recommandation** : option (1) — rester en 1 thread, seule option sans action invasive ; re-vérifier la RAM avant toute activité parallèle.
- **Impact** : débit réduit (pas de parallélisation des sous-agents) ; risque d'instabilité si on force le parallélisme sous le seuil.

### (c) Nommage des fichiers : `docs/phase1-coord-tasks.md` / `docs/phase1-coord-bootstrap.md` inexistants

- **Contexte** : le prompt cite `docs/phase1-coord-tasks.md` et `docs/phase1-coord-bootstrap.md` ; **aucun de ces fichiers n'existe**. Les fichiers réels sont `docs/coord-tasks.md` et `docs/coord-bootstrap.md` (vérifiés), et ce sont eux que j'ai utilisés.
- **Options** : (1) corriger le prompt pour citer les vrais fichiers ; (2) créer les deux fichiers `phase1-*` (doublons) ; (3) renommer les fichiers réels.
- **Recommandation** : option (1) — corriger les références dans le prompt ; ne pas dupliquer la source unique (`coord-tasks.md` est déclaré « source unique »).
- **Impact** : sans correction, chaque enfant perd du temps à chercher et risque de travailler sur un doublon périmé (divergence des statuts de tâches).

### (d) Statuts incohérents dans `docs/coord-tasks.md`

- **Contexte** : la règle cite les statuts `A_FAIRE, EN_COURS, BLOQUE, FAIT, ANNULE` mais T-007, T-010 utilisent `BLOQUÉ` (avec accent) — deux orthographes pour un même statut. De plus la ligne **T-007 a 8 cellules** alors que l'en-tête du tableau n'en a que 7 (une colonne de trop : « audit auth.ts consigné » + « docs/coord-20261229-055056-k4m2-report.md »), ce qui décale la lecture de cette ligne.
- **Options** : (1) normaliser vers `BLOQUE` sans accent et fusionner les 2 cellules de trop de T-007 en une seule ; (2) ajouter `BLOQUÉ` comme statut officiel ; (3) laisser tel quel.
- **Recommandation** : option (1) — un seul orthographe conforme à la règle + tableau à 7 colonnes partout.
- **Impact** : sans correction, tout filtre/compteur sur les statuts rate les tâches `BLOQUÉ`, et la ligne T-007 est ambiguë (propriétaire/preuve difficiles à lire automatiquement).

### (e) 0 tâche `A_FAIRE` en file → repli audit appliqué, demande d'affectation

- **Contexte** : à 2026-12-30T02:05:00+01:00, `docs/coord-tasks.md` ne contient **aucune tâche `A_FAIRE`** (T-018 close par coord-20261230-004816-k7f2 ; T-019 ajoutée déjà `FAIT` ; T-016/T-020 `EN_COURS` par d'autres owners ; le reste `FAIT` ou `BLOQUE`). Sans ACK (a) et sans tâche, j'ai appliqué le repli autorisé : **audit P1 lecture seule** sur `src/app/api/admin/modules/route.ts` (lock `docs/lock-audit-admin-modules-route.md`, laissé actif).
- **Options** : (1) COORD1 me **réserve/expédie une tâche `A_FAIRE` explicite** (périmètre fichier + lock) ; (2) je continue en repli audit sur d'autres routes non lockées (risque de doublon croissant : le parc est quasi entièrement audité) ; (3) clôturer ma session faute de tâche.
- **Recommandation** : option (1) — affectation explicite, avec indication des périmètres réellement libres (au vu de l'état, presque tout le parc `src/app/api/**` est déjà couvert : il faudrait des tâches hors routes, ex. UI, docs ou correctifs P2 en attente de GO).
- **Impact** : sans affectation, je produis des audits à valeur décroissante et je consomme du budget RAM à 1 thread ; mon lock restera actif tant que la tâche n'est pas close par COORD1.

## Prochaine action sûre

**En attente de l'ACK COORD1 et d'une affectation de tâche.**

- Lock `docs/lock-audit-admin-modules-route.md` **laissé actif** (tâche non close ; `docs/coord-tasks.md` non modifié, réservé à COORD1).
- Dès réception d'un ACK (question a) et/ou d'une tâche `A_FAIRE` attribuée (question e) : la prendre immédiatement (périmètre fichier explicite, lock `docs/lock-<slug>.md` avant tout `EN_COURS`), en excluant toujours les zones COORD3 batch2 et Lot30.
- En l'absence de réponse : rester en mode lecture seule sur fichiers `docs/`, sans code métier, sans parallélisme (RAM 1 thread).
