# Rapport — coord-20261230-004816-k7f2

- ISO début : 2026-12-30T00:55:31Z (locale +01:00)
- Tâche : T-018 (P2 — UAT, validation utilisateur finale) — statut `EN_COURS` **côté lock** `docs/lock-t018-uat.md` conservé (passage à FAIT **non** effectué par mes soins : validation utilisateur finale requise par COORD1). ⚠️ La ligne T-018 de `docs/coord-tasks.md` affiche toutefois `FAIT` depuis un autre acteur — divergence consignée en (e).
- Nature : audit P1 **lecture seule** en vue de la checklist UAT. Aucun fichier applicatif modifié.

---

## T-018 UAT

### (a) Checklist UAT proposée (par module, critères pass/fail)

La checklist complète prête à l'emploi existe déjà : `docs/phase-4-uat-checklist.md` (U-001…U-004 + critères globaux G-1…G-4), définie par `docs/phase-4-uat-plan.md`. Elle est cohérente avec le code constaté ; ci-dessous la **vérification préalable** faite par lecture de code, critère par critère, avec les points de vigilance qui doivent être tranchés avant session UAT.

#### Environnement (prérequis commun)

| # | Critère | Pass/Fail attendu | État constaté (lecture seule) |
|---|---|---|---|
| E-1 | Staging = clone + migrations à blanc (`__drizzle_migrations` = journal, 3 cycles) | Pass si compteur conforme, sinon Fail bloquant | Plan de migration documenté (`docs/phase-4-migration-plan.md`, T-015 EN_COURS, GO COORD1 requis) — **préalable non encore débloqué** |
| E-2 | Comptes des 3 profils créés (administrateur, gestionnaire, mc) | Pass si les 3 comptes se connectent | Bootstrap admin via `npm run db:creer-admin` ; rôle `editeur` non concerné |
| E-3 | Aucun accès production | Pass si URL = staging | — |

#### U-001 — Parcours administrateur (modération, revue, signalements) — rôle `administrateur`

| # | Critère (pass/fail) | Source code vérifiée |
|---|---|---|
| 1 | **Pass** si connexion OK et nav filtrée ; **Fail** si un rôle voit une entrée non autorisée | `src/app/login/page.tsx` (POST `/api/auth/login`, erreur `role="alert"`), `src/components/barre-navigation.tsx` (filtre `estAutorise(role, table, "lecture")` sur chaque section) |
| 2 | **Pass** si soumission via `/store/proposer` avec charte acceptée (case + `versionGuidelineAcceptee`) → statut `soumis` ; **Fail** si publication directe possible ou charte contournable | `src/app/store/proposer/page.tsx` (refuse si `!accepteCharte || !charteVersion`, envoie `versionGuidelineAcceptee`), route `POST /api/store/modules` |
| 3 | **Pass** si revue approbation → `approuve` avec capacités approuvées ⊆ demandées ; **Fail** si capacité non demandée approuvable | `src/app/modules/moderation-modules.tsx` (`revuer()` PATCH `/api/modules/[id]/revue` avec `capacitesApprouvees` issues de la liste fermée `CAPACITES_DISPONIBLES`) — **vérifier en UI que la liste affichée par module est celle des capacités demandées** |
| 4 | **Pass** si rejet → `rejete` + motif enregistré et affiché ; **Fail** si rejet sans motif | `moderation-modules.tsx` (`revuer(..., "rejete")`), route PATCH `/api/modules/[id]/revue` — **à confirmer côté API (motif obligatoire)** |
| 5 | **Pass** si catalogue public n'affiche que `approuve` ; **Fail** si `soumis`/`rejete` visible | `src/app/store/page.tsx` : `.where(eq(modules.statut, "approuve"))` ; `src/app/store/[slug]/page.tsx` : `notFound()` si `statut !== "approuve"` (404 propre) |
| 6 | **Pass** si signalement public (sans session) → `ouvert` + motif ; **Fail** si 401 requis ou motif facultatif | `src/app/store/[slug]/signaler/page.tsx` (formulaire public, champ Motif `required`) → `POST /api/store/modules/[slug]/signalements` |
| 7 | **Pass** si transition `ouvert` → `en_cours` → `resolu`/`rejete` avec `traite_par`/`traite_le` ; **Fail** si statut non traçable | Interface de traitement dans `moderation-modules.tsx` (section signalements) + `GET /api/modules/signalements`, `PATCH /api/modules/signalements/[id]` |
| 8 | **Pass** si signalement sans motif refusé avec message compréhensible ; **Fail** si 5xx ou message technique | Validation zod côté API + `role="alert"` côté client |
| 9 | **Pass** si entrée `audit_log` créée pour soumission/revue/résolution et consultable ; **Fail** si absence d'entrée | Routes API store/modules — **point de vigilance : prévoir un écran/requête de consultation de `audit_log` dans le scénario** (aucun écran dédié identifié) |

#### U-002 — Parcours client (découverte, achat, paiement) — rôle `mc` / conteneur client

| # | Critère (pass/fail) | Source code vérifiée |
|---|---|---|
| 1 | **Pass** si catalogue public lisible avec prix affichés (`x €/mois` / `Gratuit`) ; **Fail** si erreur 5xx | `src/app/store/page.tsx` |
| 2 | **Pass** si activation module gratuit → abonnement actif visible ; **Fail** si invisible | ⚠️ **Anomalie potentielle** : aucune page UI `mes-abonnements` n'existe — seulement `GET /api/store/modules/mes-abonnements` consommé par `src/lib/modules-client.ts` et affiché via `/modules-actifs`. **Critère à reformuler** : « l'abonnement apparaît dans `/modules-actifs` » (conteneur client) ou créer l'écran manquant. |
| 3 | **Pass** si module payant n'est activable que via panier avec message explicite ; **Fail** si activation directe | `src/app/store/[slug]/page.tsx` : bouton « Ajouter au panier » uniquement si `prixMensuelCentimes` > 0 ; sinon « Module gratuit — disponible sans achat » ; route `POST /api/store/modules/[slug]/activer` à vérifier (refus payant hors commande) |
| 4 | **Pass** si panier → commande `en_attente` avec bon montant total ; **Fail** si montant ≠ somme des lignes | `src/app/store/panier/page.tsx` : total calculé localement (localStorage `store-panier`), POST `/api/store/panier/commander` `{ sousDomaine, moduleIds }` — **vérifier le recalcul serveur du total** |
| 5 | **Pass** si paiement → `payee` + horodatage visible ; **Fail** si statut non transitoire ou invisible | `POST /api/store/panier/commander` renvoie une `url` (redirect paiement) ; retour = webhook/route `paiement` — **l'horodatage n'a pas d'écran dédié identifié : critère à exécuter via l'API ou un écran existant à confirmer** |
| 6 | **Pass** si panier vide / données invalides → 400 message clair ; **Fail** si 5xx | `panier/page.tsx` : panier vide affiche « Votre panier est vide. » (formulaire non rendu) ; erreurs API affichées dans `role="alert"` |
| 7 | **Pass** si commande d'un autre compte → 403 ; **Fail** si accès possible | Routes `GET /api/store/commandes/[id]` — vérifier le contrôle de propriété côté API (tests unitaires existants : `route.test.ts`) |
| 8 | **Pass** si module activé s'exécute côté conteneur (sandbox) ; **Fail** si échec silencieux non signalé | `src/app/modules-actifs/page.tsx` + `ModuleActif`, routes `.../executer` |
| 9 | **Pass** si registre absent → dégradation propre (D13) : message `role="alert"` compréhensible, pas de crash ; **Fail** si écran cassé | `modules-actifs/page.tsx` : deux messages distincts `non_configure` / indisponible — **cas testable en retirant `REGISTRE_URL` sur le conteneur de staging** |

#### U-003 — Parcours gestionnaire (commandes, remboursement) — rôle `gestionnaire`

| # | Critère (pass/fail) | Source code vérifiée |
|---|---|---|
| 1 | **Pass** si connexion gestionnaire, accès commandes, **pas** d'accès admin | `barre-navigation.tsx` (filtre MATRICE) — ⚠️ **anomalie : aucune section « Commandes » dans la navigation** |
| 2 | **Pass** si liste des commandes avec statuts visible ; **Fail** si introuvable dans l'UI | ⚠️ **Anomalie bloquante probable** : **aucune page UI `/commandes` (ou équivalent) n'existe**. Seules des routes API sont présentes (`/api/store/commandes`, `.../[id]`, `.../[id]/lignes`, `.../[id]/paiement`, `.../[id]/rembourser` + tests unitaires). Un grep sur tous les `.tsx` de `src/app` et `src/components` ne trouve **aucun consommateur UI** de `/api/store/commandes`. |
| 3 | **Pass** si détail commande `payee` affiche lignes + total cohérent | Même constat : `GET /api/store/commandes/[id]/lignes` existe mais sans écran |
| 4 | **Pass** si remboursement → `remboursee` | `POST /api/store/commandes/[id]/rembourser` (message d'erreur propre : « La commande n'est pas payée… ») — sans écran |
| 5 | **Pass** si remboursement `en_attente`/déjà `remboursee` → 409 message compréhensible | Idem, à valider via API (aucune UI) |
| 6 | **Pass** si `audit_log` pour création/paiement/remboursement | Routes API — consultation à prévoir |

> **Recommandation à COORD1** : le scénario U-003 ne peut pas être exécuté « via l'interface réelle » en l'état (le plan UAT prévoit justement un repli via l'UI). Soit (i) une tâche UI commandes/remboursement est ouverte avant la session UAT, soit (ii) U-003 est exécuté en contournant l'API avec justification N/A partielle — décision COORD1.

#### U-004 — Migration données (staging)

| # | Critère (pass/fail) | Source |
|---|---|---|
| 1 | 3 cycles à blanc conformes, compteur = journal | `docs/phase-4-migration-tests.md`, `scripts/test-migration.ts` (T-015 EN_COURS, GO requis) |
| 2 | Aucune donnée disparue (échantillon clients/événements/billets) | Échantillonnage manuel staging |
| 3 | Intégrité référentielle : aucun orphelin (lignes commande, abonnements, versions modules, signalements) | Requêtes SQL de contrôle à exécuter sur le clone |
| 4 | App démarre sur base migrée sans erreur | `docker compose up` staging |
| 5 | Rejeu U-001…U-003 sur base migrée | Recombinaison des sections ci-dessus |

#### Critères globaux

- **G-1** : zéro « Non » restant sur U-001…U-004 (N/A justifié uniquement).
- **G-2** : aucun blocage 5xx, tout parcours terminable.
- **G-3** : P95 < 200 ms routes critiques (cible T-017, `docs/phase-4-tests-performance-plan.md`).
- **G-4** : docs utilisateur à jour (charte `/store/charte`, messages d'erreur non techniques — vérifié : messages FR lisibles dans les pages lues).

### (b) Sources consultées (preuve, lecture seule)

**Docs UAT / coordination**
- `docs/coord-tasks.md` (ligne T-018, file complète)
- `docs/phase-4-uat-plan.md` (objectifs, périmètre, U-001…U-004, planning, responsables)
- `docs/phase-4-uat-checklist.md` (checklist exécutable existante, G-1…G-4, signatures)
- `docs/phase1-coord-log.md` (recherche ACK — voir ci-dessous)

**Application (14 fichiers lus, aucun écrit)**
- `src/app/login/page.tsx`
- `src/components/barre-navigation.tsx`
- `src/app/store/page.tsx`
- `src/app/store/[slug]/page.tsx`
- `src/app/store/[slug]/signaler/page.tsx`
- `src/app/store/proposer/page.tsx`
- `src/app/store/panier/page.tsx`
- `src/app/store/charte/page.tsx` *(référence liée)*
- `src/app/modules/page.tsx`
- `src/app/modules/moderation-modules.tsx`
- `src/app/modules-actifs/page.tsx`
- Inventaires `glob` : `src/app/**/page.tsx`, `src/app/api/store/**`, `src/app/api/modules/**`
- Recherches `grep` : `mes-abonnements`, `store/commandes`, `rembourser`, `commande` (tous `.tsx`)

**Écritures effectuées (périmètre autorisé uniquement)**
- Création `docs/lock-t018-uat.md`
- `docs/coord-tasks.md` : ligne T-018 uniquement (`A_FAIRE`/`libre` → `EN_COURS`/`coord-20261230-004816-k7f2` + lock)
- `docs/coord-coord-20261230-004816-k7f2-report.md` (ce fichier)

### (c) Questions pour COORD1

1. **ACK** : **absent**. Aucune ligne `ACK COORD1 ... coord-20261230-004816-k7f2` dans `docs/phase1-coord-log.md`. Seule ma ligne `CONNECT` (2026-12-30T00:48:16Z, statut `EN_ATTENTE_ACK`) y figure. Confirmer la prise en compte.
2. **T-018 est P2** : conformément aux règles, j'ai pris la première tâche `A_FAIRE` non lockée, qui était T-018 (P2). **Toute tâche P1 est actuellement verrouillée** : T-004 (`coord3`, BLOQUE), T-005 (`lot30`, BLOQUE), T-007 (`b4e1`, BLOQUÉ), T-010 (`xyz1`, BLOQUÉ), T-015/T-016 (`EN_COURS` par d'autres coord). Aucune P1 libre.
3. **Anomalie bloquante potentielle U-003** : aucune UI pour les commandes/remboursements (routes API + tests uniquement, zéro `.tsx` consommateur). U-003 tel que prévu (« via l'interface réelle ») n'est pas exécutable en l'état — décision requise : ouvrir une tâche UI ou valider un exécution API avec N/A justifié.
4. **Anomalie critère U-002.2** : pas d'écran `mes-abonnements` ; l'abonnement actif n'est visible que via `/modules-actifs` (conteneur client). Reformulation du critère ou écran à créer.
5. **Point de vigilance G-3 / T-017** : T-017 (performance) est `EN_COURS` — G-3 dépend de sa sortie ; T-015 (migration) conditionne U-004 et nécessite un GO COORD1 avant exécution.
6. **`audit_log`** : aucun écran de consultation identifié — préciser le mode de vérification du critère U-001.9 / U-003.6 (requête SQL de staging ou écran à créer).
7. **(e) Divergence lock T-018 — arbitrage COORD1 requis** : la ligne T-018 de `docs/coord-tasks.md` est passée `FAIT` (owner affiché `coord-20261230-004816-k7f2`) alors que **je ne l'ai jamais validée** (passage à FAIT explicitement interdit sans validation utilisateur finale via COORD1, cf. note de `docs/lock-t018-uat.md`) et que mon lock reste `Statut : actif`. La ligne T-019 indique « Commit 647e191 (inclus avec T-018) », ce qui suggère un **autre acteur** ayant clôturé T-018. Arbitrage requis : (i) annuler le `FAIT` et maintenir T-018 `EN_COURS`, ou (ii) valider rétrospectivement le `FAIT` et libérer mon lock. **Je ne touche ni à la ligne T-018 ni à mon lock sans GO COORD1.**
8. **(f) ACK toujours absent** : aucune ligne `ACK COORD1` contenant `coord-20261230-004816-k7f2` dans `docs/phase1-coord-log.md` (vérifié à 2026-12-30T02:09:27+01:00). Les seules lignes mentionnant `ACK COORD1` sont des CONNECT/REPORT d'attente (y compris les miennes). Statut maintenu `EN_ATTENTE_ACK`.

## État de la file — session 2026-12-30T02:09:27+01:00

- RAM libre au démarrage : **8 353 560 KB** (~7,98 Go).
- **0 tâche `A_FAIRE` non lockée** dans `docs/coord-tasks.md` → **aucune tâche prise**, aucun lock créé, aucun fichier applicatif modifié (audit P1 non démarré, aucun périmètre attribué).
- Détail de la file (20 tâches T-001…T-020 lues intégralement) :
  - `FAIT` : T-001, T-002, T-003, T-006, T-008, T-009, T-011, T-012, T-013, T-014, T-015, T-017, **T-018**, T-019 ;
  - `EN_COURS` (autres owners) : T-016 (`coord-20261230-013042-0zyw`, tests intégration — zone interdite tests T-016), T-020 (`coord-20261230-014900-w4n7`, `src/lib/api-publique-scopes.ts`) ;
  - `BLOQUE`/`BLOQUÉ` : T-004 (contacts/documents — zone interdite RGPD/GED), T-005 (webhooks/abonnements + webhooks/universign + prospection/support/vitrine — zone interdite), T-007 (`src/lib/auth.ts` — zone interdite + GO requis), T-010 (`src/app/api/store/panier/commander/route.ts`, owner xyz1 inactif).
- **T-018** : `FAIT` — divergence lock (voir question (e)) ; mon lock `docs/lock-t018-uat.md` reste `actif`, inchangé.
- **T-019** : `FAIT`, owner `coord-20261230-015556-9310` — checklist pré-déploiement + plan Go-Live livrés (commit 647e191).
- **ACK** : toujours absent (question (f)).
- Écritures de cette session (périmètre autorisé uniquement) : append UNE ligne `REPORT` en fin de table de `docs/phase1-coord-log.md` (L40, UTF-8, octets existants préservés) ; mise à jour de ma seule ligne (L20) de `docs/phase1-coord-registry.md` (remplacement octet-précis, 1 occurrence vérifiée) ; ce rapport.

## Journal

- **2026-12-30T01:00:00Z** — Enregistrement fait (CONNECT 2026-12-30T00:48:16Z, statut EN_ATTENTE_ACK) ; T-018 prise EN_COURS avec lock docs/lock-t018-uat.md ; checklist UAT livrée (réf. docs/phase-4-uat-checklist.md) ; 4 anomalies UAT listées : (1) U-003 non exécutable via UI (aucun écran commandes/remboursements), (2) U-002.2 pas d’écran mes-abonnements, (3) audit_log sans écran de consultation, (4) G-3/U-004 dépendants de T-017/T-015 ; ACK COORD1 absent.
- **2026-12-30T02:09:27+01:00** — REPORT `EN_ATTENTE_ACK` : RAM 8 353 560 KB ; **0 tâche A_FAIRE non lockée → aucune tâche prise, aucun lock créé** ; divergence lock T-018 (ligne passée FAIT par un autre acteur alors que `docs/lock-t018-uat.md` reste actif → arbitrage (e)) ; ACK toujours absent (f). Écritures : append ligne REPORT `phase1-coord-log.md` L40 + ma ligne registry L20 + ce rapport.
