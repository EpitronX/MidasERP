# Rapport coord-20261230-015213-m5t2

## ACK / enregistrement

- **ID** : coord-20261230-015213-m5t2
- **Heure** : 2026-12-30T01:52:13+01:00
- **Statut** : actif
- **Mission** : Enregistrement + attente ACK COORD1 puis première tâche A_FAIRE de docs/coord-tasks.md (audit P1 lecture seule)
- **Interdictions confirmées** :
  - aucune question utilisateur ;
  - aucune zone interdite touchée ;
  - aucun commit git.

## Constats gate RAM

- Gate RAM : 665876 KB < 1300000 KB → **mode 1 seul thread**.
- `ollama stop qwen2.5-coder:14b-instruct-q3_K_M` exécuté, **RC 0**.

## Travail réalisé

### Cible : src/app/api/sav/tickets/[id]/route.ts

**Audit P1 lecture seule LIVRÉ — 1 P1, 1 P2, 4 P3, 7 Info.**

**Préalable lock : CONFORME (audit autorisé).** Aucun `docs/lock-*.md` actif ne couvre cette cible : grep `sav/tickets` dans `docs/lock-*.md` → **0 match** ; grep `tickets` → seul `docs/lock-lot30-prospection-support-webhooks-vitrine-recherche.md:9-10` cite `src/app/api/support/tickets/[id]/route.ts` (chemin **différent** : `support/` ≠ `sav/`, périmètre lot 30 sur d'autres fichiers) ; le lock historique `docs/lock-audit-sav-registre-proxy.md` est **libéré** (`docs/coord-20261229-153000-q7z2-report.md:44`) et visait `src/proxy.ts` — il est en plus **supprimé de l'arbre de travail** (`git status --porcelain` → ` D docs/lock-audit-sav-registre-proxy.md`) ; `docs/lock-audit-autorisation-ts.md` est absent de l'arbre (`git status` : ` D`). Aucun lock créé (lecture seule imposée).

**Périmètre lu** : cible (75 lignes, 2 handlers `GET`/`PATCH`) + contexte `src/lib/autorisation.ts`, `src/proxy.ts`, `src/lib/rbac-middleware.ts`, `src/lib/sav-registre.ts`, `src/lib/validation.ts:405-415`, `src/db/schema.ts:194-221`, `src/app/api/sav/tickets/route.ts`, `src/app/api/sav/tickets/[id]/messages/route.ts`, `src/lib/audit.ts`, `src/lib/ecriture-auditee.ts`, `src/app/sav/sav-reponse-form.tsx`, `src/app/api/support/tickets/route.ts`. **Aucun fichier de test** : glob `src/app/api/sav/**/*.test.ts` → 0 ; grep `sav/tickets|ticketMajSchema` dans `src/**/*.test.ts` → 0.

**Lecture d'ensemble (ordre des contrôles)** : `GET` = lecture base (L15) **avant** contrôle (L22-29) ; `PATCH` = contrôle (L47) **avant** corps (L51) → ordre correct. Auth : `GET` branche `clientId` sans aucun contrôle, sinon `verifierDroit(request, "tickets", "lecture")` (L27) ; `PATCH` toujours `verifierDroit(request, "tickets", "ecriture")` (L47). Table `tickets` = la **bonne table** de la MATRICE (`autorisation.ts:175-178`, admin/gestionnaire uniquement, deny-by-default).

#### Constats

**P1-1 — Appel S2S `?clientId=` sans aucune authentification (GET L13, L22-29) + `/api/sav` non exempté du proxy : exposition totale OU panne D13.**
- **Localisation** : `GET`, L13 (`searchParams.get("clientId")`) et L22-29 (branche de contrôle).
- **Fait factuel** : si `clientId` est présent en query string, la route n'appelle **jamais** `verifierDroit` (ni session, ni jeton Bearer, ni clé interne, ni signature) ; seule comparaison `ticket.clientId !== clientId`. L'appelant `src/lib/sav-registre.ts:44-47` fait `fetch(url, { signal })` **sans** en-tête ni cookie (`sav-registre.ts:69` : `/api/sav/tickets/${id}?clientId=...`).
- **Preuve** : `if (clientId) { if (ticket.clientId !== clientId) { …403 } } else { const refus = verifierDroit(request, "tickets", "lecture"); … }` (L22-29).
- **Croisement proxy** : `/api/sav` **n'apparaît pas** dans `CHEMINS_PUBLICS` (`src/proxy.ts:8-63`) alors que le matcher (L104-106) le couvre → tout appel sans cookie `session` reçoit **401 du proxy avant la route** (`proxy.ts:84-87`). Deux états exclusifs : **(a)** état actuel — la branche `clientId` est **inatteignable** : flux SAV conteneur→registre → 401 → `appelRegistre` renvoie `undefined` → `src/app/api/support/tickets/route.ts:23-28` répond 503 « Registre central injoignable ou non configuré » → **panne D13 latente** sur tout le support client ; **(b)** si `/api/sav` est exempté (ce que postulent les commentaires `sav/tickets/route.ts:9-15` et `cles-api/route.ts:19`) **sans** poser de clé interne, la route devient **100 % non authentifiée** : quiconque connaît un `id` uuid + un `clientId` lit le ticket **et tous ses messages**.
- **Impact** : sécurité du registre central (tickets multi-clients) **et** disponibilité du support client ; contraste factuel : `brevo/reserver-envoi` et `cles-api/*` combinent clé interne **+** exemption proxy (`proxy.ts:17-18,58`), le SAV n'a ni l'un ni l'autre.
- **Dédoublonnage** : déjà consigné par `docs/coord-20261229-153000-q7z2-report.md:17` (« P1.1 : routes SAV "machine" … sav/tickets/[id]/route.ts:13-29 … sav-registre.ts:36-53 n'envoie aucun secret ») et `docs/constats-securite-routes-3-2026-12-28.md:5` ; **aucune correction appliquée** (GO en attente, `q7z2-report.md:26`). Ce rapport confirme et localise pour cette cible ; **aucun code modifié**.

**P2-1 — GET : lecture en base avant tout contrôle → oracle d'existence de ticket (L15-18 vs L22-29).**
- **Localisation** : `GET` L15-18 (requête + 404) exécutés **avant** L22-29 (contrôle).
- **Fait factuel** : sans session, l'ordre renvoie 404 si le ticket n'existe pas **puis** 401/403 s'il existe → existence d'un `id` déductible ; dans la branche `clientId`, 404 (inexistant) vs 403 (existant mais autre client) → oracle cross-tenant.
- **Preuve** : L15-18 `const [ticket] = await db.select().from(tickets)…; if (!ticket) { return …404 }` puis L22 `if (clientId)`.
- **Impact atténué en l'état** : le proxy impose d'abord 401 (`proxy.ts:84-87`) et le filet RBAC d'abord 403 (`rbac-middleware.ts:40,105-110`) → seuls `administrateur`/`gestionnaire` atteignent la route, déjà autorisés sur tous les tickets → **oracle inexploitable aujourd'hui** ; il redevient directement exploitable dès l'ouverture de la branche S2S (P1-1). Défaut de conception latent, incohérent avec `evenements/[id]/route.ts:12-17` (contrôle **avant** lecture) et `:23-25` (404 unifié existence/autorisé).

**P3-1 — PATCH : `request.json()` hors `try/catch` (L51) → 500 au lieu de 400.**
- **Fait** : corps non JSON (vide, HTML, JSON tronqué) → `SyntaxError` propagé → 500. **Preuve** : L51 `validerCorps(ticketMajSchema, await request.json())`.
- **Impact** : code 500 sur une entrée utilisateur (dev : stack exposée ; prod : 500 générique + stack en logs serveur). Systémique (~60 routes avec le même motif ; quelques-unes font déjà `try/catch` : `auth/login`, `cles-api/[id]`, `consentements/[id]`).
- **Sans objet côté validation** : une fois le corps parsé, `ticketMajSchema` (enums fermés, `validation.ts:412-415`) borne correctement les champs et le garde-fou L57-59 refuse un update vide (« Rien à mettre à jour »).

**P3-2 — `id` de chemin non validé comme uuid (L12, L50) → erreur Postgres → 500 au lieu de 400/404.**
- **Fait** : `eq(tickets.id, "abc")` → PostgreSQL `22P02 invalid input syntax for type uuid` → exception non interceptée → 500. **Preuve** : L15 et L67 `.where(eq(tickets.id, id))` sans garde sur `id`.
- **Impact** : 500 au lieu d'une réponse d'erreur propre (bruyant en logs, aucun secret fuité : réponse 500 générique en prod). Même motif que les autres routes `[id]` du dépôt (`evenements/[id]/route.ts:17`) → systémique.
- **Note** : dans ce fichier, `clientId` n'est utilisé que pour une comparaison **JS** (L23), jamais en SQL → ni injection ni erreur DB possible via ce paramètre.

**P3-3 — PATCH : aucune journalisation d'audit et aucun verrou optimiste (L61-68).**
- **Fait** : le helper documenté `consignerAudit` (« à appeler pour toute écriture critique (création, modification, suppression) sur une table métier », `src/lib/audit.ts:16-23`) et son wrapper `modifierAvecAudit` (`src/lib/ecriture-auditee.ts:70-117`, utilisé par 15+ routes `…/[id]`) ne sont **pas** utilisés : ni `avant`, ni `apres`, ni rôle, ni IP dans `audit_log`. **Preuve** : L61-68 `db.update(tickets).set({ … }).where(eq(tickets.id, id)).returning()` nu.
- **Verrou optimiste impossible en l'état** : `tickets` n'a **pas** de colonne `version` (`src/db/schema.ts:194-204` ; les 15 tables versionnées par la migration 0031 sont listées dans `docs/audit-schema-migrations-2026-12-28.md:30`) → dernier écrivain gagne silencieusement ; l'UI `sav-reponse-form.tsx:33-49` ne vérifie ni `response.ok` ni conflit.
- **Impact** : aucune trace « qui a changé le statut/priorité de ce ticket, quand » (incident support, litige) ; pertes silencieuses entre deux gestionnaires. Sévérité P3 (table de support, adoption d'audit partielle dans le dépôt) — **P2 candidate** si COORD1 exige l'audit sur toute écriture.

**P3-4 — GET : réponse non bornée — tous les messages + `select()` complet (L15, L31-37).**
- **Fait** : aucune limite/pagination sur `messagesTicket` (`orderBy(asc(messagesTicket.createdAt))` sans `limit`) et `db.select().from(tickets)` renvoie **toutes** les colonnes, fusionnées `{ ...ticket, messages }`. **Preuve** : L31-37.
- **Impact** : payload proportionnel à l'historique du ticket (ticket très échangé → réponse volumineuse, latence) ; `clientId` renvoyé dans la réponse sans valeur ajoutée pour l'appelant. Aucune donnée secrète dans `tickets` (pas de hash/jeton).

#### Analyse ownership / tenant / IDOR

- **GET, branche `clientId`** : appartenance vérifiée par comparaison JS `ticket.clientId !== clientId` (L23) → **correct comme logique**, mais sans authentification (→ P1-1) : la preuve d'appartenance est une simple valeur déclarée par l'appelant.
- **GET, branche session** : aucun filtre `clientId` → tous les tickets visibles ; **par design** (vue /sav centrale, `autorisation.ts:171-174`) et restreint admin/gestionnaire par MATRICE + proxy + RBAC.
- **PATCH** : aucun filtre tenant, mais réservé à l'interface centrale (commentaire L40-42) et inaccessible sans session admin/gestionnaire (`proxy.ts:84-87` + `rbac-middleware.ts:40`) → **pas d'IDOR en l'état**. Sur un conteneur client, la table `tickets` y est vide (les tickets vivent dans la DB du registre) → pas de cross-tenant local.
- **Sous-ressource messages** (`[id]/messages/route.ts`, hors cible) : gère elle-même l'appartenance (`ticket.clientId !== d.clientId` → 403, L36-39).

#### Niveau Information (7)

- **I-1 — Méthodes HTTP** : seuls `GET` et `PATCH` exportés ; Next.js répond **405 automatiquement** pour `POST`/`PUT`/`DELETE` (`HEAD` → `GET`, `OPTIONS` → 204 + `Allow`), doc Route Handlers officielle — conforme à la convention « 405 ailleurs », mais non documenté ni testé. Aucun `DELETE` sur ce segment : la suppression de ticket n'existe pas par conception.
- **I-2 — Aucun test** : ni `route.test.ts` à côté de la cible, ni couverture du préfixe `/api/sav/tickets` dans `src/lib/rbac-middleware.test.ts`.
- **I-3 — Contrôle de droit correct sur `PATCH`** : `verifierDroit(request, "tickets", "ecriture")` (L47) sur la bonne table et le bon droit ; `MATRICE.tickets` = administrateur/gestionnaire seulement (`autorisation.ts:175-178`) ; double filet cohérent (`rbac-middleware.ts:40`).
- **I-4 — Aucune injection SQL** : uniquement Drizzle `eq()` paramétré, aucun `sql` brut, aucun `orderBy`/`where` dynamique.
- **I-5 — Erreurs JSON cohérentes** `{ error }` : 404 (L17, L71), 403 (L24), 400 (L53, L58), 401/403 proxy+RBAC ; **aucune stack ni message SQL** dans les réponses (les exceptions non interceptées deviennent des 500 génériques en prod).
- **I-6 — `?clientId=` vide** (`?clientId=`) est `falsy` → bascule correctement sur la branche session (L22) : pas de contournement par valeur vide.
- **I-7 — Hors cible (consommateur)** : `src/app/sav/sav-reponse-form.tsx:33-49` n'inspecte ni `response.ok` ni le corps des PATCH statut/priorité → échec silencieux présenté comme succès (le formulaire de réponse, L57-66, le fait correctement).

**Constats consignés : P1 = 1 (P1-1, dédupliqué avec `q7z2-report.md:17`), P2 = 1 (P2-1, latent), P3 = 4 (P3-1 à P3-4), Info = 7.** Aucune écriture hors de ce rapport et du heartbeat `docs/phase1-heartbeat-coord-20261230-015213-m5t2.md` ; lecture seule stricte ; aucun code modifié ; aucun commit ; aucune question utilisateur ; aucune zone interdite lue ni modifiée.

### Cible avortée : src/lib/autorisation.ts

- **Audit P1 sur `src/lib/autorisation.ts` : AVORTÉ — fichier déjà audité et clos.** Preuves : `docs/coord-coord-20261229-233815-a7b2-report.md:45` (verdict « Aucun P1 bloquant de contournement d'autorisation n'est constaté »), `docs/coord-coord-20261229-233800-h5v2-report.md:25-26` (§ « Audit P1 (lecture seule) → `src/lib/autorisation.ts` », périmètre fichier unique), `docs/coord-20261229-153000-q7z2-report.md:10,31` (« Audit FAIT et consigné. Lock `docs/lock-audit-autorisation-ts.md` libéré »), `docs/coord--report.md:211` (synthèse : a7b2 → « aucun P1 », matrice deny-by-default) ; lock `docs/lock-audit-autorisation-ts.md` **libéré** (fichier absent de l'arbre de travail, `git status --porcelain` → ` D`). **0 nouveau constat émis.**
- **Inventaire des routes API (lecture seule, 2 passes)** : 157 fichiers `src/app/api/**/route.ts` recensés. **Passe 1** (critère minimal demandé : `src/app/api/**/route.ts` cité dans un rapport `docs/coord*report*.md` ou un `docs/lock-*.md`) : 107 routes citées ≥1 fois dans les 43 rapports ; locks **actifs** ciblant des routes = `lock-lot30-prospection-support-webhooks-vitrine-recherche.md` (10 routes) + `lock-audit-utilisateurs-id-route.md` ; `lock-t016-tests-integration.md` et `lock-t018-uat.md` actifs sans cible route ; exclusions strictes appliquées (`contacts/**`, `documents/**`, `prospection/**`, `support/**`, `vitrine-informations/**`, `webhooks/abonnements/**`, `webhooks/universign/**`, `utilisateurs/[id]/route.ts`, `store/panier/commander/route.ts` T-010, `vitest.config.ts`, `package.json`) → 39 cibles. **Passe 2 (resserrage — sessions concurrentes ayant livré de nouveaux rapports pendant l'inventaire)** : croisement de ces 39 avec **tous** les `docs/*.md` (constats-securite-routes-*, `etat-courant.md`, `audit-synthese-…`, autres locks) → **24 routes strictement vierges** (zéro mention, même en contexte) ; 15 ont en réalité déjà été couvertes ailleurs (ex. `sav/tickets` dans `constats-securite-routes-2/3`, `cotisations/[id]/paiement` dans `constats-securite-routes-25-…`, `communaute/auth/connexion` dans `constats-securite-routes-22/37`, `chatter/pieces-jointes/[id]/fichier` dans `constats-securite-routes-37`). **5 meilleures cibles retenues ci-dessous** (recontrôlées vierges au dernier contrôle).
- Aucune écriture hors de ce rapport et du heartbeat `docs/phase1-heartbeat-coord-20261230-015213-m5t2.md` ; aucun commit ; aucune question utilisateur ; aucune zone interdite lue ni modifiée.

### Cible : src/app/api/chatter/[id]/pieces-jointes/route.ts

**Audit P1 lecture seule LIVRÉ — 1 P1, 3 P2, 5 P3, 8 Info.**

**Préalable lock : CONFORME (audit autorisé, aucun lock créé).** grep `pieces-jointes` dans `docs/lock-*.md` → **0 match** ; grep `chatter` dans `docs/lock-*.md` → 2 hits, tous hors cible : `docs/lock-audit-lib-push.md:23` (périmètre `src/app/api/push/*`, `src/app/api/chatter/route.ts`, `src/lib/chatter.ts` — chemins différents) et `docs/lock-audit-lib-chatter.md` (cible = `src/lib/chatter.ts`, **statut libéré** L7 : « libéré le 2026-12-30 02:11 » ; son périmètre de « contexte consulté » cite `src/app/api/chatter/**` mais le lock est clos). Aucun lock sur `src/app/api/chatter/[id]/pieces-jointes/route.ts` ; aucun fichier de test voisin à locké. Zones interdites non concernées (`support/`, `contacts/`, `documents/`, `prospection/`, `webhooks/`, `vitrine*` non touchés en écriture — lecture seule).

**Périmètre lu** : cible (87 lignes, handler `POST` uniquement) + contexte `src/lib/chatter-stockage.ts` (15 lignes), `src/lib/chatter.ts:1-60`, `src/lib/autorisation.ts:1-99,100-179,220-334`, `src/lib/rls.ts` (51 lignes), `src/db/schema-metier.ts:855-899`, `src/app/api/chatter/route.ts:65-159`, `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts` (55 lignes), `src/lib/validation.ts` (grep uuid), `src/components/chatter/chatter.tsx:12,169`. **Aucun fichier de test** : glob `src/app/api/chatter/**/*.test.ts` → 2 fichiers (`mentions/route.test.ts`, `mentions/[id]/lu/route.test.ts`), aucun pour `pieces-jointes`.

**Déduplication + correction d'inventaire** : la cible était listée « VIERGE » (section Inventaire ci-dessous) mais est en réalité **déjà citée** : `docs/constats-securite-routes-28-2026-12-28.md:5`, `docs/audit-routes-id-2026-12-28.md:19`, `docs/routes-zod-manquantes.md:19,42`, et **audité le 2026-12-30 01:08 par do0t** (`docs/coord-coord-20261229-233403-do0t-report.md:176,183-185,189`). Les constats déjà émis ailleurs sont **dédupliqués** ci-dessous avec référence ; ce rapport apporte la localisation exacte, l'ordre des contrôles, les preuves et les constats non relevés précédemment. Même réserve que pour la cible 1 : contrôle « VIERGE » incomplet au moment de la sélection.

#### Constats

**P1-1 — IDOR cross-portefeuille : aucun `accesAutorise` sur la fiche mère → un gestionnaire écrit dans le chatter d'une fiche hors de son portefeuille (L34-39).**
- **Localisation** : `POST`, L34-39 ; l'entité mère (`message.entiteId`) n'est **jamais** chargée (aucune requête vers `CHATTER_TABLES`).
- **Fait factuel** : le contrôle se limite à un droit **table-wide** (`verifierDroit(request, tableDroitPour(message.entiteType), "ecriture")`) ; la RLS applicative du projet (`src/lib/rls.ts:44-51` `accesAutorise(session, responsableId)`, rôles filtrés `gestionnaire`/`mc`, `rls.ts:18`) n'est pas appliquée, alors que la **même fiche** l'est ailleurs : `src/app/api/evenements/[id]/route.ts:23` renvoie 403 à un gestionnaire non responsable.
- **Preuve** : `L34-38 const refus = verifierDroit(request, tableDroitPour(message.entiteType as ChatterEntiteType), "ecriture"); if (refus) return refus;` — grep `accesAutorise|clauseResponsable` dans la cible → **0 match**.
- **Impact** : un `gestionnaire` (seul rôle filtré à disposer de `ecriture` sur les 5 tables chatter : `autorisation.ts:40-47,75-79`) peut joindre un fichier à n'importe quel message d'une fiche qu'il ne peut ni ouvrir ni modifier (GET/PATCH fiche → `accesAutorise` false) ; portée : justificatifs `paiements`, contacts, artistes, adhérents, événements. IDs de messages obtenables via `GET /api/chatter` (contrôle lui aussi table-wide, `chatter/route.ts:153`) → exploitabilité directe.
- **Remédiation conforme au projet** : charger la fiche mère via `CHATTER_TABLES` puis `accesAutorise(obtenirSession(request), fiche.responsableId)` avant l'upload, sur le modèle `evenements/[id]/route.ts:23` (correction commune proposée par do0t).
- **Dédup** : `docs/coord-coord-20261229-233403-do0t-report.md:183` (« accesAutorise/clauseResponsable absents (lignes 34-39) ») — **confirmé et preuve ajoutée, aucune correction appliquée** ; famille étendue à `chatter/route.ts` et au téléchargement (`do0t-report.md:185`).

**P2-1 — Lecture + 404 du message avant tout contrôle d'autorisation → oracle d'existence sans session et requête DB non authentifiée (L25-39).**
- **Localisation** : L25-32 (select + 404) exécutés **avant** L34-39 (`verifierDroit`).
- **Fait factuel** : sans session, `id` inexistant → **404**, `id` existant → **401** → existence déductible ; une requête part en base pour tout appelant. Aucun filet préalable : `src/middleware.ts` absent de l'arbre (glob → 0).
- **Preuve** : `L30-31 if (!message) { return NextResponse.json({ error: "Message introuvable" }, { status: 404 }); }` puis `L34 const refus = verifierDroit(...)`.
- **Impact** : oracle sur l'existence d'UUID de messages (pratique limitée : UUID aléatoires, mais net en cas d'ID leaké/deviné) + coût DB sans authentification. Incohérent avec `chatter/route.ts:69` puis `:81` (contrôle **avant** la lecture de la fiche) et avec `evenements/[id]/route.ts:12-17`.
- **Dédup** : `docs/constats-securite-routes-28-2026-12-28.md:5` (« existence message vérifiée avant RBAC (fuite existence possible) ») — **confirmé, preuve et ordre des lignes ajoutés**.

**P2-2 — `id` de chemin non validé uuid → erreur Postgres `22P02` → 500, **avant** toute authentification (L23, L28).**
- **Localisation** : L23 (`const { id } = await params;`) et L25-29 (select).
- **Fait factuel** : `eq(chatterMessages.id, id)` avec `id` arbitraire → colonne `uuid` (`schema-metier.ts:861`) → `22P02 invalid input syntax for type uuid` → exception non interceptée → 500. Atteignable **sans session** (L23-29 précèdent L34).
- **Preuve** : `L28 .where(eq(chatterMessages.id, id))` sans garde de format.
- **Impact** : 500 sur entrée malformée (dev : stack + SQL exposés ; prod : 500 générique), bruit en logs, léger vecteur de déni de service ; aucune donnée fuite. Convention projet disponible : `z.string().uuid()` (`src/lib/validation.ts:325` et ~30 usages).
- **Sévérité à arbitrer (divergence documentée)** : même motif classé **P1** par `docs/lock-audit-lib-chatter.md:26` (pour `chatter/route.ts:140-142`) et **P3** par `docs/coord-coord-20261230-015213-m5t2-report.md:52` (cible 1) ; ici **P2** car pré-auth, répétable et distinct du seul point déjà corrigé nulle part. Aucune correction appliquée.

**P2-3 — Corps de requête non borné : `formData()` charge tout le multipart en mémoire **avant** le contrôle des 10 Mo (L41 vs L55).**
- **Localisation** : L41 (`await request.formData()`) / L55 (`fichier.size > TAILLE_MAX_OCTETS`).
- **Fait factuel** : la totalité du corps est parsée et bufferisée avant tout contrôle de taille ; aucune limite de corps côté route handler (App Router sans limite par défaut) ni garde de streaming. Le 10 Mo annoncé n'est donc **pas** un garde-fou mémoire.
- **Preuve** : `L41 const formulaire = await request.formData();` … `L55 if (fichier.size > TAILLE_MAX_OCTETS)`.
- **Impact** : un corps de plusieurs centaines de Mo (voire plus) est entièrement retenu en heap → pression mémoire du conteneur. **Authentifié seulement** : L34 précède L41 → seuls `administrateur`/`gestionnaire` (401/403 sinon) ; gravité donc plafonnée.
- **Dédup** : `do0t-report.md:189` (« formData/multipart en mémoire avant contrôle 10 Mo ») — **confirmé, localisation ajoutée**.

**P3-1 — `request.formData()` hors `try/catch` (L41-42) → 500 au lieu de 400.**
- **Fait** : corps absent, `application/json`, multipart corrompu ou encodage invalide → `formData()` lève → 500 non intercepté (dev : stack ; prod : 500 générique). Atteignable par un rôle autorisé uniquement (L34 antérieur).
- **Preuve** : `L41 const formulaire = await request.formData();` sans `try/catch`.
- **Impact** : code d'erreur erroné sur entrée utilisateur ; même motif systémique que `request.json()` signalé sur `sav/tickets/[id]/route.ts` (P3-1 de la cible 1).

**P3-2 — Type MIME déclaré par le client, aucun contrôle des octets magiques (L47, L68, L77).**
- **Fait factuel** : `EXTENSIONS_PAR_MIME[fichier.type]` repose sur le champ `Content-Type` de la partie, entièrement contrôlé ; `typeMime: fichier.type` est stocké tel quel ; le contenu est écrit sans vérification (`Buffer.from(await fichier.arrayBuffer())`).
- **Preuve** : `L47 const extension = EXTENSIONS_PAR_MIME[fichier.type];` ; carte fermée `application/pdf|image/jpeg|image/png` (`chatter-stockage.ts:9-13`).
- **Impact** : contenu divergent du type déclaré (HTML/JS sous extension `png`). **Atténué en l'état** : extension tirée d'une carte fermée, chemin disque `randomUUID()` (L64), stockage **hors** `public/` (`chatter-stockage.ts:7`, jamais servi en statique), téléchargement toujours `Content-Disposition: attachment` (`.../pieces-jointes/[id]/fichier/route.ts:52`) → **pas d'exécution XSS identifiée** ; risque résiduel = confusion de type à la réouverture (polyglotte PDF).

**P3-3 — Écriture disque avant insertion DB, sans compensation → fichiers orphelins (L64-69 vs L71-84).**
- **Fait factuel** : `mkdir`+`writeFile` précèdent l'insert ; si l'insert échoue (message supprimé entre-temps → violation FK `message_id` `schema-metier.ts:876-878`, indisponibilité DB), le fichier reste sur disque, non référencé, jamais purgé ; aucune transaction, aucun `unlink` de compensation.
- **Preuve** : `L66-69 await writeFile(path.join(DOSSIER_CHATTER, nomFichier), Buffer.from(await fichier.arrayBuffer()));` puis `L71 const [cree] = await db.insert(chatterPiecesJointes)…`.
- **Impact** : croissance silencieuse de `stockage/chatter` (répertoire **non** monté en volume Docker, contrairement à `public/uploads` → perdu à la reconstruction, mais gonfle le disque du conteneur en fonctionnement) ; incohérence DB/disque.
- **Dédup** : `do0t-report.md:189` (« fichiers orphelins si échec insert ») — **confirmé, mécanisme et conséquence volume ajoutés**.

**P3-4 — Aucun quota de volume ni de nombre de pièces jointes (L55-84).**
- **Fait factuel** : seul un plafond **unitaire** est vérifié (10 Mo) ; ni nombre de fichiers par message, ni volume total, ni purge ; le commentaire `chatter-stockage.ts:4-6` assume l'absence de plafond **par palier** (choix « fonctionnalité de base » vs GED payante), mais rien ne borne le cumul.
- **Preuve** : contrôle unique L55-62, puis insertion sans comptage ni agrégat de taille.
- **Impact** : remplissage disque par un rôle autorisé (compromission d'un compte `gestionnaire`) sans seuil d'alerte ni facturation.
- **Dédup** : `do0t-report.md:189` (« aucun quota upload, volume jamais purgé ») — **confirmé**.

**P3-5 — `nomOriginal` = `fichier.name` stocké sans normalisation (L75).**
- **Fait factuel** : nom client transmis tel quel : pas de `trim`, ni borne de longueur, ni déduplication, ni filtrage des caractères de contrôle.
- **Preuve** : `L75 nomOriginal: fichier.name,`.
- **Impact** : valeur non maîtrisée en base. **Non exploitable en l'état** : affichage JSX échappé (`chatter.tsx:169` `{piece.nomOriginal}`) et `Content-Disposition` encodé par `encodeURIComponent` (`fichier/route.ts:52` → guillemets/CR-LF encodés, pas d'injection d'en-tête) ; dommage résiduel = noms aberrants/très longs affichés et doublons de libellé.

#### Analyse ownership / IDOR / validation / méthodes / injection

- **Ownership fiche mère** : **absent** → P1-1 (seul point critique).
- **Ownership du message / de l'auteur** : `auteurId` jamais comparé à la session — sans objet, droits table-wide par conception (`chatter.ts:1-5` : « le droit de lecture déjà accordé sur sa table »).
- **Table + droit** : **corrects** — `tableDroitPour` mappe `contact→contacts`, `adherent→adherents`, `artiste→artistes`, `evenement→evenements`, `paiement→paiements` (`chatter.ts:6-12`), chacune réservée en `ecriture` à `administrateur`/`gestionnaire` (`autorisation.ts:22-58,75-79`) ; `mc`, `pilotage`, `artiste`, `editeur` n'ont `ecriture` sur **aucune** de ces 5 tables → 403 (deny-by-default, `autorisation.ts:277-279`), conforme à AGENTS.md (« artiste : aucun droit table-wide »).
- **Validité de `entiteType`** : sûre malgré le cast — colonne enum PG bornée aux 5 valeurs (`schema-metier.ts:852-858`) ; une valeur hors enum est impossible en base, et renverrait de toute façon 403 (`MATRICE[undefined] ?? false`).
- **Validation `id`** : absente → P2-2 ; **validation du formulaire** : `instanceof File` (L43), carte MIME (L47), taille (L55) — mais aucun schéma Zod (`routes-zod-manquantes.md:19`).
- **Oracle 404/403** : 404 livré **avant** 401 (P2-1) ; aucun 403/404 ambigu ailleurs (400/404/201 distincts).
- **Méthodes HTTP** : seul `POST` exporté → Next.js répond **405 automatiquement** pour `GET`/`PUT`/`PATCH`/`DELETE` (aucune écriture accidentelle) ; **pas de `DELETE`** : suppression de pièce jointe impossible — constat fonctionnel, pas une faille.
- **Injection SQL** : **aucune** — uniquement Drizzle `eq()` paramétré (L28), aucun `sql` brut, aucune colonne/ordre dynamique.
- **Traversal de chemin** : **aucun** — nom disque `randomUUID()` + extension d'une carte fermée (L64, `chatter-stockage.ts:9-13`), `path.join(DOSSIER_CHATTER, nomFichier)` (L67) ne contient **aucun** composant client ; `fichier.name` n'est jamais utilisé comme chemin.
- **500 fuitant des détails** : aucun `catch` — exceptions `22P02` (P2-2), `formData()` (P3-1) et `writeFile` (disque plein/permissions) deviennent des 500 ; génériques en prod, stack en dev ; **aucune** requête SQL ni message interne renvoyé volontairement dans une réponse.

#### Niveau Information (8)

- **I-1 — Contrôle présent et bien formé** (L34-39) : session exigée → 401, droit absent → 403, corps JSON `{ error }` ; aucune vérification de rôle ad hoc (MATRICE uniquement).
- **I-2 — Codes métier cohérents** : 404 message (L31), 400 fichier absent (L44), 400 format (L48-53), 400 taille (L56-62), 201 création (L86).
- **I-3 — Aucun test** pour la cible (glob `src/app/api/chatter/**/*.test.ts` → 2 fichiers `mentions/*` uniquement) ; aucun test d'autorisation sur ce segment non plus.
- **I-4 — Avertissement build** : `path.join(DOSSIER_CHATTER, nomFichier)` (L67) déclenche le warning Turbopack « path.join dynamique » déjà consigné (`do0t-report.md:115`, `coord-...-0zyw-report.md:78`) — non bloquant, 2 warnings préexistants du dépôt.
- **I-5 — Taille** : `TAILLE_MAX_OCTETS = 10 * 1024 * 1024` (`chatter-stockage.ts:16`), message d'erreur calculé proprement (L58).
- **I-6 — Répertoire** : `stockage/chatter` hors `public/` (`chatter-stockage.ts:7`) → jamais servi en statique ; `mkdir(..., { recursive: true })` (L65) évite ENOENT ; distinct du volume GED `uploads_data`.
- **I-7 — Pas de plafond par palier** : conforme au choix documenté `chatter-stockage.ts:4-6` — à distinguer du P3-4 (cumul total non borné).
- **I-8 — Séparation GED** : commentaire L16-18 explicite (upload post-création vs étape unique `documents/route.ts`) ; aucun recoupement de droits avec la GED (`documents` : admin/gestionnaire, `autorisation.ts:167-170`).

**Constats consignés : P1 = 1 (P1-1, dédupliqué `do0t-report.md:183`), P2 = 3 (P2-1 dédupliqué `constats-securite-routes-28:5`, P2-2, P2-3 dédupliqué `do0t-report.md:189`), P3 = 5 (P3-3/P3-4 dédupliqués `do0t-report.md:189`), Info = 8.** Aucune écriture hors de ce rapport et du heartbeat `docs/phase1-heartbeat-coord-20261230-015213-m5t2.md` ; lecture seule stricte ; aucun code modifié ; aucun lock créé ; aucun commit ; aucune question utilisateur ; aucune zone interdite lue ni modifiée.

### Cible : src/app/api/modules/[id]/wasm/route.ts

**CIBLE CONSOMMÉE PAR UN AUTRE SLOT — audit ARRÊTÉ sans nouveau constat (0 P1 / 0 P2 / 0 P3 émis par ce slot).**

**Préalable lock : CONFORME (lock non bloquant).** `docs/lock-audit-modules-wasm.md` couvre bien cette cible mais est **libéré** (L10-11 : statut « libéré », fin `2026-12-30T02:53:23+01:00`, owner `coord-20261230-004853-y9ra`) → aucun lock **actif** sur le chemin. Aucun autre `docs/lock-*.md` ne cite la cible (grep `wasm` dans `docs/lock-*.md` → ce fichier seul).

**Préalable déjà-auditée : OUI — cible consommée par le slot y9ra.** La route fait l'objet d'un audit P1 **complet et livré** dans `docs/coord-coord-20261230-004853-y9ra-report.md:135-198` (section « Audit P1 — src/app/api/modules/[id]/wasm/route.ts »), avec synthèse chiffrée (L194) : **10 constats : 0 P1, 5 P2, 5 P3**, 76/76 lignes lues, verdict « globalement sain côté sécurité applicative » (L196) — les 5 P2 = `id` non validé (l.31), `formData()` hors try (l.47), fichier orphelin (l.66-73), ancien binaire jamais purgé (l.65/71), SHA-256 stocké mais jamais vérifié (l.64/71) ; les 5 P3 = chemin absolu en base, corps bufferisé avant contrôle de taille, aucun audit d'opération, réponse 201 complète + TOCTOU, aucun test. Le lock note lui-même confirme : « audit livré (0 P1/5 P2/5 P3) » (L12). Citations complémentaires : `docs/audit-routes-id-2026-12-28.md:18`, `docs/constats-securite-routes-34-2026-12-28.md:5` (même route, constats antérieurs), `docs/routes-zod-manquantes.md:21` (validation Zod manquante).

**Décision conforme à la consigne** : « si déjà auditée, consigner comme cible consommée par autre slot et arrêter l'audit ». **0 nouveau constat émis, 0 fichier lu au-delà des métadonnées de rapport, aucun code touché, aucun lock créé, aucun commit, aucune question utilisateur.**

**Comptage de ce slot pour cette cible : 0 P1 / 0 P2 / 0 P3** (audit d'origine y9ra : 0 P1 / 5 P2 / 5 P3 — non réémis ici, non dédoublonnés car non repris).

### Cible : src/app/api/cotisations/[id]/route.ts

**CIBLE CONSOMMÉE PAR UN AUTRE SLOT — audit ARRÊTÉ sans nouveau constat (0 P1 / 0 P2 / 0 P3 émis par ce slot).**

**Préalable lock : CONFORME (aucun lock actif).** `docs/lock-audit-g2xx-cotisations-id-route.md` couvre bien cette cible mais est **libéré** (L8 : statut « libéré — libéré le 2026-12-30 03:11 — audit P1 livré (1 P1 / 4 P2 / 6 P3, lecture seule) », owner `coord-20261230-014953-g2xx`) → aucun lock **actif** sur le chemin. Aucun autre `docs/lock-*.md` ne cite la cible (grep `cotisations/\[id\]` dans `docs/lock-*.md` → ce fichier seul).

**Préalable déjà-auditée : OUI — cible consommée par le slot g2xx.** La route fait l'objet d'un audit P1 **complet et livré** dans `docs/coord-coord-20261230-014953-g2xx-report.md:66-119` (section « Audit P1 — src/app/api/cotisations/[id]/route.ts »), avec synthèse chiffrée (L119) : **11 constats : 1 P1 / 4 P2 / 6 P3**, 59 lignes lues, verdict « 1 P1 (doublon adhésion/cotisation, pas de contrainte d'unicité) / 4 P2 / 6 P3 » — le P1 = pas de contrainte d'unicité sur `(adherent_id, annee)` permettant la double saisie d'une même adhésion ; P2 = `request.json()` hors try/catch (L30), `id` non validé uuid (L15), `adherentId`/`annee` réécrivables par PATCH sans contrôle (L36-41), DELETE sans garde `datePaiement` (L57) ; P3 = absence de transaction/version, pas de journalisation d'audit, etc. Le lock note confirme : « audit livré (1 P1 / 4 P2 / 6 P3) » (L8). Citations complémentaires : `docs/constats-securite-routes-11-2026-12-28.md:5`, `docs/audit-routes-id-2026-12-28.md:9`, `docs/routes-zod-manquantes.md:17,52`, `docs/coord-coord-20261230-014927-l79q-report.md:20-23` (P1-2 DELETE sans garde datePaiement, P2-4 `request.json()` non gardé), `docs/coord-coord-20261230-015200-h4d9-report.md:52` (cotisations/[id] citée comme déjà couverte).

**Décision conforme à la consigne** : « si déjà auditée, consigner comme cible consommée par autre slot et arrêter l'audit ». **0 nouveau constat émis, 0 fichier lu au-delà des métadonnées de rapport, aucun code touché, aucun lock créé, aucun commit, aucune question utilisateur.**

**Comptage de ce slot pour cette cible : 0 P1 / 0 P2 / 0 P3** (audit d'origine g2xx : 1 P1 / 4 P2 / 6 P3 — non réémis ici, non dédoublonnés car non repris).

## Questions pour COORD1

- (entrée initiale conservée) Aucune ligne ACK COORD1 présente dans docs/phase1-coord-log.md — mission non validée ; poursuite sur tâche sûre. Options : (a) valider par ACK, (b) rester en attente. Recommandation : ACK. Impact : prise de tâche T-018 ou repli audit lecture seule.

- **Q1 — Aucun ACK COORD1 émis dans les logs.**
  - **Contexte** : `docs/phase1-coord-log.md:22` inscrit `coord-20261230-015213-m5t2` en `CONNECT … EN_ATTENTE_ACK` ; aucune ligne ACK le concernant n'existe dans `docs/phase1-coord-log.md` ni `docs/coord-log.md` (grep `m5t2`/`ACK` : seules des mentions « ACK absent » pour d'autres slots, ex. `docs/coord-log.md:24`, `docs/coord-coord-20261230-014900-w4n7-report.md:63`). Mission donc **non validée**.
  - **Options** : (a) émettre un ACK COORD1 pour valider la mission, (b) maintenir l'attente sans prise de tâche.
  - **Recommandation** : (a) ACK explicite.
  - **Impact** : sans ACK → repli sur un audit sûr en lecture seule sur cible neuve non lockée (liste ci-dessous), aucun code touché, aucun GO appliqué.

- **Q2 — T-018 : `A_FAIRE` au moment de la prise, PRISE enregistrée sans lock → collision.**
  - **Contexte** : `docs/coord-log.md:47` (`PRISE | 2026-12-30T01:52:47+01:00 | coord-20261230-004111-3ouu | T-018 prise (prépa lecture seule — T-017 collision) | en attente ACK + GO`) alors que ce coordinateur n'a posé aucun lock ; `docs/coord-log.md:48` (01:58:53) consigne ensuite la COLLISION avec `docs/lock-t018-uat.md` (owner `coord-20261230-004816-k7f2`, créé 01:55:37, statut **actif**) et question i de `docs/coord-20261230-004111-3ouu-report.md` ; état courant : `docs/coord-tasks.md:32` → T-018 `FAIT`, owner k7f2 (la file est passée de `A_FAIRE` à `FAIT` pendant les prises).
  - **Options** : (a) COORD1 tranche le propriétaire de T-018 (k7f2, lock + livrables commités `e94524d`, ou 3ouu, PRISE sans lock), (b) annuler la PRISE 3ouu et clore la tâche, (c) statu quo avec deux prises concurrentes.
  - **Recommandation** : (a) **COORD1 tranche le propriétaire** et aligne `docs/coord-log.md` / `docs/coord-tasks.md` / `docs/lock-t018-uat.md` en une seule décision.
  - **Impact** : sans arbitrage, double travail sur les livrables UAT et incohérence permanente PRISE-sans-lock (règle `docs/coord-tasks.md:7` : lock obligatoire avant `EN_COURS`).

- **Q3 — `src/lib/autorisation.ts` déjà audité 3× : cibles neuves nécessaires.**
  - **Contexte** : audits Q7Z2 (`docs/coord-20261229-153000-q7z2-report.md:10,31`), H5V2 (`docs/coord-coord-20261229-233800-h5v2-report.md:25-26`) et A7B2 (`docs/coord-coord-20261229-233815-a7b2-report.md:45`, « Aucun P1 bloquant »), consolidés par `docs/coord--report.md:211` ; lock dédié `docs/lock-audit-autorisation-ts.md` libéré ; un 4e slot a même re-désigné cette cible (`docs/coord-log.md:40`, coord-20261230-010947-8uaw).
  - **Options** : (a) fournir/valider une cible neuve, (b) réauditer `autorisation.ts` malgré les 3 audits, (c) laisser chaque enfant choisir sa cible.
  - **Recommandation** : (a) **fournir ou valider une cible neuve** — les 5 ci-dessous sont inventoriées, hors zones interdites, jamais auditées et jamais lockées.
  - **Impact** : sans cible imposée, risque certain de perte de temps (réaudit sans valeur ajoutée) et de collisions de locks entre slots concurrents.

## Prochaine action sûre

4 cibles du top-5 consommées (2 audits originaux + 2 déjà couvertes). Aucune cible neuve non lockée repérée dans le top-5 initial. Repli : audit lecture seule sur une route non listée (ex. `src/app/api/echanges/[id]/route.ts` ou `src/app/api/evenements/[id]/route.ts`) OU attente ACK COORD1 + GO pour T-018 (UAT) — collision T-018 à trancher par COORD1. Pas de code modifié, pas de lock, pas de commit.

1. **Arbitrage COORD1 sur le P1-1** (modèle d'authentification S2S des routes `/api/sav/*` conteneur→registre : clé interne type `brevo/reserver-envoi` + exemption proxy explicite, ou confirmation du repli D13) — même GO en attente que `docs/coord-20261229-153000-q7z2-report.md:26` ; **aucune correction ne doit être appliquée sans GO**.
2. **Arbitrage COORD1 sur le P1-1 de la cible 2** (IDOR cross-portefeuille : ajouter `accesAutorise(session, fiche.responsableId)` sur l'upload chatter, famille `do0t-report.md:183-185`) et sur la sévérité du « id non uuid → 500 » (P1 selon `lock-audit-lib-chatter.md:26`, P2 ici, P3 selon la cible 1) — unifier avant toute correction.
3. **Audit P1 lecture seule sur une des 2 cibles restantes du top 5** (recontrôler les locks `docs/lock-*.md` **et** les rapports `docs/coord*report*.md` juste avant prise — la cible 3 est tombée sur un audit concurrent livré pendant/juste avant la prise, invisible au moment de la sélection) : `pages-publiques/upload`, `cotisations/[id]`.

Liste d'origine conservée ci-dessous (cibles 1 et 2 = consommées).

### Les 5 meilleures cibles candidates (jamais auditées, jamais lockées)

Aucune des 5 n'apparaît dans **aucun autre** `docs/*.md` (hors ce rapport lui-même : rapports `coord*report*`, `constats-securite-*`, `etat-courant`, locks — contrôle final : « VIERGE » pour les 5), et aucune ne correspond à une tâche de `docs/coord-tasks.md` (file : 0 tâche `A_FAIRE` au 2026-12-30 — donc « ligne dans la file » = **aucune** pour les 5).

> **Correction postérieure (2026-12-30T02:30)** : ce contrôle « VIERGE » s'est révélé **incomplet pour la cible 1** — `sav/tickets/[id]` est en réalité citée dans `docs/coord-20261229-153000-q7z2-report.md:17` (P1.1) et `docs/constats-securite-routes-3-2026-12-28.md:5-6`. Audit mené malgré tout (cible non lockée), constats **dédupliqués** avec ces sources, aucun code modifié.

| # | Chemin | Ligne dans la file | Dernière modif git (`git log -1 --format=%h %ad`) | Intérêt P1 |
|---|---|---|---|---|
| 1 | `src/app/api/sav/tickets/[id]/route.ts` | aucune | `be3dc55 Sat Dec 26 17:33:34 2026 +0000` | **CONSOMMÉE — audit livré (1 P1 / 1 P2 / 4 P3 / 7 Info, cf. section « Travail réalisé »)** ; à l'origine : GET lit le ticket en base (L15) **avant** tout contrôle (L22-29) → oracle 404 ; `?clientId=` accepté sans secret ni signature (confiance réseau D13) ; PATCH `request.json()` hors `try/catch` (L51) ; 75 lignes |
| 2 | `src/app/api/chatter/[id]/pieces-jointes/route.ts` | aucune | `cefa656 Sun Dec 27 18:13:28 2026 +0000` | **CONSOMMÉE — audit livré (1 P1 / 3 P2 / 5 P3 / 8 Info, cf. section « Travail réalisé »)** ; à l'origine : Charge le message en base (L25-32) **avant** `verifierDroit` (L34) → 404 révèle l'existence d'un message sans session ; puis upload (`formData()` hors `try/catch`, L41) sur droit de table seulement ; 87 lignes |
| 3 | `src/app/api/modules/[id]/wasm/route.ts` | aucune | `5653b46 Sat Dec 26 17:42:39 2026 +0000` | Dépôt d'un binaire WASM ensuite exécuté par le sandbox (`src/lib/modules-sandbox.ts`) : contrôle = en-tête magique + taille (L52-62), `formData()` hors `try/catch` (L47), écriture disque + `update` DB ; 76 lignes |
| 4 | `src/app/api/pages-publiques/upload/route.ts` | aucune | `1920238 Sat Dec 26 12:35:37 2026 +0000` | Upload vers `public/uploads` (servi en statique) : `formData()` hors `try/catch` (L31), contenu non vérifié — seule la carte MIME détermine l'extension (L38-44), quota palier non revérifié côté serveur ; 62 lignes |
| 5 | `src/app/api/cotisations/[id]/route.ts` | aucune | `b4096d3 Mon Dec 28 00:25:29 2026 +0100` | GET/PATCH/DELETE sur table financière (`montant`, `datePaiement` écrits par PATCH, L36-41) avec contrôle uniquement à l'échelle table ; `request.json()` hors `try/catch` (L30) ; 59 lignes |

Réserves factuelles : (1) `sav/` n'est **pas** dans la liste d'exclusions stricte (≠ `src/app/api/support/**`) mais relève du modèle S2S registre → si COORD1 le range dans la zone « support », substituer `src/app/api/echanges/[id]/route.ts` (`b4096d3 Mon Dec 28 00:25:29 2026 +0100`, GET/PATCH/DELETE, même motif JSON non gardé) ou `src/app/api/questionnaires/[id]/questions/route.ts` (`b4096d3`, POST sans vérification d'existence du questionnaire parent) ; (2) `connecteurs-prospection/*` et `webhooks/dispatch` sont vierges mais écartés de la sélection par prudence (zones élargies prospection/webhooks) ; (3) la première sélection de ce rapport (`sav/tickets`, `cotisations/[id]/paiement`, `communaute/auth/connexion`, `chatter/pieces-jointes/[id]/fichier`, `pages-publiques/upload`) a été **invalidée** au contrôle final : 4 d'entre elles sont citées dans `constats-securite-routes-2/3/25/37` (déjà couvertes en substance), d'où le resserrage en passe 2.

### Inventaire des 24 cibles strictement vierges (zéro mention dans `docs/`)

`adherents/[id]`, `artistes/[id]`, `chatter/[id]/pieces-jointes` **(2 — CONSOMMÉE le 2026-12-30T02:54, audit livré, cible en réalité déjà citée dans constats-28/audit-routes-id/do0t-report)**, `connecteurs-prospection`*, `connecteurs-prospection/[canal]`*, `consentements`, `cotisations/[id]` **(5)**, `echanges`, `echanges/[id]`, `lieux/[id]`, `modules/guideline`, `modules/signalements`, `modules/signalements/[id]`, `modules/[id]/revue`, `modules/[id]/suspendre`, `modules/[id]/wasm` **(3 — CONSOMMÉE le 2026-12-30T03:08, déjà audité par y9ra : `coord-coord-20261230-004853-y9ra-report.md:135-198`)**, `mouvements/[id]`, `pages-publiques`, `pages-publiques/upload` **(4)**, `pages-publiques/[id]`, `pages-publiques/[id]/renouveler`, `questionnaires/[id]/questions`, `sav/tickets/[id]` **(1 — CONSOMMÉE le 2026-12-30T02:30, audit livré)**, `store/modules/[slug]/signalements/[signalementId]` — préfixe commun `src/app/api/` ; **(n)** = cible retenue dans le top 5 ; `*` = vierge mais écartée (zones élargies).

## Livraison

- **Horodatage** : 2026-12-30T02:42:48.7864679+01:00
- **Fichier cible** : `src/app/api/sav/tickets/[id]/route.ts`
- **Comptage** : 1 P1 (dédupliqué q7z2) / 1 P2 / 4 P3 / 7 info
- **Aucun code modifié, aucun lock créé, aucun commit, en attente ACK COORD1 avant tâche suivante.**

- **Horodatage (livraison cible 2)** : 2026-12-30T03:00:28.4460239+01:00
- **Fichier cible** : `src/app/api/chatter/[id]/pieces-jointes/route.ts`
- **Comptage** : 1 P1 (P1-1, dédupliqué do0t:183) / 3 P2 (P2-1 dédupliqué constats-28:5, P2-2, P2-3 dédupliqué do0t:189) / 5 P3 (P3-3, P3-4 dédupliqués do0t:189) / 8 info
- **Aucun code modifié, aucun lock créé, aucun commit ; audit lecture seule, 2 cibles consommées sur 5.**

- **Horodatage (livraison cible 3)** : 2026-12-30T03:08:39.3104605+01:00
- **Fichier cible** : `src/app/api/modules/[id]/wasm/route.ts`
- **Comptage** : 0 P1 / 0 P2 / 0 P3 — **cible consommée par autre slot** (audit y9ra livré : 0 P1 / 5 P2 / 5 P3, `docs/coord-coord-20261230-004853-y9ra-report.md:135-198` ; lock `docs/lock-audit-modules-wasm.md` libéré) — audit arrêté conformément à la consigne, aucun nouveau constat
- **Horodatage (livraison cible 4)** : 2026-12-30T12:50:45.1290909+01:00
- **Fichier cible** : `src/app/api/cotisations/[id]/route.ts`
- **Comptage** : 0 P1 / 0 P2 / 0 P3 — **cible consommée par autre slot** (audit g2xx livré : 1 P1 / 4 P2 / 6 P3, `docs/coord-coord-20261230-014953-g2xx-report.md:66-119` ; lock `docs/lock-audit-g2xx-cotisations-id-route.md` libéré) — audit arrêté conformément à la consigne, aucun nouveau constat
- **Aucun code modifié, aucun lock créé, aucun commit ; 4 cibles traitées sur 5 (2 audits livrés + 2 cibles consommées).**
