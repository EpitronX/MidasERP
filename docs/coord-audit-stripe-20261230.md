# Audit P1 LECTURE SEULE — zone Stripe `src/app/api/stripe/**` (2026-12-30)

**Agent** : subagent reconnaissance (COORD1 → audit P1, lecture seule). **Branche** : `phase-2-conception-design`.
**Aucun fichier `src/` modifié, aucun commit, aucune commande npm/git.** Seul fichier écrit : ce rapport.

## Étape 0 — Arbre exact, locks, antériorité

**Arbre du périmètre (glob exact `src/app/api/stripe/**`) :**

| # | Fichier | Méthodes |
|---|---------|----------|
| 1 | `src/app/api/stripe/webhook/route.ts` | POST (seul export ; 231 lignes) |

→ **1 route** (aucun sous-dossier `[id]`, aucune autre route ; glob `src/app/api/stripe/**/route.ts` = 1 fichier).

**Re-scan final `docs/lock-*.md` (92 fichiers volatils — re-scan de clôture effectué après analyse) — lock actif = exclusion :**

Locks `statut ≠ libéré` au re-scan final : `lock-t035-modules-client`, `lock-t024-limiteur-multi-instance`, `lock-t025-migration-doublon-0022`, `lock-audit-3ouu-billets-route`, `lock-audit-23vr-promouvoir-moderateur`, `lock-audit-efje-rapprochement-bancaire`, `lock-audit-c411-pages-gardes` (apparu pendant l'audit), `lock-audit-v0hf-chatter-mentions-lu` (apparu pendant l'audit) — cibles : libs `modules-client`/`limiteur`/`rapprochement-bancaire`, migration `drizzle/0022_*`, routes `billets`, `pages-gardes`, `chatter-mentions-lu`, `promouvoir-moderateur`.
→ **Aucun ne couvre `src/app/api/stripe/**`** (les occurrences « stripe » dans les locks sont toutes des *exclusions* d'autres audits, ex. `lock-audit-c411-mouvements-route.md:12`).

**Les 3 locks signalés comme LIBÉRÉs — statut réel VÉRIFIÉ (lecture intégrale des fichiers) :**

| Lock | Cible | Statut réel | Ligne |
|---|---|---|---|
| `lock-audit-3ouu-stripe-webhook.md` | `src/app/api/stripe/webhook/route.ts` | **LIBÉRÉ** (2026-12-30T15:40:32Z, audit livré 1 P1 / 4 P2 / 5 P3) | `:10` |
| `lock-audit-4035-stripe-webhook.md` | `src/app/api/stripe/webhook/route.ts` | **LIBÉRÉ** (2026-12-30T14:58:34Z, audit livré 1 P1 / 5 P2 / 4 P3 / 5 INFO) | `:9-10` |
| `lock-audit-4035-stripe-lib.md` | `src/lib/stripe.ts` | **LIBÉRÉ** (2026-12-30T15:37:28Z, audit livré 0 P1 / 1 P2 / 3 P3 / 6 INFO) | `:9-10` |

→ Les 3 sont bien libérés ; le seul lock ciblant la famille stripe aujourd'hui est donc libéré. `src/lib/stripe.ts` lu ici uniquement en contexte d'import (lecture seule), **non ré-audité en tant que tel** (déjà audité par 4035, cf. rapport `coord-coord-20261230-130003-4035-report.md:123-141`).

**`docs/coord-audit-stripe-20261230.md` : ABSENT au démarrage** (glob `docs/coord-audit-stripe*.md` → 0 ; `Test-Path` → `False`) → **ni STOP ni collision : audit poursuivi**, ce fichier est le seul créé.

**Antériorité (4 audits + 1 fix sur ce même fichier) :**

- `docs/coord-coord-20261230-002801-v8pj-report.md:98-165` : **2 P1** monétaires (revenus dupliqués ; démarrage d'abonnement non transactionnel non réparable) + 3 P2 + 3 P3.
- `docs/coord-coord-20261230-130003-4035-report.md:85-122` : **1 P1 / 5 P2 / 4 P3 / 5 INFO**.
- `docs/coord-20261230-004111-3ouu-report.md:780-849` (« Audit 12 ») : **1 P1 / 4 P2 / 5 P3** — constats réobtenus par lecture indépendante.
- `docs/constats-securite-routes-2026-12-28.md:5` et `docs/constats-securite-routes-7-2026-12-28.md:12` : idempotence incomplète déjà signalée le 2026-12-28.
- **Fix unique** : commit `6c8b8ca` (2026-12-29, COORD4, `docs/coord4-report.md:11-12`) — signature manquante → 400, garde `ne(statut,"payee")`, garde `isNull(datePaiement)`. `docs/etat-courant.md:76` : « idempotence incomplète — commité 6c8b8ca … Ne pas retoucher sans nouveau besoin ».
- **Vérifié en HEAD** : `git log -- src/app/api/stripe/webhook/route.ts` → dernier commit = `6c8b8ca` ; fichier **absent de `git status`** (working tree == HEAD) ; aucun des constats des 3 audits du 2026-12-30 n'a été corrigé depuis → **tous ré-audités ci-dessous, confirmés à date**. Contrainte non ajoutée : grep `revenus_auteurs|stripe_invoice` dans `drizzle/` → `0017` seul, PK + 2 FK, **0 UNIQUE** (`drizzle/0017_ajoute_store_modules.sql:96-117`).

---

## Fichier 1 — `src/app/api/stripe/webhook/route.ts` (POST unique)

### 1. Signature / authenticité — **CONFORME** (détail aux INFO)

- Corps lu en **raw body** `await request.text()` (`route.ts:144`) **avant** tout parsing (aucun `request.json()` dans la route) puis `constructEvent(corps, signature, cleWebhook)` (`:154-158`) avec `STRIPE_WEBHOOK_SECRET` lue en tête (`:135`) ✓.
- Secret absent → **500 fail-closed** (`:136-141`), aucun contournement ; en-tête `stripe-signature` absent → **400** propre (`:143-150`) ; `StripeSignatureVerificationError` → **400** (`:159-165`) ; toute autre erreur (dont `throw` `stripe.ts:16` si `STRIPE_SECRET_KEY` absente — appel dans le `try`) → 500 JSON générique, **aucune stack ni secret retourné** (`:166-170`) ✓.
- **Rate-limit : AUCUN** (voir P2-5) ; **limite de taille de corps : AUCUNE** avant lecture (`:144`).

### 2. Idempotence / TOCTOU — **1 P1, 1 P2** (le seul insert sans garde est comptable)

- **Gards présents** : commande → transition atomique `ne(statut,"payee")` + `.returning()` (`:38-48`) ✓ ; cotisation → `isNull(datePaiement)` (`:191-200`) ✓ ; abonnements → `onConflictDoUpdate` sur unique `(clientId,moduleId)` (`:67-75`, `schema.ts:418`) ✓.
- **Aucune dédup `event.id`** : grep `evenement.id|event.id|stripeEventId|stripeInvoiceId|invoiceId` dans `src/` → 0 occurrence Stripe (seuls des `evenement.id` UI sans rapport) ; aucune table d'idempotence ; Stripe livre **at-least-once** → rejeu = double traitement sur tout effet non gardé.
- **Revenus auteurs : AUCUNE garde, AUCUNE contrainte** → P1-1. **Démarrage d'abonnement non transactionnel** → P2-1 (garde qui bloque la réparation). **Écritures sans try/catch** → P2-2 (boucle de rejeu = amplificateur). **Ordonnancement événements non garanti** → P2-3 (return silencieux, 200 acquitté).

### 3. Validation / erreurs

- `request.json()` : **N/A** (raw body exigé par la signature, jamais re-parsé) ; zod : **inapplicable au corps signé** — mais **aucune validation des métadonnées** avant usage en clé SQL (`:174, :196, :202`) → P3-3 ; `id` de route : **N/A** (pas de paramètre d'URL).
- Erreurs JSON `{ error }` : tenues sur les chemins de signature (`:137-169`) ; **ROMPUES sur toute erreur DB après vérification** (`:172-228` sans catch → 500 digest HTML Next, hors format `{ error }`) → P2-2.

### 4. Exposure / méthodes / tests

- Route **publique par conception** : `src/proxy.ts:20-21` dans `CHEMINS_PUBLICS` (« appelé par Stripe, authentifié par signature ») → `verifierDroit` inapplicable, même modèle que `webhooks/dispatch` et `webhooks/universign` (INFO I2).
- **Méthodes** : seul `POST` exporté → GET/PATCH/DELETE = 405 automatique Next, aucun `GET` à borné (INFO I5).
- **0 test** : glob `src/app/api/stripe/**` → aucun `.test.ts` ; grep `stripe` dans `src/**/*.test.ts` → 0 test de route/lib (seuls fixtures store) → P3-5.
- **0 journalisation** : aucun `console.*`/logger sur les 231 lignes ; le `catch` signature (`:159-169`) ne consigne pas l'erreur → P3-6. Aucun secret en clair dans les réponses (seul le **nom** de variable, P3-4).

### Constats détaillés

- **[P1] (réouverture confirmée de v8pj #1 / 4035 P1-1 / 3ouu P1-1 — non corrigé)** — `route.ts:82-114` (`enregistrerRevenuFacture`, appelée `:216-223` sur `invoice.paid`) : insertion d'une ligne `revenusAuteursModules` par ligne de commande **sans `onConflict`, sans `stripe_invoice_id`, sans dédup `event.id`** ; `schema.ts:426-438` = PK `id` seule (**0 index unique**, 0 colonne de facture), `drizzle/0017_ajoute_store_modules.sql:96-117` = 2 FK seulement ; boucle `:100-113` sans transaction. **Rejeu Stripe (réponse non-2xx/lente, ou tout 500 du P2-2 après le 1er insert) = ré-inscription des lignes déjà commitées** → sur-comptabilité du revenu auteur (part `PART_AUTEUR_POURCENT_DEFAUT = 70`, `:18`) et **risque de double versement** — l'intention écrite `schema.ts:421-425` (« une ligne par facture Stripe encaissée ») n'est garantie par rien. → Rec (migration additive, sous GO) : colonne `stripe_invoice_id` + `UNIQUE (module_id, stripe_invoice_id)` + `onConflictDoNothing`, ou table d'idempotence `(event.id)` insérée dans la même transaction.
- **[P2] (réouverture de v8pj #2 classé P1 / 4035 P2-1 / 3ouu P2-1)** — `route.ts:38-76` : `UPDATE … SET statut='payee'` **commité avant** le `select` des lignes (`:50-56`) et la boucle d'inserts `abonnementsModules` (`:58-76`), **sans `db.transaction`** ; si une erreur survient entre-temps, le rejeu tombe sur la garde `ne(statut,"payee")` (`:44`) → `return` silencieux (`:48`) → **client prélevé, abonnements jamais créés, auto-réparation structurellement impossible** (TOCTOU état/écriture : la garde verrouille l'état mais pas l'opération). → Rec : envelopper update + sélection + inserts dans une transaction (le `.returning()` de la transition devient le verrou d'entrée).
- **[P2] (réouverture de 4035 P2-5 / 3ouu P2-4 / v8pj #4)** — `route.ts:172-228` : **aucun `try/catch` hors de la seule vérification de signature** (`:152-170`) → toute erreur Drizzle sort du handler → **500 digest HTML non-JSON** (convention `{ error }` non tenue) **et Stripe rejoue l'événement en boucle ~3 jours** alors que des écritures sont déjà commitées : mécanisme actif qui **transforme une panne transitoire en doublons P1-1 / abonnements fantômes P2-1**. Aucune trace de l'échec (couplé P3-6). → Rec : bloc de traitement englobé en try/catch → 500 JSON `{ error }` + log structuré (`event.id`, type) sans PII ; distinguer « acquitté mais partiel » (200) de « réessayable » (500).
- **[P2] (réouverture de 4035 P2-2 / 3ouu P2-2)** — `route.ts:83-88,216-223` : `enregistrerRevenuFacture` cherche la commande par `stripeSubscriptionId`, **écrit uniquement par `checkout.session.completed`** (`:40`) ; un `invoice.paid` traité avant (ordonnancement Stripe non garanti, ou checkout traité en 500 puis rejoué après) trouve `undefined` → `return` silencieux → **revenu du 1er mois perdu définitivement** (l'événement est acquitté `200`, `:230`). Aucune détection, aucune réconciliation. → Rec : traiter via `invoice.subscription` + lecture directe `stripeSubscriptionId` posé côté `checkout.session.created`, ou rejeu différé/queue sur introuvable (erreur → 500 → Stripe rejoue) au lieu d'un acquittement silencieux.
- **[P2] (réouverture de 4035 P2-3 / v8pj #5)** — `route.ts:172-210` : `checkout.session.completed` traité **sans `session.payment_status === "paid"`** → avec paiements asynchrones (virement/SEPA), page prolongée (`:176-181`), cotisation marquée payée (`:191-200`) et abonnement démarré (`:207-209`) **avant encaissement effectif** ; aucun traitement de `checkout.session.async_payment_failed`, `invoice.payment_failed`, `charge.refunded`, `charge.disputed` → après remboursement/chargeback, lignes de revenu et abonnements actifs restent en place. De plus `schema.ts:410-412` documente une mise à jour via `customer.subscription.updated` **jamais traitée** (seul `…deleted` l'est, `:225-228`). → Rec : exiger `payment_status === "paid"` (ou traiter `async_payment_failed`), ajouter `charge.refunded`/`disputed` → `resilierAbonnementsModule` + marqueur de revenu annulé.
- **[P2] (réouverture de v8pj #6)** — Aucun rate-limit ni borne de corps sur un endpoint **public** : `proxy.ts:21` (`CHEMINS_PUBLICS`) + `route.ts:144` lit le corps **entier avant même la présence de l'en-tête de signature** (`:143` puis `:145`) → POST anonyme peut forcer une allocation mémoire illimitée (DoS léger) avant le 400 ; grep `estLimite(` → 3 usages seulement (`auth/login`, `communaute/auth/connexion`, `brevo/reserver-envoi`), **0 sur ce chemin** ; le coût HMAC ensuite est négligeable. → Rec : borne de taille (ex. 1 Mo → 413) avant `request.text()` + `estLimite` clé IP (IP Stripe non listable → quota global uniquement).
- **[P3] (réouverture de v8pj #7 / 3ouu ; + effet c411 E5)** — `route.ts:176-181` : prolongation de page **sans garde** (`calculerExpiration(joursValiditePages())` recalculé depuis `new Date()`) → tout rejeu de `checkout.session.completed` re-prolonge la page (contrairement aux deux autres effets gardés) ; et si `PAGES_PUBLIQUES_EXPIRATION_JOURS` est absente/corrompue au moment du paiement, `calculerExpiration(null)` → `expireLe = null` **efface** l'expiration au lieu de prolonger (`expiration-pages.ts:14-15`). → Rec : garde de non-régression (`expireLe` existante ≤ calculé) et n'écrire que si `joursValiditePages() !== null`.
- **[P3] (réouverture de 4035 P3-4 / 3ouu P3-1 ; croisement c411 E1, 4b17 P1-B)** — `route.ts:125-128` : `joursValiditePages()` = `valeur ? Number(valeur) : null` **sans `Number.isFinite`** → env corrompue → `NaN` → `expiration-pages.ts:15` `.toISOString()` sur `Date` invalide → `RangeError` → **500 sur chaque rejeu** d'un `checkout.session.completed` ayant un `pagePubliqueId` (boucle de rejeu, amplifie P2-2). 3ᵉ copie de l'helper (`pages-publiques/route.ts:24`, `renouveler/route.ts:9`). → Rec : `Number.isFinite(jours) && jours >= 0`, helper unique partagé.
- **[P3] (réouverture de 3ouu P3-2 / 4035 P3-2)** — `route.ts:174, 196, 202` : métadonnées Stripe (`pagePubliqueId`, `cotisationId`, `commandeModuleId`) utilisées telles quelles en clé `eq()` → **pas d'injection** (Drizzle paramètre) mais uuid malformé → erreur PG `22P02` **non couverte** (`erreurs-postgres.ts:17-18` ne gère que 23503/23505) → 500 non-JSON **en boucle de rejeu**. → Rec : `z.string().uuid().safeParse()` sur chaque métadonnée avant usage (schémas zod disponibles), ou skip propre (200 loggé) si invalide.
- **[P3] (réouverture de 4035 P3-1 / 3ouu P3-3)** — `route.ts:135-141` : le 500 fail-closed expose le **nom exact** de la variable `STRIPE_WEBHOOK_SECRET` sur une route publique (divulgation de configuration ; AGENTS.md attend une dégradation discrète). Fail-closed lui-même **correct** (aucune voie d'ouverture). → Rec : message générique + log serveur ; documenter dans `.env.example` que l'absence de secret = 500 permanent → désactivation d'endpoint côté Stripe après ~3 jours.
- **[P3] (réouverture de 3ouu P3-4)** — **0 test** pour cette route (`src/app/api/stripe/**` : aucun `.test.ts` ; grep `stripe` dans les tests → 0) : les 3 comportements critiques (garde `ne(statut,"payee")`, garde `isNull(datePaiement)`, non-doublon des revenus) sont structurellement invérifiables — logique 100 % inline avec appels DB, non extractible en fonction pure (contrairement au pattern AGENTS « logique testable dans `src/lib/` »). Un test de rejeu aurait rendu le P1-1 visible immédiatement. → Rec : extraire la décision d'idempotence (type d'événement + état → effet) dans `src/lib/` et tester avec stubs.
- **[P3] (réouverture de v8pj #8)** — **Zéro journalisation** sur les 231 lignes (aucun `console.*`, aucun logger) : pas de fuite (conforme) mais **aucun audit trail monétaire** — ni événement reçu/rejeté, ni échec de signature, ni erreur DB (le `catch :159-169` ne consigne rien) → un écart comptable (P1-1) est indétectable côté applicatif. → Rec : log structuré minimal (`event.id`, `event.type`, issue) sans montant/PII/secret.
- **[P3] (réouverture de 3ouu P3-5)** — `route.ts:18, 103-105` : `PART_AUTEUR_POURCENT_DEFAUT = 70` en dur (source = commentaire D4, ni DB ni config) et `montantBrutCentimes = prixUnitaireCentimes` **sans quantité** (`lignesCommandeModules` n'a pas de colonne quantité aujourd'hui, `schema.ts:385-394` → pas de perte actuelle, divergence silencieuse le jour où elle existera). → Rec : documenter D4 comme référence unique ou paramétrer.
- **[INFO]** Idempotence partielle correcte : commande (`:38-48`), cotisation (`:191-200`), abonnements (`:67-75`) — **3 effets sur 4 gardés** ; seul l'insert comptable (P1-1) et la prolongation de page (P3) sont sans garde. Double livraison du même `invoice.paid` séquentielle → doublons ; concurrente → les deux passes le `select` (`:83-88`) et insèrent (TOCTOU sans transaction).
- **[INFO]** Authentification : fail-closed intégral — sans `STRIPE_WEBHOOK_SECRET` **et** sans `STRIPE_SECRET_KEY`, la route ne laisse **jamais** passer un événement (`:136-141`, `:166-169`) ; signature vérifiée en local (HMAC constant-time côté SDK, tolérance 300 s) ; corps brut jamais re-parsé ; aucun stack/secret dans les réponses.
- **[INFO]** Exposition : 100 % requêtes Drizzle paramétrées (aucun SQL brut, aucune sortie HTML) ; **aucun montant ni devise lu du payload** (calculs depuis les lignes de commande en DB `:53, :91-105`) → falsification impossible via le corps de l'événement ; seules les métadonnées d'identifiants circulent (P3-3).
- **[INFO]** Méthodes : seul `POST` exporté → 405 automatique sur GET/PUT/PATCH/DELETE ; pas de `GET` à borné ; `verifierDroit`/MATRICE inapplicables par conception (route S2S, exemption documentée `proxy.ts:20-21`, commentaire `:130-133`), 0 scope API publique concerné.
- **[INFO]** Environnement : `STRIPE_WEBHOOK_SECRET` présente dans `docker-compose.prod.yml:28` et `.env.example:75`, **absente de `docker-compose.yml` (dev) et de `infra/`** → dev = 500 fail-closed permanent (dégradation attendue mais non documentée, cf. P3-4) ; `src/lib/stripe.ts` (lu, non audité — lock 4035 lib) : lazy conforme AGENTS, mais `new Stripe(cle)` **sans `apiVersion` épinglé** (4035 P2-1, hors périmètre ici) et `constructEvent` couplée à `STRIPE_SECRET_KEY` (le `throw` `:16` est bien absorbé par le `try` de la route).
- **[INFO]** `invoice.parent?.subscription_details?.subscription` (`:218`) : forme dépendante de la version de l'endpoint webhook côté Stripe — l'épinglage dans `stripe.ts` n'y changerait rien (correction 4035 `:141`) ; symptôme = `invoice.paid` no-op silencieux sur compte ancien → lire les deux formes (`invoice.subscription`) en défense.
- **[INFO]** État : **aucun correctif depuis les 3 audits du 2026-12-30** (dernier commit `6c8b8ca` du 2026-12-29, working tree propre sur ce fichier) → tous les constats ci-dessus sont réouverts à l'identique ; `docs/etat-courant.md:76` (« ne pas retoucher sans nouveau besoin ») ne couvre que le fix signature/gards, **pas** le P1-1.

---

## Chiffres exacts (global)

- **Routes du périmètre : 1/1 auditées** (`src/app/api/stripe/webhook/route.ts`, POST unique, 231 lignes ; 0 route exclue — 0 lock ≠ libéré ne couvre `src/app/api/stripe/**`, re-scan final des **92** `docs/lock-*.md`).
- **Locks vérifiés** : 3/3 signalés LIBÉRÉs = **réellement libérés** (`3ouu-stripe-webhook:10`, `4035-stripe-webhook:9`, `4035-stripe-lib:9`) ; `docs/coord-audit-stripe-20261230.md` **absent** au démarrage → aucun STOP.
- **Bilan : 1 P1 / 5 P2 / 7 P3 / 7 INFO = 20 constats.**
  - **P1 (1)** : revenus auteurs non idempotents — rejeu `invoice.paid` = lignes comptables dupliquées, double versement part 70 % (aucune contrainte ni dédup `event.id`).
  - **P2 (5)** : démarrage d'abonnement non transactionnel non réparable (TOCTOU garde/écriture) ; écritures sans try/catch → 500 non-JSON + boucle de rejeu amplificatrice ; `invoice.paid` avant `checkout` → revenu 1er mois perdu silencieusement ; `payment_status` ignoré + refus/remboursements/subscription.updated non traités ; 0 rate-limit + corps non borné lu avant contrôle de signature.
  - **P3 (7)** : rejeu re-prolonge la page (+ effacement si env absente) ; `joursValiditePages` NaN → 500 en boucle (3ᵉ copie) ; métadonnées uuid non validées → `22P02` → 500 en boucle ; nom de variable d'env dans le 500 ; **0 test** ; **0 journalisation** ; part 70 % en dur / calcul sans quantité.
  - **INFO (7)** : 3 effets sur 4 idempotents (gards `ne(statut)`/`isNull`/`onConflict`) ; auth fail-closed intégrale, raw body + 400 propres, 0 fuite ; 0 montant lu du payload, Drizzle 100 % paramétré ; POST seul → 405 auto, `verifierDroit` inapplicable par conception (documentée) ; env webhook absente du compose dev/infra ; `apiVersion` non épinglée + couplage `STRIPE_SECRET_KEY` (lib hors périmètre, audité 4035) ; forme `invoice.parent` versionnée + **aucun fix appliqué depuis les 3 audits du 2026-12-30** (dernier commit `6c8b8ca`).
- **Antériorité** : 4 audits précédents du même fichier (`v8pj` 2 P1/3 P2/3 P3, `4035` 1 P1/5 P2/4 P3/5 INFO, `3ouu` Audit 12 : 1 P1/4 P2/5 P3, constats 2026-12-28) + 1 fix `6c8b8ca` → **0 constat des audits 2026-12-30 corrigé en HEAD** (tous réouverts ci-dessus, non comptés en double).
- **Couverture** : signature vérifiée **1/1** en raw body avant parsing ; rate-limit **0/1** ; dédup `event.id` **0/1** ; transaction **0/1** ; try/catch post-signature **0/1** ; tests **0/1**.
