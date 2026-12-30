# Audit P1 LECTURE SEULE — zones `src/app/api/whatsapp-groupes/**`, `src/app/api/push/**`, `src/app/api/health/**` (2026-12-30)

**Agent** : subagent reconnaissance (COORD1 → audit P1, lecture seule). **Branche** : `phase-2-conception-design`.
**Aucun fichier `src/` modifié, aucun commit, aucune commande npm/git d'écriture.** Seul fichier écrit : ce rapport.

## Étape 0 — Arbre exact, locks, antériorité

**Arbre du périmètre (globs exacts) :**

| # | Fichier | Méthodes | Lignes |
|---|---------|----------|--------|
| 1 | `src/app/api/whatsapp-groupes/route.ts` | GET, POST | 30 |
| 2 | `src/app/api/whatsapp-groupes/[id]/route.ts` | PATCH, DELETE | 45 |
| 3 | `src/app/api/push/abonnement/route.ts` | POST, DELETE | 94 |
| 4 | `src/app/api/push/preferences/route.ts` | GET, PUT | 53 |
| 5 | `src/app/api/push/cle-publique/route.ts` | GET | 9 |
| 6 | `src/app/api/health/route.ts` | GET | 18 |

→ **6 routes, 249 lignes** (aucun autre fichier sous les 3 préfixes ; glob `**/route.ts` = 6).

**Locks — scan initial + re-scan final (fichiers volatils) :**

- Glob initial `docs/lock-*.md` : >100 résultats tronqués ; **re-scan final** (juste avant rédaction) : **26 locks actifs dans `docs/`** (+62 archivés dans `docs/locks-archive/` — nettoyage `lock-t026` en cours pendant l'audit).
- Grep périmètre (`whatsapp|api/push|api/health|sante|vapid`) sur les 26 locks actifs → **0 occurrence** → **aucun lock actif ne couvre le périmètre, aucune exclusion**.
- `docs/lock-audit-c411-sante.md` (seul lock historiquement mentionnant `src/app/api/health/route.ts`, en contexte) : **libéré puis archivé** → `docs/locks-archive/lock-audit-c411-sante.md` présent, `statut : libéré` → non excluant.
- **`docs/coord-audit-whatsapp-20261230.md` : ABSENT au démarrage** (`Test-Path` → `False`) → **ni STOP ni collision** ; ce fichier est le seul créé.

**Antériorité (audits/fix antérieurs sur ce périmètre) :**

- `docs/coord-coord-20261230-020354-r9en-report.md:538-552` : audit whatsapp-groupes (signal « AUTH_ONLY_NO_RBAC » = faux positif ; 0 P1, 1 P2 tests, Q128-131) et `:554-569` : audit push (3 routes ; garde JSON invalide, bornes, idempotence insert, Q132-135).
- `docs/constats-securite-routes-4-2026-12-28.md:4` : **IDOR DELETE push/abonnement** (suppression par endpoint sans filtre `utilisateurId`) → **corrigé** par commit `613f02f` (« fix: scope abonnements push par utilisateur »), confirmé en HEAD : `abonnement/route.ts:87-90` filtre bien `eq(utilisateurId, session.userId)` ; `docs/etat-courant.md:73` le consigne.
- `docs/constats-securite-routes-5-2026-12-28.md:8-9` : whatsapp-groupes = verifierDroit + Zod ✓.
- `docs/coord-audit-ff3b-ecriture-auditee.ts.md:33` : insert `push/abonnement:60` sans `ecriture-auditee` déjà signalé.
- `docs/synthese-audits-routes-2026-12-28.md:11`, `docs/audit-synthese-2026-12-28.md:15` (push/health = motifs spéciaux sans verifierDroit).
- **État git** : `git status --porcelain -- <périmètre>` → **vide** (working tree == HEAD sur les 6 routes + `whatsapp.ts`/`push.ts`/`sante.ts`) → aucun constat antérieur corrigé depuis, tous réouverts ci-dessous si non confirmés.

---

## Fichier 1 — `src/app/api/whatsapp-groupes/route.ts` (GET + POST)

### 1. Auth/RBAC — **CONFORME**

- `verifierDroit(request, "whatsappGroupes", "lecture"|"ecriture")` en tête de chaque méthode (`route.ts:8-9`, `:16-17`) ✓.
- Préfixe dans `PREFIXES_RBAC` : `rbac-middleware.ts:44` → double filet (route + middleware central) ✓.
- MATRICE `whatsappGroupes` = administrateur seul (`autorisation.ts:124-126`, commentaire `:122-123` « service tiers externe ») — deny-by-default ✓.
- Écritures : POST → `201` avec `.returning()` (`route.ts:24-27`) ; pas de comptage attendu sur une création.

### 2. Intégration

- **Dégradation propre** : la route n'appelle jamais Meta directement ; `whatsappConfigure()` (`whatsapp.ts:19-23`) teste `WHATSAPP_TOKEN && WHATSAPP_PHONE_NUMBER_ID` avant tout envoi, testé (`whatsapp.test.ts:15-26`) → pas de 500 si var absente ✓.
- **Timeout sortant** : N/A sur cette route ; **absent sur l'appel Meta en aval** → voir P2-2 (transverse).
- **Rate-limit/quota** : **aucun** `estLimite` (grep : 3 usages ailleurs — `auth/login:47`, `communaute/auth:25`, `brevo/reserver-envoi:81`) → P3-5.
- **Secrets** : aucune variable lue ici ; réponse = lignes de la table (aucun token) ✓.

### 3. Validation

- Zod `whatsappGroupeSchema` via `validerCorps` (`route.ts:19-22`) ✓ ; `nom` 1-200, `groupeId` ≤200 nullable, booléens (`validation.ts:120-126`) ✓.
- Dates : aucun champ date → `dateSchema` N/A ✓.
- `request.json()` **non canonné** (pas de try/catch) → corps non-JSON = 500 au lieu de 400 → P3-3.
- `id` : N/A sur cette route. GET : **non borné** (pas de `.limit()`, `route.ts:11`) → P3-2.

### 4. Exposure / méthodes / tests

- GET/POST seuls exportés → 405 auto sur les autres ✓. Aucune PII (nom de groupe + id Meta), admin-only ✓.
- **0 test de route** (grep `whatsapp` dans `src/**/*.test.ts` → seul `src/lib/whatsapp.test.ts`, lib uniquement) → P3-6.

### Constats

- **[P3]** `route.ts:24-27` — POST insère via `db.insert(...).returning()` **sans `creerAvecAudit`** alors que le DELETE de la même famille passe par `supprimerParId` → audit « avant/après » absent sur la création d'une fiche qui pilote un service tiers (incohérence intra-famille). → Rec : `creerAvecAudit(request, whatsappGroupes, "whatsappGroupes", …)`.
- **[P3]** `route.ts:11` — GET sans `.limit()` ni borne ; table de config à faible volume mais non bornée par principe (convention « GET borné »). → Rec : `.limit(200)` défensif.
- **[P3]** `route.ts:19` — `await request.json()` sans garde : corps vide/malformé → `SyntaxError` non intercepté → **500 HTML Next**, hors format `{ error }` (convention API violée ; même pattern sur les 5 autres routes du périmètre). → Rec : helper `lireCorps()` (try/catch → 400 `{ error }`), à partager.
- **[P3]** **0 test** sur la route (0 fichier `route.test.ts` sous `whatsapp-groupes/`) : le caractère admin-only de la MATRICE et les codes 401/403/400/201 ne sont verrouillés nulle part (Q128-130 de r9en restés ouverts). → Rec : test de route avec stubs, pattern `src/app/api/cles-api/route.test.ts`.
- **[P3]** Aucun `estLimite` sur POST (spam de création de groupes par un admin compromis ; sans effet d'envoi direct mais gonfle la boucle d'envoi en aval) → Rec : `estLimite("whatsapp-groupes:post:<userId>")`.

---

## Fichier 2 — `src/app/api/whatsapp-groupes/[id]/route.ts` (PATCH + DELETE)

### 1. Auth/RBAC — **CONFORME**

- PATCH : `verifierDroit(…, "whatsappGroupes", "ecriture")` (`[id]/route.ts:13-14`) ✓ ; DELETE : `supprimerParId` applique `verifierDroit(…, "suppression")` (`api.ts:23-24`) ✓.
- Préfixe RBAC central couvert (`rbac-middleware.ts:44`, méthode → droit map `:77-89`) ✓.
- Écritures comptées : PATCH → `.returning()` + **404 si absent** (`[id]/route.ts:26-34`) ✓ ; DELETE → 204/404/409 via `supprimerParId` (`api.ts:28-40`) ✓ **avec audit transactionnel** (`ecriture-auditee.ts:144-166`, valeurs « avant » dans la même transaction, FK → 409) ✓.

### 2. Intégration

- Aucun appel sortant, aucune variable lue ici (l'envoi passe par `whatsapp.ts` en aval) ✓. Pas de secret dans les erreurs ✓.

### 3. Validation

- Zod `whatsappGroupeSchema.partial()` + `validerCorps` (`[id]/route.ts:18-24`) ✓ ; dates N/A ✓.
- `id` de route **non validé en UUID** (`:16`, `:43`) → P3-1 ; PATCH `{}` partiel → P3-4 ; `request.json()` non canonné → P3-3.

### 4. Exposure / méthodes / tests

- PATCH/DELETE seuls → 405 auto ✓. **0 test de route** ✓/✗ → P3-6.

### Constats

- **[P3]** `[id]/route.ts:16,29,43-44` — `id` brute passé à `eq(whatsappGroupes.id, id)` : uuid malformé → erreur PG `22P02` **non couverte** (`erreurs-postgres.ts:1-19` ne gère que 23503/23505) → **500 au lieu de 404**, hors format `{ error }`. → Rec : `z.string().uuid().safeParse(id)` → 404/400 avant requête (cf. Q130 r9en, toujours ouverte).
- **[P3]** `[id]/route.ts:26-30` — UPDATE direct **sans `modifierAvecAudit`** (alors que le DELETE de la même route est audité) → trace « après » absente sur modification de configuration service tiers. → Rec : envelopper via `ecriture-auditee`.
- **[P3]** `[id]/route.ts:18-30` — `.partial()` autorise `{}` → `.set({})` : comportement non garanti (Q131 r9en non tranché — selon la version de Drizzle, `SET` vide → 500 ou no-op 200 ; non exécuté ici, lecture seule). → Rec : 400 si `Object.keys(donnees).length === 0`.
- **[INFO]** DELETE conforme à tous les points : droit `suppression`, 404, 409 FK, audit transactionnel, aucun PII exposé, 204 sans corps.

---

## Fichier 3 — `src/app/api/push/abonnement/route.ts` (POST + DELETE)

### 1. Auth/RBAC — **ÉCART DOCUMENTÉ (self-service)**

- **Pas de `verifierDroit`** : `obtenirSession` + 401 seulement (`:18-21`, `:71-74`) ; **pas de préfixe `/api/push` dans `PREFIXES_RBAC`** (`rbac-middleware.ts:17-46`) → aucun second filet central (fail-open du middleware si la route régresse).
- Scoping correct par ligne : POST vérifie la propriété de l'endpoint (403 si appartenant à un autre utilisateur, `:36-42`) ; DELETE filtre `utilisateurId = session.userId` (**IDOR corrigé `613f02f`, confirmé** `:87-90`) ✓.
- Écritures : POST → select-then-insert/upsert → **201** (`:57,:67`) ; DELETE → 200 toujours (0 ligne supprimée = 200, pas de 404) — acceptable en idempotence, INFO.
- Audit transactionnel : **absent** sur insert et update (P3-9, déjà signalé ff3b).

### 2. Intégration

- **Dégradation VAPID** : la route stocke l'abonnement même si `VAPID_*` absente (le test de config est dans `push.ts:19-31`, appelé uniquement à l'envoi) → pas de 500 ✓, mais abonnements « morts » possibles (INFO).
- **Timeout sortant** : non applicable ici (envoi dans `push.ts`) ; `webpush.sendNotification` (`push.ts:79-90`) sans timeout explicite → voir P2-2.
- **Rate-limit** : **aucun** sur POST/DELETE → spam d'inserts par tout utilisateur authentifié (voir P3-8).
- **Secrets** : clés `p256dh`/`auth` stockées en DB (fonctionnel, ce sont des clés publiques de l'abonnement) ; jamais journalisées (grep `console.` → 0) ✓.

### 3. Validation

- Zod `abonnementSchema` (`endpoint` url, `keys.*` min 1) + `validerCorps` → 400 ✓ (`:23-26`, `:76-82`) ; dates N/A ✓ ; `request.json()` non canonné → P3-3 ; aucun `id` de route (corps seulement) ✓ ; GET inexistant (405 auto) ✓.

### 4. Exposure / méthodes / tests

- **0 test de route** (Q134 r9en : tests de non-régression IDOR toujours absents) → P3-6.
- Méthodes : POST/DELETE seulement → 405 auto ✓ ; PUT/GET inexistants (le client utilise bien POST/DELETE, `preferences-notifications.tsx:63,83`) ✓.

### Constats

- **[P3]** `route.ts:30-65` — select-then-insert **sans `onConflictDoUpdate` sur `endpoint` (unique, `schema-metier.ts:829`)** : deux POST concurrents sur le même endpoint → violation `23505` non interceptée → **500** (et le 403 anti-détournement `:36-42` est contournable en TOCTOU : l'utilisateur A peut réassigner les clés d'un endpoint en cours entre le select et l'insert d'un utilisateur B — sans changer le `utilisateurId`, mais clés écrasées). → Rec : `onConflictDoUpdate({ target: endpoint, set: … })` avec garde sur `utilisateurId`.
- **[P3]** `route.ts:44-65` — update/insert directs **sans `ecriture-auditee`** (déjà signalé `coord-audit-ff3b-ecriture-auditee.ts.md:33`, non corrigé) → trace de conformité incomplète. → Rec : `modifierAvecAudit`/`creerAvecAudit`.
- **[P3]** `route.ts:10,77` — `z.string().url()` accepte **n'importe quelle URL (http, hôte interne)** : un utilisateur authentifié enregistre un endpoint arbitraire ; `notifierMention` (`push.ts:108-126`) enverra le POST web-push vers cette URL → **SSRF de faible ampleur** (POST JSON de notification vers une URL choisie par l'attacker ; `web-push` cible typiquement https, ce qui limite le risque — non vérifié en exécution). → Rec : restreindre à `https://` + longueur max + (optionnel) liste de domaines push connus.
- **[P3]** `route.ts:17-68` — **aucun `estLimite`** : tout utilisateur connecté peut créer un volume illimité d'abonnements (lignes + appels web-push ultérieurs amplifiés par `notifier()` qui boucle `Promise.all` sur tous les destinataires, `push.ts:72`). → Rec : quota type « N abonnements par utilisateur » + `estLimite` sur POST.
- **[P3]** `route.ts:18,71` — **session seule, ni `verifierDroit` ni préfixe RBAC central** : scoping ligne correct (pattern `/api/moi/*` assumé, cf. hdz4 `:142` « volontaire ») mais la route **n'est pas sous `/api/moi`** ni listée dans `CHEMINS_EXCLUS` de `rbac-middleware.ts:51-58` → exception non déclarée, non couverte par `rbac-middleware.test.ts` (grep `push` → 0). → Rec : ajouter `/api/push` à `CHEMINS_EXCLUS` avec commentaire (déclaration de l'exception) ou basculer en `verifierDroit` si une table dédiée est créée (Q132-133 r9en ouvertes).
- **[INFO]** IDOR DELETE **corrigé et confirmé** (`613f02f`, `:87-90`) ; 403 anti-détournement d'endpoint présent (`:37-42`) ; clé VAPID privée jamais exposée (grep `VAPID_PRIVATE_KEY` dans `api/push/*` → 0).

---

## Fichier 4 — `src/app/api/push/preferences/route.ts` (GET + PUT)

### 1. Auth/RBAC — **ÉCART DOCUMENTÉ (self-service, scoping strict)**

- `obtenirSession` + 401 sur GET et PUT (`:15-18`, `:32-35`) ; **pas de `verifierDroit`, pas de préfixe RBAC** (même écart documenté que fichier 3) — mais scoping strict `utilisateurId = session.userId` en lecture (`:23`) et en écriture (`:46`) → **pas d'IDOR** ✓.
- Écritures : upsert `onConflictDoUpdate` sur PK `utilisateurId` (`:44-50`) → idempotent, pas de comptage attendu ; réponse `{ ok: true }` 200 ✓.

### 2. Intégration

- Aucun appel sortant, aucune variable, aucun secret ✓ ; dégradation VAPID côté envoi (INFO fichier 3) ✓.

### 3. Validation

- Zod `preferencesSchema` (2 booléens) + `validerCorps` → 400 ✓ (`:9-12`, `:37-40`) ; dates N/A ; `request.json()` non canonné → P3-3 ; GET/PUT bornés par nature (une ligne) ✓.

### 4. Exposure / méthodes / tests

- **0 test de route** → P3-6. GET/PUT seulement → 405 auto ✓. Aucune PII (2 booléens) ✓.

### Constats

- **[P3]** `route.ts:44-50` — upsert **sans `ecriture-auditee`** (préférence personnelle, impact faible) → incohérence avec le standard « toute écriture métier est journalisée » (ff3b). → Rec : `creerAvecAudit` si la table entre dans le périmètre de conformité, ou exclusion documentée.
- **[P3]** Session seule sans `verifierDroit`/préfixe RBAC (même écart que fichier 3, déclaration `CHEMINS_EXCLUS` absente) → Rec : idem.
- **[P3]** `route.ts:37` — `request.json()` non canonné → 500 sur corps malformé → Rec : helper `lireCorps()`.
- **[INFO]** Conforme par ailleurs : défauts D5 documentés (`:25-28`), scoping strict, upsert PK, aucun secret, 0 PII.

---

## Fichier 5 — `src/app/api/push/cle-publique/route.ts` (GET)

- **[INFO]** Conforme : expose uniquement `VAPID_PUBLIC_KEY ?? null` (`:7-8`), intention documentée (`:3-5`), **0 occurrence de `VAPID_PRIVATE_KEY`** dans `src/app/api/push/*` (clé privée lue uniquement serveur, `push.ts:23-30`), aucun `console.*`, pas de 500 si var absente (JSON `{ clePublique: null }`) ✓.
- **[INFO]** Commentaire inexact : « lisible par tout utilisateur authentifié **ou non** » (`:5`) alors que `/api/push` **n'est pas** dans `CHEMINS_PUBLICS` (`proxy.ts:8-63`) → **session exigée** en fait (plus strict que documenté, pas plus laxiste ; le client est de toute façon sur une page authentifiée, `preferences-notifications.tsx:49`). → Rec : corriger le commentaire.
- **[INFO]** 0 test de route (non critique : logique inline de 2 lignes).

---

## Fichier 6 — `src/app/api/health/route.ts` (GET)

- **[INFO]** Publique **par conception** : `proxy.ts:13` dans `CHEMINS_PUBLICS` (Docker healthcheck `docker-compose.yml:104-109`, supervision externe), commentaire route `:5-7` ✓ → `verifierDroit` inapplicable (même modèle que `licence/verifier`, webhooks signés).
- **[INFO]** **Pas de fuite** : réponse = `{ statut, verifications: { base } }` uniquement ; aucun message d'erreur SQL (`sante.ts:29-44` absorbe tout), timeout **2000 ms** (`sante.ts:13,35`) sur `select 1` → pas de hang DB, 200/503 selon statut (`route.ts:15-17`) ✓.
- **[P3]** `route.ts:10-13` — endpoint public **sans `estLimite`** : chaque requête anonyme exécute une requête DB (`select 1`) → spam DB/DoS léger (amplification faible mais réelle, aucun plafond). → Rec : `estLimite("health:<ip>")` (fenêtre large, ex. 30/min) ou réponse cache court (10 s) côté healthcheck uniquement.
- **[INFO]** Lock historique `lock-audit-c411-sante` (couvrait cette route en contexte) = **libéré/archivé** → non excluant ; `sante.ts` non ré-auditée ici (lib déjà audité par c411 : 1 P1/1 P2/3 P3/9 INFO, cf. `docs/coord-20261230-160431-c411-report.md`).

---

## Constats transverses (périmètre)

- **[P2] (intégration — dégradation « silencieuse » en réalité permanente en Docker)** — `docker-compose.yml` (services `app` `:67-95` et `cron` `:128-136`), `docker-compose.prod.yml` (`:15-63`) et `scripts/provisionner-client.sh` (`:31-81`) **ne déclarent aucune variable `WHATSAPP_*` ni `VAPID_*`** (grep → 0 occurrence ; aucun `env_file` non plus), alors que `.env.example:126-130` et `:214-217` les documentent et que `.dockerignore:4-5` exclut `.env` du build → **dans un déploiement Docker, ces variables ne sont jamais injectées au conteneur** : WhatsApp et les notifications push y sont **désactivées en permanence**, sans erreur (conforme à la règle « pas de 500 » mais la fonctionnalité est morte et la doc `.env.example` est trompeuse). Même lacune que README `:498-506` (secrets non transmis), non documentée pour ces deux familles. → Rec : ajouter `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (avec `${VAR:-}`) à `docker-compose.yml` + `docker-compose.prod.yml` + `provisionner-client.sh` sous GO, et le mentionner dans README/`.env.example`.
- **[P2] (timeout sortants absents)** — `src/lib/whatsapp.ts:69-82` : `fetch(graph.facebook.com…)` **sans `AbortSignal`/timeout** : appel appelé **awaité dans la boucle** de `traiterRelancesDues` (`prospection.ts:112-117`, cron `scripts/verifier-relances-prospection.ts`) → un Meta qui ne répond pas **bloque indéfiniment le traitement des relances** (1 groupe lent = toutes les relances suivantes en attente) ; côté routes (`support/tickets:54-57`, `paiements:42-45`) le promise est non awaité mais sans timeout reste en mémoire. Idem `webpush.sendNotification` (`push.ts:79-90`) sans timeout explicite, awaité dans `Promise.all` (`:72`) → `notifier()` peut hang les routes météo/billets qui l'appellent (`evenements:44`, `echeances:36`, `billets:36`). → Rec : `AbortSignal.timeout(10_000)` sur le fetch WhatsApp ; options `timeout` de web-push + `Promise.allSettled`.
- **[P3] (retour du P3 « sujet interpolé brut dans WhatsApp » — CONFIRMÉ, gravité maintenue P3)** — interpolations de contenus utilisateur dans le corps du message Meta (`text.body`, `whatsapp.ts:75-81`, texte brut **sans markup** : pas d'injection de format, `JSON.stringify` protège le JSON ; le risque est **l'injection de contenu / usurpation de lignes** dans le groupe d'équipe, les retours à la ligne étant acceptés — `z.string().trim()` n'interdit pas les `\n` internes) :
  - `src/app/api/support/tickets/route.ts:56` — `Nouveau ticket support ouvert : ${sujet}` — **sujet utilisateur brut** (max 200, `validation.ts:407`) : un gestionnaire peut injecter des lignes imitant d'autres alertes (« Nouveau paiement… ») → social engineering de l'équipe dans le groupe WhatsApp ;
  - `src/lib/prospection.ts:114-116` — `destinataireNom` + `campagne.nom` interpolés bruts (source P3 initial) ;
  - `src/app/api/paiements/route.ts:44` — `cree.role` interpolé brut (max 200).
  → Rec : normaliser les interpolations (remplacer `\r?\n` par `␤` ou « — », borne 300 car.) via un helper `texteWhatsApp()` dans `src/lib/whatsapp.ts` + test unitaire.
- **[P3]** `src/lib/validation.ts:120-126` vs `src/db/schema-metier.ts:709-713` — `whatsappGroupeSchema` **ne expose pas `notifieRelanceProspectionBloquee`** (colonne existante, défaut `true`) : déclencheur non administrable via l'API/UI (Q129 r9en toujours ouverte) → Rec : ajouter le champ au schéma zod (additif).
- **[P3] (tests 0/6)** — **0 fichier `route.test.ts`** sous les 3 préfixes (glob = 0 ; `rbac-middleware.test.ts` ne couvre ni `whatsapp` ni `push` ni `health`, grep → 0) ; seules les libs sont testées : `whatsapp.test.ts` (7 tests : configure/colonne/envoi non-appelé), `sante.test.ts`, `prospection.test.ts` (2 tests, **ne couvre pas** `traiterRelancesDues` ni l'interpolation). → Rec : tests de route ciblés (RBAC 401/403, 400 corps, 404 id, IDOR push).
- **[P3] (rate-limit global)** — **0/6 routes** du périmètre n'appelle `estLimite` (grep `estLimite(` → 3 usages hors périmètre) : whatsapp POST, push POST/DELETE, health GET sans plafond (détails route par route ci-dessus).
- **[INFO]** **Aucune injection SQL** : 100 % requêtes Drizzle paramétrées (`eq`/`values`), aucune colonne issue du corps (colonnes = schéma statique typé) ; aucune sortie HTML/JS (tout est JSON) ; **aucun secret dans les erreurs** (seul `whatsapp.ts:85-87` incorpore le corps de réponse Meta au message d'erreur — jamais renvoyé au client, uniquement `console.error` via `whatsapp.ts:122-127` et `.catch` des appelants).
- **[INFO]** **Log injection faible** : `whatsapp.ts:124` interpole `groupe.nom` (admin saisi) dans un `console.error` sans normalisation des retours à la ligne → falsification possible de lignes de log (impact : observabilité seulement).
- **[INFO]** Méthodes HTTP : les 6 routes n'exportent que leurs méthodes utiles (GET/POST, PATCH/DELETE, POST/DELETE, GET/PUT, GET, GET) → **405 automatiques** Next pour le reste ; **GET borné** : 5/6 conformes ou N/A (seul whatsapp-groupes GET non borné, P3-2 ; `preferences` = 1 ligne, `health`/`cle-publique` = singleton).
- **[INFO]** `notifierGroupesWhatsapp` est **jamais bloquant** : filtre `whatsappConfigure()` (`whatsapp.ts:99-101`), filtre `groupeId` nul (`:117-119`), erreur par groupe catchée + loguée (`:120-127`), appelants en `.catch(...)` (support `:57`, paiements `:45`) ou dans un try/catch (prospection `:119-124`) → **aucun 500 métier possible dû à WhatsApp** ✓ (D13 respecté).
- **[INFO]** État : **working tree propre** sur les 6 routes + 3 libs (git status vide) → aucun constat des audits antérieurs (`r9en`, `constats-4/5`, `ff3b`) corrigé depuis, hors IDOR push déjà fixé `613f02f` (confirmé en HEAD) ; Q128-135 de r9en toujours ouvertes.

---

## Chiffres exacts (global)

- **Routes du périmètre : 6/6 auditées** (whatsapp-groupes 2, push 3, health 1 ; 249 lignes) — **0 route exclue** (re-scan final des **26** `docs/lock-*.md` actifs : **0 occurrence** du périmètre ; `lock-audit-c411-sante` = libéré/archivé ; `docs/coord-audit-whatsapp-20261230.md` **absent** au démarrage → aucun STOP).
- **Bilan : 0 P1 / 2 P2 / 15 P3 / 14 INFO = 31 constats.**
  - **P2 (2)** : variables `WHATSAPP_*`/`VAPID_*` déclarées dans `.env.example` mais **absentes de tous les `docker-compose*.yml` et de `provisionner-client.sh`** (aucun `env_file`) → intégrations perpétuellement inactives en Docker, doc trompeuse (lacune non documentée, famille de README `:498-506`) ; **aucun timeout sur les appels sortants** (fetch Meta sans `AbortSignal`, bloquant le cron relances dans `prospection.ts:112` ; `webpush.sendNotification` sans timeout awaité en `Promise.all` dans les routes métiers).
  - **P3 (15)** : POST/PATCH whatsapp-groupes sans audit transactionnel (DELETE audité → incohérence) ; GET whatsapp-groupes non borné ; `request.json()` non canonné sur les 5 routes à corps (500 au lieu de 400) — compté ici en 1 constat transverse + mention route ; `id` de route `[id]` non validé UUID → `22P02` → 500 au lieu de 404 ; PATCH `{}` partiel non tranché (Q131) ; **0 test de route sur les 6 routes** ; **0 `estLimite` sur les 6 routes** ; insert/update push sans `ecriture-auditee` (ff3b, non corrigé) ; TOCTOU select-then-insert push sans `onConflict` sur `endpoint` unique ; endpoint push `url()` arbitraire (SSRF de faible ampleur via `notifierMention`) ; quota d'abonnements push absent ; push : session seule sans `verifierDroit`/préfixe RBAC ni entrée `CHEMINS_EXCLUS` déclarée (2 routes) ; interpolation brute sujet/destinataire/role dans les messages WhatsApp (retour du P3 prospection : `support/tickets:56`, `prospection.ts:114`, `paiements:44`) ; `notifieRelanceProspectionBloquee` absente du schéma zod (Q129) ; health public sans rate-limit.
  - **INFO (14)** : RBAC whatsapp-groupes conforme (verifierDroit 4/4 + préfixe `rbac-middleware:44` + MATRICE admin-only `autorisation.ts:124-126`, double filet) ; DELETE conforme (204/404/409 + audit transactionnel) ; IDOR push DELETE **corrigé `613f02f`** (confirmé HEAD) ; 403 anti-détournement endpoint présent ; clé VAPID privée jamais exposée (0 occurrence dans les routes) ; dégradation propre `whatsappConfigure` testée (7 tests lib) ; health sans fuite SQL + timeout 2 s + 200/503 ; cle-publique = clé publique seule, `{null}` si absente + commentaire « ou non » inexact ; 405 automatiques sur méthodes non exportées ; GET borné 5/6 ; 100 % Drizzle paraméré, 0 injection, 0 secret en erreur ; `notifierGroupesWhatsapp` jamais bloquant (D13 respecté) ; log injection faible via `groupe.nom` ; working tree propre, Q128-135 r9en ouvertes.
- **Couverture** : `verifierDroit` **4/6 routes** (whatsapp-groupes, 0/3 push + health hors sujet public) ; préfixe `PREFIXES_RBAC` **1/2 familles concernées** (whatsapp-groupes ✓, push ✗ — exception non déclarée) ; zod **5/5 routes à corps** ; `request.json()` canonné **0/5** ; `id` UUID validé **0/1** ; audit transactionnel écritures **1/6 routes** (DELETE whatsapp audité ; 5 autres écritures non) ; rate-limit **0/6** ; timeout sortant **0/2 appels sortants** (Meta, web-push) ; **tests de route 0/6** (libs : 3 fichiers de test couvrant `whatsapp`/`sante`/`prospection` partiellement).
- **Antériorité** : 4 sources (`r9en` 2 audits + Q128-135, `constats-4` IDOR, `constats-5` RBAC OK, `ff3b` audit manquant) + 1 fix `613f02f` → **0 constat des audits antérieurs corrigé depuis** (hors IDOR push, confirmé), tous réouverts ci-dessus, non comptés en double.
