# Audit lecture seule — `src/app/api/webhooks/abonnements/route.ts`

- **Slot** : 5/10 — Vague 1, coordinateur COORD2 (`coord-20261230-194902-a7f3`)
- **Horodatage ISO UTC** : `2026-12-30T20:06:33Z`
- **Branche** : `phase-2-conception-design` (aucun commit, aucune écriture de code, aucun lock posé)
- **Statut** : **AUDIT FAIT**
- **Locks observés (lecture seule respectée)** :
  - `docs/lock-audit-hdz4-webhooks-abonnements-id.md` → **libéré** (orphan/nettoyé) ; porte sur `[id]/route.ts`, pas sur la cible.
  - `docs/lock-audit-4035-stripe-lib.md` → **locké** sur `src/lib/stripe.ts` → lu, **non modifié**.
  - `docs/lock-t048f-universign-webhook.md` + `lock-t048f-webhooks-universign-route.md` → **lockés** → `universign/route.ts` lu, non modifié.
  - `docs/lock-audit-k3m9-webhooks-dispatch.md` → **locké** sur `dispatch/route.ts` → lu, non modifié.
  - `docs/lock-audit-c411-schema-webhooks.md` → **locké** sur `src/db/schema-webhooks.ts` → lu, non modifié.
  - Aucun lock actif ne couvre `src/app/api/webhooks/abonnements/route.ts`.

---

## 0. Constat structurant (prémisse de la mission à corriger)

**La cible annoncée n'est PAS un récepteur de webhook entrant.** `src/app/api/webhooks/abonnements/route.ts` (41 lignes) est le **CRUD des abonnements aux webhooks SORTANTS** (Phase 1, P1.11) : `GET` liste + `POST` création, réservés à l'administrateur. Il n'y a **ni `STRIPE_WEBHOOK_SECRET`, ni `constructEvent`, ni en-tête `stripe-signature`, ni transition d'abonnement, ni idempotence d'événement** à vérifier dans ce fichier : les points 1 à 6 de la mission portent en réalité sur `src/app/api/stripe/webhook/route.ts` (le vrai récepteur Stripe, présent dans `CHEMINS_PUBLICS` de `src/proxy.ts:21`).

Les points 1–8 ont donc été **vérifiés sur la vraie route Stripe** (résultats §2), et la cible annoncée a été auditée sur ses propres critères (§3). **Aucun P1 sur la cible annoncée.**

---

## 1. Résumé du flux (cible réelle : `src/app/api/webhooks/abonnements/route.ts`)

1. `GET` (`route.ts:10-17`) : `verifierDroit(request, "webhooksAbonnements", "lecture")` → `refus` retourné tel quel (401/403) ; `db.select().from(webhooksAbonnements)` ; chaque ligne passée par `sansSecret()` (`src/lib/webhooks.ts:38-42`) — **le secret ne quitte jamais le serveur en lecture**.
2. `POST` (`route.ts:19-41`) : `verifierDroit(…, "ecriture")` → `validerCorps(webhookAbonnementSchema, await request.json())` → 400 `{ error }` si invalide ; `db.insert(...)` avec `secret: genererSecretWebhook()` = `randomBytes(32).hex` (`webhooks.ts:16-18`, 256 bits d'entropie) → **201 avec la ligne complète, secret en clair** (seule réponse où il est renvoyé, commentée `route.ts:38-39`).
3. Émission : `declencherWebhook(evenement, charge)` (`webhooks.ts:54-77`) est appelé par 5 routes (`evenements/route.ts:50`, `billets/route.ts:42`, `public/v1/evenements:120`, `public/v1/billets:119`, `public/billets:63`, `public/evenements:66`) → une ligne `webhooksLivraisons` par abonnement **actif** souscrit à l'événement ; la livraison HTTP est faite par `POST /api/webhooks/dispatch` ou le cron (`webhooks.ts:87-183`), avec HMAC-SHA256 `X-Midas-Signature`, timeout 10 s, 8 tentatives, backoff 1 min → 24 h.
4. Double filet RBAC : `src/lib/rbac-middleware.ts:45` mappe `/api/webhooks/abonnements` → table `webhooksAbonnements` (dont `[id]`, via `correspond` `:73-75`), indépendant de la route.

---

## 2. Contrôle des 9 points de mission

| #   | Point                                                        | Verdict                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Preuve (fichier:ligne)                                                                                                                                                                                    |
| --- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `STRIPE_WEBHOOK_SECRET` absent → rejet ou acceptation ?      | **Fail-closed correct, PAS d'acceptation sans vérification → aucun P1**. Mais **500 qui nomme la variable** sur endpoint public = contraire à « dégradation silencieuse » (P2 déjà rapporté ×5, **non corrigé**).                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `src/app/api/stripe/webhook/route.ts:135-141` (avant toute lecture de corps) ; `docker-compose.prod.yml:33` présent ; **absent de `docker-compose.yml` (dev)** → 500 permanent en dev ; `.env.example:75` |
| 2   | Signature sur corps **brut**, jamais re-parsé                | **CONFORME** : `await request.text()` (`:144`) avant `constructEvent` (`:154-158`) ; **aucun `request.json()`** dans la route Stripe ; `stripe-signature` lu `:143` ; 400 si absent (`:145-150`) ; 400 sur `StripeSignatureVerificationError` (`:160-165`) ; comparaison à temps constant déléguée au SDK (tolérance 300 s)                                                                                                                                                                                                                                                                                                                                                                  | `src/app/api/stripe/webhook/route.ts:135-170`                                                                                                                                                             |
| 3   | Idempotence / rejeu                                          | **PARTIELLE**. ✓ `checkout.session.completed` : garde atomique `ne(statut,"payee")` (`:38-48`) + upsert `onConflictDoUpdate` (`:67-75`) = rejeu sans effet. ✓ `customer.subscription.deleted` : `actif=false` reproductible (`:118-123`). ✓ `cotisations` : garde `isNull(datePaiement)` (`:191-199`). **✗ `invoice.paid` : AUCUNE dédup** (`event.id` ni `invoice.id` jamais persistés ; `revenusAuteursModules` = PK `id` seule, `schema.ts:426-438`) → **P1 financier déjà rapporté 5×, non corrigé** (réouverture documentée `docs/coord-audit-webhooks-stripe.md:72`)                                                                                                                   | `src/app/api/stripe/webhook/route.ts:82-114,216-223`                                                                                                                                                      |
| 4   | Transitions : jamais régresser sans preuve                   | La **cible annoncée n'a aucun statut** (table = `url/evenements/secret/actif`, `schema-webhooks.ts:17-24`). Côté Stripe : `commandesModules` (`en_attente→payee`, `echouee`, `remboursee`) bien gardé `:44`. **Régression possible** : `customer.subscription.updated` **jamais traité** alors que `schema.ts:410-412` l'annonce → en dunning, `abonnementsModules.actif` reste `true` ; aucun `charge.refunded`/`disputed` → remboursement ne désactive rien. Déjà classé P2 (audit stripe `:76,81`), **non corrigé**. `payee`/`en_retard`/`resilie` **n'existent pas** comme enums ici (`statutAbonnementEnum` = `essai/actif/expire/annule`, `schema.ts:32-37`, jamais écrit par webhook) | `src/app/api/stripe/webhook/route.ts:172-228`                                                                                                                                                             |
| 5   | Erreurs 400/500 pour re-tentative, pas d'erreur non attrapée | **Stripe route** : erreurs de signature attrapées → 400 ; **écritures DB après signature NON attrapées** (`:172-228`, aucun `try/catch`) → 500 Next générique = Stripe re-tente (effet désiré) mais **hors convention `{ error }`** et amplificatrice du rejeu qui double les revenus (INFO/P3, déjà noté v8pj :132). **Cible annoncée** : `await request.json()` évalué **avant** `validerCorps` → corps non-JSON = `SyntaxError` non catché → **500 HTML au lieu du 400 contractuel** (P3-1 §3)                                                                                                                                                                                            | `route.ts:23` (cible) ; `stripe/webhook/route.ts:172-230`                                                                                                                                                 |
| 6   | Dégradation silencieuse si secret absent                     | **Non respectée** sur la route Stripe : `500 { error: "STRIPE_WEBHOOK_SECRET n'est pas défini" }` = divulgation de configuration sur endpoint public. Fail-closed lui-même **correct**. Contraste : `webhooks/dispatch/route.ts:10-12` renvoie **503 sans nommer la variable**. Collision de fix : `scripts/smoke-tests.sh:422-425` attend `400 500` → tout passage à 503 **casse le smoke test** si non mis à jour dans le même lot                                                                                                                                                                                                                                                         | `src/app/api/stripe/webhook/route.ts:136-141` vs `src/app/api/webhooks/dispatch/route.ts:10-12`                                                                                                           |
| 7   | `src/lib/stripe.ts` locké                                    | **Respecté (lecture seule)**. Conforme AGENTS : lazy `obtenirStripe()` (`:12-21`), `stripeConfigure()` (`:8-10`), `throw` `:16` bien absorbé par le `try` de la route (`:153`). Hors périmètre : `new Stripe(cle)` **sans `apiVersion` épinglé** (`:18`, déjà noté 4035 P2-1, locké)                                                                                                                                                                                                                                                                                                                                                                                                         | `src/lib/stripe.ts`                                                                                                                                                                                       |
| 8   | Comparaison `universign` + `stripe/webhook`                  | **Incohérences de pattern détectées** : (a) universign a rate-limit + borne 413 + parse JSON attrapé → 400 (`universign/route.ts:59-73,91-96`) + écriture DB attrapée → 500 JSON (`:163-187`) + **garde d'idempotence** `statutSignature === "signe"` (`:119-121`) — la cible Stripe n'a rien de tout cela (hors signature) ; (b) 500 nommant la variable (Stripe) vs 503 muet (dispatch) ; (c) cible annoncée : `request.json()` non attrapé vs parse attrapé chez universign. **Aucun de ces écarts n'est nouveau** sauf (c) déjà signalé (3ouu)                                                                                                                                           | `src/app/api/webhooks/universign/route.ts`                                                                                                                                                                |
| 9   | `git log` / `git status`                                     | Dernier commit cible : **`28ceca7 Mon Dec 28 00:04:20 2026 +0100 Ajoute l'API publique v1, la documentation interactive et les webhooks sortants (P1.10, P1.11)`**. `git status --porcelain -- src/app/api/webhooks/` → **vide (working tree propre sur tout le dossier webhooks)**. Branche `phase-2-conception-design` ✓ (R8)                                                                                                                                                                                                                                                                                                                                                              | shell                                                                                                                                                                                                     |

**Test exécuté (lecture seule, autorisé)** : `npx.cmd vitest run src/lib/rbac-middleware.test.ts` → **1 fichier / 7 tests OK** (couvre l'accès 403 gestionnaire vs administrateur sur `/api/webhooks/abonnements`).

---

## 3. Findings (cible annoncée : `src/app/api/webhooks/abonnements/route.ts`)

### P1

**Aucun.** Contrôles : deny-by-default admin-only (`autorisation.ts:214-216`), double filet middleware (`rbac-middleware.ts:45`), hors `CHEMINS_PUBLICS` (`proxy.ts:8-41`), secret HMAC 256 bits, secret retiré de toute lecture, pas de scope API publique (`api-publique-scopes.ts` : 0 occurrence `webhook`), injection = Drizzle paramétré.

### P2

- **P2-1 — Création d'abonnement webhook sans journal d'audit** _(déjà rapporté 3ouu P2-2, **non corrigé**)_
  `src/app/api/webhooks/abonnements/route.ts:28-36` : `db.insert(...).returning()` nu, alors que la convention projet est `creerAvecAudit` (écriture + `consignerAudit` **dans la même transaction**, `src/lib/ecriture-auditee.ts`), utilisée par 18–19 routes. Conséquence : impossible de tracer qui a créé un point d'exfiltration de données en flux continu (URL + secret).
  → **Correction** : remplacer l'insert par `creerAvecAudit(request, webhooksAbonnements, "webhooksAbonnements", {…})`.

- **P2-2 — URL d'abonnement sans restriction de schéma ni de longueur → SSRF/XSS stocké** _(déjà rapporté ff3b P2-4, az2a, 7k2m P2-5, r3x9 — **non corrigé**)_
  `src/lib/validation.ts:27-33` : `z.string().trim().url()` sans `protocol` ni `.max()` → accepte `javascript:`, `data:`, `file:` et des URL illongues. L'URL est ensuite **fetchée par le serveur** : `src/lib/webhooks.ts:134` (`fetch(abonnement.url, …)`) → SSRF serveur (réseau privé, métadonnées) + vecteur de clic si rendue en lien dans l'UI. Atténuant : écriture **administrateur seul** (`route.ts:20`, `autorisation.ts:214-216`).
  → **Correction** : `z.url({ protocol: /^https?$/ })` (zod v4) + `.max(500)` + test de rejet `javascript:alert(1)` ; à terme, liste blanche d'hôtes ou blocage des plages privées dans le dispatcher.

### P3

- **P3-1 — Corps non JSON → 500 non contractuel au lieu de 400** _(déjà rapporté 3ouu redo :44, **non corrigé**)_
  `route.ts:23` : `validerCorps(schema, await request.json())` — `request.json()` est évalué **avant** `validerCorps` ; un corps absent/non-JSON lève `SyntaxError` non catché → 500 Next hors format `{ error }` (AGENTS.md : erreurs JSON `{ error }`).
  → **Correction** : `let brut; try { brut = await request.json() } catch { return 400 { error: "Corps JSON invalide" } }` (pattern universign `:91-96`).

- **P3-2 — Aucun test unitaire de la route** _(déjà rapporté 3ouu P3-3)_
  Glob `src/app/api/webhooks/**/*.test.ts` → seul `universign/route.test.ts` existe. Manquent : 401 sans session, 403 gestionnaire, 400 sur `evenements` vide/valeur hors liste, secret absent du GET, secret présent une fois au POST 201, corps non JSON (P3-1).

- **P3-3 — Pas de borne de taille de corps sur le POST**
  `route.ts:23` : lecture du corps sans contrôle `content-length` ni mesure (contraste `universign/route.ts:59-73`, double refus 413). Faible : session + admin + zod borne `evenements`. → Rec : borne 64 Ko type universign.

- **P3-4 — Pas d'unicité d'URL : double abonnement = livraisons en double**
  `src/db/schema-webhooks.ts:17-24` : aucun `unique` sur `url` ; `declencherWebhook` (`webhooks.ts:56-70`) insère **une livraison par abonnement actif** → deux abonnements identiques = deux POST HMAC vers la même URL pour chaque événement. → Rec : `unique().on(table.url)` (migration additive) ou refus 409 sur URL déjà présente.

### INFO

- **INFO-1 — Secret renvoyé en clair au 201 (volontaire)** : `route.ts:34,40` + commentaire `:38-39` ; `sansSecret` appliqué au GET (`:16`) et au PATCH de `[id]` (`[id]/route.ts:33`). Rotation = supprimer/recréer, `[id]/route.ts:15` utilise `.partial()` sur un schéma **sans champ `secret`** → pas de mass-assignment possible. → Rec : ajouter `Cache-Control: no-store` sur cette réponse 201 (secret exposé aux caches intermédiaires).
- **INFO-2 — GET sans pagination** (`route.ts:14`) : table à faible volume, admin only.
- **INFO-3 — Flux sortant sain** : HMAC `X-Midas-Signature` sur la chaîne exacte `corpsLivraison` (`webhooks.ts:20-28`), timeout 10 s, backoff borné, 8 tentatives, `derniereErreur` bornée côté dispatch (T-033).
- **INFO-4 — Doublon de documentation** : `docs/coord-audit-webhooks-stripe.md` et `docs/coord-audit-webhooks-dispatch.md` existent déjà (**non versionnés**) avec un plan de correctif complet (`coord-audit-webhooks-stripe.md:132`) → un autre slot audite très probablement la même route Stripe.

---

## 4. Points de mission non applicables à la cible

- Point 1, 2, 3, 4, 6 : **aucun objet** dans `webhooks/abonnements/route.ts` (pas d'événement entrant, pas de statut d'abonnement) → reportés sur `src/app/api/stripe/webhook/route.ts` (§2) et sur `webhooks/dispatch/route.ts` (secret partagé `WEBHOOKS_DISPATCH_SECRET`, comparaison à temps constant `webhooks.ts:45-50`, 503 muet si absent).

---

## 5. Questions pour COORD1

1. **Q-S5-1 (périmètre)** : la cible annoncée est un CRUD de webhooks **sortants**, pas le récepteur Stripe. Confirmez-vous que les points 1–6 devaient être vérifiés sur `src/app/api/stripe/webhook/route.ts` (déjà audité 5 fois, **0 correctif depuis le commit `6c8b8ca` du 2026-12-29**) ? Sinon, quelle est la cible réelle attendue ?
2. **Q-S5-2 (GO correctif)** : faut-il émettre un **GO unique** sur `src/app/api/stripe/webhook/route.ts` (transaction `demarrerAbonnementsModule`, dédup `event.id`/`invoice.id`, try/catch post-signature → 500 JSON, `payment_status === "paid"`, handlers `charge.refunded`/`subscription.updated`, 503 muet) en reprenant la liste déjà rédigée `docs/coord-audit-webhooks-stripe.md:132` ?
3. **Q-S5-3 (couplage smoke test)** : si le 500 `STRIPE_WEBHOOK_SECRET` devient 503 générique, confirmez-vous que `scripts/smoke-tests.sh:424` (attend `400 500`) doit être mis à jour **dans le même commit** ?
4. **Q-S5-4 (GO sur la cible)** : les 2 P2 de la cible annoncée (P2-1 journal d'audit, P2-2 URL http(s)+max) sont non corrigés depuis plusieurs audits — sont-ils dans la vague de GO suivante, ou à fusionner avec le P2-2 déjà ouvert sur `[id]/route.ts` (même fichier `validation.ts`) ?
5. **Q-S5-5 (doublon de slot)** : `docs/coord-audit-webhooks-stripe.md` (non versionné) couvre déjà la route Stripe avec un plan de fix. Dois-je m'abstenir de tout rapport supplémentaire sur cette route pour éviter un conflit de rédaction ?

---

**Statut : AUDIT FAIT** — lecture seule intégrale, aucun fichier de code modifié, aucun lock posé, aucun commit/switch de branche. Rapport = seul artefact écrit.
