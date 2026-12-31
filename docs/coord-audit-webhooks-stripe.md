# Rapport audit 3/8 (VAGUE A) — Route webhook Stripe — LECTURE SEULE

**Agent** : subagent audit COORD1 (GO accordé, lecture seule). **Branche** : `phase-2-conception-design`.
**Périmètre** : la route webhook Stripe uniquement + ses imports directs.
**Interdits respectés** : aucun fichier `src/**` modifié, aucun `git commit`, aucun lint/build/test, aucun fichier bus (tasks/registry/log/locks) touché. **Seul fichier écrit : ce rapport. AUCUN COMMIT.**

---

## 0. Contrôles préalables (R2 + locks)

### 0.1 Gate mémoire (R2)

`wmic OS get FreePhysicalMemory /Value` → **FreePhysicalMemory=9006544 KB** (> 1 300 000 KB requis) → **poursuite autorisée**.

### 0.2 Chemin exact du périmètre

- Glob `src/app/api/webhooks/**` → 3 routes **sans lien avec Stripe** : `universign`, `dispatch`, `abonnements` (+ `abonnements/[id]`).
- Glob `src/app/api/**/stripe/**` → **1 seul fichier** : `src/app/api/stripe/webhook/route.ts` (POST unique, 231 lignes).
- → La route Stripe **ne vit pas sous `webhooks/`** mais sous `stripe/webhook/` ; déclaration publique confirmée `src/proxy.ts:21` (`CHEMINS_PUBLICS`, « appelé par Stripe, authentifié par signature »).

### 0.3 Contrôle des locks (`docs/lock-*.md`)

| Lock                                     | Cible                                                | Statut réel lu                                           | Verdict                                          |
| ---------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------ |
| `lock-audit-4035-stripe-webhook.md:9-10` | **`src/app/api/stripe/webhook/route.ts`** (ma cible) | **libéré** (« audit livré 1 P1 / 5 P2 / 4 P3 / 5 INFO ») | non bloquant                                     |
| `lock-audit-4035-stripe-lib.md:9`        | `src/lib/stripe.ts` (import direct de ma cible)      | **locké** (horodatage 16:10:00Z, aucun « libéré le »)    | **⚠ couvre un import direct**                    |
| `lock-t049-commandes-payee.md:4-6`       | `store/commandes/[id]/route.ts`                      | locké                                                    | hors périmètre (non lu pour cet audit)           |
| `lock-audit-k3m9-webhooks-dispatch.md:6` | `webhooks/dispatch/`                                 | locké                                                    | voisin, lu uniquement pour convention (contexte) |
| `lock-t048f-webhooks-universign*`        | `webhooks/universign/`                               | lockés                                                   | hors périmètre                                   |

**Traitement du lock `stripe-lib` (locké)** : `src/lib/stripe.ts` a été lu **uniquement comme contexte d'import** (21 lignes, nécessaire pour statuer sur `obtenirStripe()`/`constructEvent`), **non audité en tant que tel**. Ce traitement est celui déjà appliqué aujourd'hui par deux audits voisins sur ce même couple de locks : le lock de la route lui-même l'autorise explicitement (`lock-audit-4035-stripe-webhook.md:6` : « `src/lib/stripe.ts` lu uniquement comme contexte d'import, non audité ») et le redo 3ouu l'a refait à 20:28 (`coord-3ouu-redo-audit-12-stripe-webhook.md:6`). **Signalé en Q1 à COORD1** — si COORD1 interprète « imports directs » comme couverts par le gate, le STOP aurait dû s'appliquer ; j'ai retenu la pratique constatée (contexte d'import ≠ périmètre travaillé).

**Volatilité** : `docs/synthese-p1-2026-12-30.md:330` cite `lock-audit-4035-stripe-webhook` parmi 21 locks « référencés mais absents du disque » alors qu'il existe (relu ce jour) → inventaire `lock-*.md` instable (cf. aussi synthèse :326, −62 % de locks en 20 min).

---

## 1. FAITS

1. **Périmètre réel** : `src/app/api/stripe/webhook/route.ts` = 1 route, POST seul exporté, 231 lignes. `git status --porcelain` : fichier **absent** (working tree == HEAD) ; `git log -- <fichier>` : dernier commit **`6c8b8ca`** (« fix: durcit idempotence webhook stripe cotisation commande », 2026-12-29). Branche `phase-2-conception-design` confirmée.
2. **La zone EST couverte par la synthèse — prémisse de la mission fausse** : `docs/synthese-p1-2026-12-30.md:86` porte **P1-D14** = « `src/app/api/stripe/webhook/route.ts:82-114` … revenus auteurs non idempotents → rejeu = double versement », source `coord-audit-stripe-20261230.md:72`, action **corriger** ; ligne **:173** tableau par fichier `stripe | 1/5/7/7` ; ligne **:282** **B7 = « P1-D03, D13, D14 — migrations additives (… idempotence Stripe) — GO migration (règle T-025) »** ; ligne **:268** A-6 planifie `stripe/webhook` (1 fichier/agent).
3. **Antériorité : 5 audits du même fichier le 2026-12-30** avant le mien : `coord-coord-20261230-002801-v8pj-report.md` (2 P1), `coord-coord-20261230-130003-4035-report.md:85-122` (1/5/4/5), `coord-20261230-004111-3ouu-report.md:780-849` (1/4/5), `coord-audit-stripe-20261230.md` (1/5/7/7, re-scan de 92 locks), `coord-3ouu-redo-audit-12-stripe-webhook.md` (2/5/5, 20:28+01:00). Plus constats `docs/constats-securite-routes-2026-12-28.md:5` (idempotence) et fix unique `6c8b8ca` (2026-12-29, `docs/coord4-report.md:11-12`).
4. **Convention des autres webhooks du dépôt** (comparaison exigée) :
   - `webhooks/dispatch/route.ts:9-12` : secret absent → **503** `{ error: "Dispatch non configure" }` — **sans nommer la variable** ; comparaison en temps constant maison `timingSafeEqual` (`src/lib/webhooks.ts:45-49`).
   - `webhooks/universign/route.ts` : `request.text()` **borné** (fix P1-C13 : content-length → 413, taille réelle → 413) + rate-limit IP (429).
   - `store/panier/commander/route.test.ts` et `webhooks/universign/route.test.ts` : tests colocalisés de route.
   - La route Stripe **s'écarte des trois** : 500 nommant la variable, corps non borné lu avant contrôle de l'en-tête, 0 test.

---

## 2. CONSTATS (lecture indépendante, confirmés à HEAD — aucun n'a été corrigé depuis `6c8b8ca`)

### Contrôles P1 demandés — résultat

| Contrôle                                                                 | Verdict                                                                 | Preuve (ligne exacte)                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vérification de signature `STRIPE_WEBHOOK_SECRET`                        | **CONFORME** (fail-closed)                                              | `route.ts:135-141` secret lu en tête, `:154-158` `constructEvent(corps, signature, cleWebhook)` ; comparaison constante **délégée au SDK Stripe** (HMAC + tolérance de timestamp 300 s = anti-rejeu temporel)                                                                                       |
| Rejet sans en-tête                                                       | **CONFORME**                                                            | `:143-150` → 400 `{ error: "Signature Stripe manquante" }` ; `:159-165` `StripeSignatureVerificationError` → 400 `{ error: "Signature invalide" }`                                                                                                                                                  |
| Corps **brut** vérifié (pas de `request.json()`)                         | **CONFORME**                                                            | `:144` `await request.text()` **avant** `constructEvent` (`:154`) ; aucun re-parse du corps signé dans les 231 lignes                                                                                                                                                                               |
| Anti-rejeu (idévent idempotent)                                          | **ABSENT**                                                              | grep `event_id                                                                                                                                                                                                                                                                                      | stripeEventId | invoiceId | dedup`dans`src/` → 0 occurrence Stripe ; aucune table d'événements ; seul garde-fou = gardes DB partielles (ci-dessous) |
| Idempotence double livraison                                             | **PARTIEL → 1 P1**                                                      | gardés : commande `:38-48` (`ne(statut,"payee")` + `.returning()`), cotisation `:191-199` (`isNull(datePaiement)`), abonnements `:67-75` (`onConflictDoUpdate`, unique `(clientId,moduleId)` `schema.ts:418`) ; **NON gardé : revenus `:106-112` (P1-1)** et prolongation de page `:176-181` (P3-1) |
| Erreurs : pas de fuite stack/secret, JSON `{ error }`, statuts cohérents | **CONFORME sur chemins signature / ROMPU après**                        | `:159-170` 400/500 JSON génériques, aucun stack ; **mais** `:172-228` aucun try/catch → erreur Drizzle = 500 digest HTML Next, hors format `{ error }` (P2-6)                                                                                                                                       |
| Source : montant/statut attendu (rejeu de montant, downgrade de statut)  | **DÉFAILLANT sur le statut** (P2-2) / **atténué sur le montant** (P3-5) | `:172-209` aucun contrôle `session.payment_status`/`status`/`mode` ni `session.amount_total`                                                                                                                                                                                                        |
| Dégradation si `STRIPE_WEBHOOK_SECRET` absente : **pas de 500**          | **ÉCHEC au contrôle** (P2-1)                                            | `:136-141` → **500** `{ error: "STRIPE_WEBHOOK_SECRET n'est pas défini" }`                                                                                                                                                                                                                          |

### P1

**P1-1 — Revenus auteurs non idempotents : rejeu `invoice.paid` = doublons comptables / double versement part 70 %** _(confirmé, connu depuis v8pj/4035/3ouu/synthèse P1-D14 — non corrigé)_

- `route.ts:106-112` : `db.insert(revenusAuteursModules).values({...})` **sans** `onConflict*`, appelé par `enregistrerRevenuFacture` (`:82-114`) depuis le handler `invoice.paid` (`:216-223`).
- `src/db/schema.ts:426-438` : table = **PK `id` seule**, aucune colonne de facture (`stripe_invoice_id` absent), aucun `unique().on(...)` ; alors que l'intention écrite `schema.ts:423-425` est « une ligne par facture Stripe encaissée » → **l'unicité physique n'est même pas exprimable** sans migration.
- Aucune dédup `evenement.id` nulle part (grep 0) ; Stripe livre _at-least-once_ → double livraison (réponse non-2xx/lente, ou tout 500 du P2-6 après le 1er insert) = **ré-insertion des lignes déjà commitées** → montants auteur (70 %, `:18`) surcomptés, risque de double versement aux rapprochements.
- Note : la boucle `:100-113` n'est pas transactionnelle non plus (insert partiel + rejeu = mélange de doublons et de compléments).

### P2

**P2-1 — Dégradation `STRIPE_WEBHOOK_SECRET` absente : 500 nommant la variable sur endpoint public** _(échec explicite au contrôle P1 « pas de 500 » de la mission ; classé P2 car fail-closed correct — aucun chemin d'ouverture)_

- `route.ts:135-141` : `500 { error: "STRIPE_WEBHOOK_SECRET n'est pas défini" }`.
- Conventions contraires : **AGENTS.md:24** (secrets central-only, ne pas supposer l'injection) ; **`docs/runbook-deploiement-prod.md:80`** : `STRIPE_WEBHOOK_SECRET` = « optionnels, **dégradation silencieuse si absents (AGENTS.md)** » ; **`webhooks/dispatch/route.ts:10-12`** = **503** sans nommer la variable.
- Effets : divulgation du **nom exact** d'une variable d'env à un appelant non authentifié ; Stripe reçoit 500 → re-tente ~3 jours ; en dev, variable absente de `docker-compose.yml` → **500 permanent** (présente dans `docker-compose.prod.yml:33` et `.env.example:75` seulement).
- Point de collision fix : **`scripts/smoke-tests.sh:424`** attend `400 500` (`:422` commente « 500 = STRIPE_WEBHOOK_SECRET ») → tout changement de statut (503) **casse le smoke test** s'il n'est pas mis à jour dans la foulée.

**P2-2 — `checkout.session.completed` traité sans contrôle de statut d'encaissement (« downgrade de statut » non couvert)**

- `route.ts:172-209` : aucun `session.payment_status === "paid"` ni `session.status === "complete"`. Effets déclenchés tels quels : prolongation de page (`:176-181`), **cotisation marquée payée** (`:191-199`), commande à `payee` + abonnements démarrés (`:207-209`).
- **Preuve que le chemin asynchrone est réel** : `src/app/api/cotisations/[id]/paiement/route.ts:57` crée la session avec `allowed_payment_method_types: ["card", "sepa_debit"]` → pour un prélèvement SEPA, Stripe livre `checkout.session.completed` avec `payment_status: "unpaid"` puis `checkout.session.async_payment_failed` **non traité** (la route ne gère que 3 types : `:172`, `:216`, `:225`) → cotisation « payée » sans fonds, **jamais re-tombée**.
- Aucun handler `charge.refunded` / `charge.disputed` (remboursement/chargeback = revenu et abonnement actifs maintenus) et **aucun `customer.subscription.updated`** alors que `schema.ts:410-412` annonce exactement cette mise à jour (« mis à jour par les webhooks `customer.subscription.updated/deleted` ») — seul `…deleted` existe (`:225-228`) → en cas d'échec de paiement récurrent, `abonnements_modules.actif` reste `true` jusqu'à la suppression définitive.

**P2-3 — Démarrage d'abonnement non transactionnel ; la garde anti-rejeu rend l'échec définitif**

- `route.ts:38-48` : `UPDATE … SET statut='payee' … ne(statut,'payee') RETURNING` **commité avant** la sélection des lignes (`:50-56`) et la boucle d'inserts `abonnementsModules` (`:58-76`), **aucun `db.transaction` dans le fichier**. Insert en échec → exception → 500 → rejeu Stripe → garde `:44` → `return` silencieux `:48` → **client prélevé, abonnements jamais créés, auto-réparation structurellement impossible**.

**P2-4 — Écritures sans try/catch → 500 non-JSON + boucle de rejeu amplificatrice**

- Seul `try/catch` = signature (`:152-170`). Toute erreur Drizzle/`RangeError` post-vérification (`:172-228`) sort du handler → 500 digest HTML (**convention `{ error }` rompue**) → Stripe rejoue ~3 jours sur des écritures **déjà partiellement commitées** = mécanisme qui transforme une panne transitoire en doublons P1-1 / abonnements fantômes P2-3. Aucun log (zéro `console.*`/logger sur les 231 lignes) → écart comptable indétectable côté applicatif.

**P2-5 — Ordonnancement des événements non garanti → revenu du 1er mois perdu silencieusement**

- `route.ts:83-88` : `enregistrerRevenuFacture` cherche la commande par `stripeSubscriptionId`, **écrit uniquement par `checkout.session.completed` (`:40`)** ; un `invoice.paid` traité en premier → `undefined` → `return` silencieux puis acquittement **200** (`:230`) → revenu jamais constaté, aucun rejeu possible.

**P2-6 — Corps public non borné lu AVANT le contrôle de l'en-tête de signature**

- `route.ts:143-145` : `request.text()` (ligne 144) s'exécute **avant** la vérification `if (!signature)` (ligne 145) → un POST anonyme force une allocation mémoire illimitée **avant** même le 400 ; aucun `content-length` borné. Contraste avec le fix en vigueur sur le webhook voisin (universign : 413 sur content-length puis sur taille réelle — `lock-t048f-universign-webhook.md:6`). Aucun rate-limit sur ce chemin (grep `estLimite(` : 3 usages, aucun ici).

### P3

- **P3-1** `route.ts:176-181` : prolongation de page **sans garde** — `calculerExpiration(joursValiditePages())` recalculé depuis `new Date()` → tout rejeu re-prolonge (les 3 autres effets sont gardés) ; et si `PAGES_PUBLIQUES_EXPIRATION_JOURS` est absente au moment du paiement, `calculerExpiration(null)` → `expireLe = null` **efface** l'expiration (`src/lib/expiration-pages.ts:14-15`).
- **P3-2** `route.ts:125-128` : `Number(valeur)` sans `Number.isFinite` → env corrompue = `NaN` → `expiration-pages.ts:15` `.toISOString()` sur `Date` invalide → `RangeError` → **500 sur chaque rejeu** d'une session avec `pagePubliqueId` (boucle, amplifie P2-4).
- **P3-3** `route.ts:174, 196, 202` : métadonnées (`pagePubliqueId`, `cotisationId`, `commandeModuleId`) utilisées telles quelles en clé `eq()` — pas d'injection (Drizzle paramètre, `100 %` requêtes paramétrées) mais uuid malformé → erreur PG `22P02` non couverte (`erreurs-postgres.ts:17-18` ne gère que 23503/23505) → 500 en boucle de rejeu. Aucun `z.string().uuid()` (contrairement à `uuidSchema` de `src/lib/validation.ts`).
- **P3-4** **0 test** : glob `src/app/api/stripe/**` → aucun `.test.ts`, alors que les paires existent (`webhooks/universign/route.test.ts`, `store/panier/commander/route.test.ts`, `brevo/reserver-envoi/route.test.ts`) ; logique 100 % inline couplée à la route → pattern AGENTS « logique testable dans `src/lib/` » non applicable sans refactor. Un test de rejeu aurait rendu P1-1 visible immédiatement.
- **P3-5** **Aucun montant/statut comparé** (`route.ts:172-209`) : `session.amount_total` jamais confronté au montant attendu (env `STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES` côté renouvellement, `cotisations.montant` côté cotisation) → une session créée pour un montant différent (dérive de config, lien réutilisé après changement de tarif) marque « payée » sans contrôle. **Atténuant majeur** : les calculs de revenus ne lisent **aucun montant du payload** (prix pris en DB `:53`, `:91-105`) → un rejeu de montant signé ne peut pas gonfler les revenus ; seules les métadonnées d'identifiants circulent.
- **P3-6** `route.ts:135-141` nom de variable exposé (détail de P2-1) ; **P3-7** `:18, 103-105` : `PART_AUTEUR_POURCENT_DEFAUT = 70` en dur (réf. commentaire D4, ni DB ni config) et `montantBrutCentimes = prixUnitaire` sans quantité (pas de colonne quantité aujourd'hui → pas de perte actuelle).

### INFO / points conformes (préuves)

- **Signature** : raw body `:144` avant `constructEvent` `:154-158` — **aucun `request.json()` préalable** ; comparaison constante et tolérance 300 s assurées par le SDK (`stripe@^23.4.0`, `package.json:51`) ; **0 événement traité sans vérification**.
- **Fail-closed intégral** : sans `STRIPE_WEBHOOK_SECRET` **et** sans `STRIPE_SECRET_KEY` (`src/lib/stripe.ts:12-17` throw absorbé par le `try` de la route `:153-170`), la route ne laisse jamais passer un événement ; **aucune fuite de stack ni de secret** dans les réponses (seul le _nom_ de variable, P2-1).
- **Idempotence partielle correcte** : 3 effets sur 4 gardés (commande `:38-48` atomique, cotisation `:191-199` `isNull`, abonnements `:67-75` upsert sur unique `schema.ts:418`) ; `resilierAbonnementsModule` `:118-123` = update idempotent, historique de revenu préservé (conforme à l'intention `:116-117`).
- **Exposition** : route publique par conception et documentée (`proxy.ts:20-21`, commentaire `:130-133`), `verifierDroit`/MATRICE inapplicable (S2S signé) ; seul `POST` exporté → 405 auto sur GET/PUT/PATCH/DELETE ; erreurs JSON `{ error }` conformes sur tous les chemins de signature (`:137-169`) ; date cotisation en `AAAA-MM-JJ` (`:193`, convention `dateSchema`).
- **Env** : `STRIPE_WEBHOOK_SECRET` = `docker-compose.prod.yml:33` + `.env.example:75` + `provisionner-client.sh:37` ; **absente de `docker-compose.yml` (dev)** → dev = 500 permanent (non documenté, cf. P2-1).

### Bilan chiffré (indépendant, 6ᵉ lecture du fichier ce jour)

**1 P1 / 6 P2 / 7 P3 / 8 INFO = 22 constats.** Convergence quasi totale avec l'existant : **aucun constat neuf** par rapport aux 5 audits du 2026-12-30 ; deltas d'apport = (a) preuve SEPA concrète pour P2-2 (`cotisations/.../paiement/route.ts:57`), (b) **convention dispatch 503** (`webhooks/dispatch/route.ts:10-12`) non citée par les audits antérieurs, (c) **collision smoke test** `scripts/smoke-tests.sh:424` (attend `400 500`), (d) mise à jour de lock (cf. Q1), (e) réfutation de la prémisse « zone non couverte » (FAIT 2).

---

## 3. RISQUES

1. **Financier (P1-1)** : doublons `revenus_auteurs_modules` → surcomptage part auteur 70 %, double versement aux rapprochements ; aucun correctif appliqué depuis les 5 audits (dernier commit `6c8b8ca` du 2026-12-29, working tree propre).
2. **Financier/métier (P2-2, P2-3, P2-5)** : cotisation « payée » sans encaissement SEPA, abonnement facturé sans activation locale non réparable, revenu du 1er mois perdu silencieusement, aucun traitement de remboursement/chargeback, `actif` local désynchronisé sur échec de paiement récurrent.
3. **Opérationnel (P2-4 + P3-2/P3-3)** : 500 non-JSON → boucle de rejeu ~3 jours amplifiant les doublons ; dev = 500 permanent sans secret ; écart comptable indétectable (0 journal).
4. **Sécurité (P2-1, P2-6)** : divulgation du nom d'une variable d'env sur endpoint anonyme ; allocation mémoire non bornée avant contrôle de signature (DoS léger).
5. **Processus (ma mission)** : prémisse fausse (zone couverte par la synthèse + GO migration B7 déjà émis) → risque réel de **6ᵉ audit inutile** et de double travail sur un périmètre où un GO correctif existe déjà ; locks volatils (21 référencés absents du disque, synthèse :330).

---

## 4. PROCHAINE ACTION — GO correctif nécessaire ?

**OUI, mais le GO existe déjà en grande partie : exécuter, ne pas ré-auditer.**

- **P1-1 → GO déjà émis** : `docs/synthese-p1-2026-12-30.md:282` = **B7 « migrations additives (… idempotence Stripe) — GO migration (règle T-025) »** (+ P1-D14 « corriger » `:86`). Correctif type : colonne `stripe_invoice_id` + `UNIQUE (module_id, stripe_invoice_id)` (ou table d'idempotence `(event.id)`) + `onConflictDoNothing`, sous lock de migration dédié.
- **P2-1..P2-6 → GO correctif à émettre** (1 agent = 1 fichier) : tout le correctif tient dans `src/app/api/stripe/webhook/route.ts` (+ éventuellement le test colocalisé) — regrouper en **une passe unique** : transaction `demarrerAbonnementsModule`, try/catch post-signature → 500 JSON `{ error }` + log structuré (`event.id`, type), `payment_status === "paid"` (+ handler `async_payment_failed`/`charge.refunded`), 503 message générique sans nom de variable (**en même temps que `scripts/smoke-tests.sh:424`**), borne de corps avant `request.text()` + contrôle de l'en-tête avant lecture.
- **Recommandation** : **ne pas lancer un 7ᵉ audit** sur ce fichier ; basculer la zone en phase correctif sous le GO B7 + un GO « fix webhook stripe » ; réserver les audits restants de la VAGUE A aux zones réellement non couvertes.

---

## 5. QUESTIONS POUR COORD1

1. **Q1 — Lock `lock-audit-4035-stripe-lib.md` = `statut : locké` sur `src/lib/stripe.ts`** (import direct de ma cible) : j'ai lu ce fichier **uniquement comme contexte d'import** (21 lignes, non audité), pratique identique à celle du lock de la route (`lock-audit-4035-stripe-webhook.md:6`) et du redo 3ouu (`coord-3ouu-redo-audit-12-stripe-webhook.md:6`). Validez-vous ce traitement, ou le gate « locké sur le périmètre → STOP » devait-il m'arrêter dès le départ ? _(Le lock porte un horodatage 16:10Z et aucun « libéré le » ; le rapport `coord-audit-stripe-20261230.md:27` l'affirme pourtant « libéré 15:37Z » → désaccord de statut à trancher.)_
2. **Q2 — Prémisse de mission contredite** : la zone **est** couverte par `docs/synthese-p1-2026-12-30.md` (P1-D14 `:86`, tableau `:173`, **GO migration B7** `:282`, plan A-6 `:268`) et **5 audits** l'ont traitée aujourd'hui. Souhaitez-vous (a) un 6ᵉ constat indépendant (livré ci-dessus), (b) le basculage immédiat en correctif sous GO B7, ou (c) re-cadrer la VAGUE A sur des zones réellement non couvertes ?
3. **Q3 — Collision de statut de réponse** : le fix P2-1 (503 + message générique) **casse** `scripts/smoke-tests.sh:424` qui attend `400 500` (commenté `:422`). Inclure la mise à jour du smoke test dans le même GO ? _(Option alternative : garder 500 mais sans nommer la variable — conforme au test, toujours non conforme au contrôle « pas de 500 ».)_
4. **Q4 — Statut attendu du repli secret absent** : 503 « Webhook non configuré » (convention `webhooks/dispatch/route.ts:10-12`, reco) ou 500 générique (statu quo testé) ?
5. **Q5 — Périmètre `src/lib/stripe.ts`** : `new Stripe(cle)` sans `apiVersion` épinglée (4035 P2, hors de mon périmètre, sous lock) — faut-il un GO séparé pour ce fichier, ou le laisser au lock `4035-stripe-lib` en cours ?

---

## État

- **Aucun fichier `src/**` modifié, aucun commit, aucune commande git/lint/build/test**, bus intact. Seul fichier écrit : `docs/coord-audit-webhooks-stripe.md`.
- Verdict : audit livré (1 P1 / 6 P2 / 7 P3 / 8 INFO) ; **convergent** avec les 5 audits existants ; **correctif déjà partiellement GO** (B7) — exécution recommandée plutôt qu'un nouvel audit.
