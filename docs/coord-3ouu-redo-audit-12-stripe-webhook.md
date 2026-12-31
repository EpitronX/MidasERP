# Redo audit 12 — src/app/api/stripe/webhook/route.ts

- ID coordinateur : coord-20261230-004111-3ouu
- ISO : 2026-12-30T20:28:09+01:00
- Cible : `src/app/api/stripe/webhook/route.ts` (231 lignes, audit P1 LECTURE SEULE, contexte minimal)
- Lock : `docs/lock-audit-4035-stripe-webhook.md` → **statut `libéré`** (2026-12-30T14:58:34Z) → cible abordable, aucun lock actif ne la couvre. `docs/lock-audit-4035-stripe-lib.md` (`locké`) couvre `src/lib/stripe.ts` : lu uniquement comme contexte d'import, non audité.
- Bilan : **2 P1 / 5 P2 / 5 P3**
- Divergence avec le connu : P1 connu (« revenus auteurs non idempotents = double versement ») **confirmé tel quel** ; **+1 P1 supplémentaire** (atomicité du démarrage d'abonnement) absent du connu. Audits antérieurs de référence : 4035 → 1 P1 / 5 P2 / 4 P3 / 5 INFO.

---

## P1

### P1-1 — Revenus auteurs non idempotents : rejeu `invoice.paid` = doublons comptables / double versement 70 % (CONFIRMÉ — connu)

- **Preuve code** : `route.ts` L106-112 — `db.insert(revenusAuteursModules).values({...})` **sans** `onConflictDoNothing`, sans filtre d'unicité, sans `onConflict` cible ; appelé depuis L216-223 (`invoice.paid`) via `enregistrerRevenuFacture` (L82-114).
- **Preuve schéma** : `src/db/schema.ts` L426-438 — `revenus_auteurs_modules` : PK `id uuid defaultRandom()` **seule** contrainte ; aucune colonne `invoice_id` / `event_id`, aucun `unique().on(...)`. La comment de L423-425 annonce « une ligne par facture Stripe » alors qu'**aucune facture n'est stockée** → l'unicité physique est impossible.
- **Preuve dédup absente** : grep `event_id|evenementId|dedup|dédup` sur `src/db/` → 0 occurrence webhook ; aucune table d'événements Stripe dans les 25 `pgTable` de `schema.ts`. Le corps du POST ne lit **jamais** `evenement.id` (ni `evenement.created`).
- **Impact** : tout rejeu Stripe (500 pendant le traitement, timeout réseau, double livraison) ré-insère une ligne par module auteur pour la même facture → **surcomptage du revenu brut et de la part auteur 70 %**, donc **double versement** lors des rapprochements/exports (`verse` reste `false` par défaut, mais les montants agrégés sont faussés dès la lecture).
- **Non mitigé ailleurs** : la garde `ne(statut,"payee")` (L44) ne couvre que la branche `checkout.session.completed`, pas `invoice.paid`.

### P1-2 — `demarrerAbonnementsModule` non atomique : commande `payee` + inserts abonnements hors transaction, garde `ne(statut,"payee")` rend l'échec définitif (NOUVEAU — divergence avec le connu)

- **Preuve code** : L38-48 `UPDATE commandes_modules SET statut='payee' ... WHERE ... ne(statut,'payee') RETURNING` puis, **ensuite et sans `db.transaction(`** (grep : aucune occurrence dans le fichier), boucle L58-76 d'`INSERT/UPSERT abonnements_modules`.
- **Scénario** : si un insert échoue (contrainte FK, coupure, erreur PG) après le `UPDATE` → la commande est déjà `payee`, l'exception remonte → 500 → Stripe rejeue → la garde `ne(statut,"payee")` (L44) fait retomber sur `if (!commandePayee) return;` (L48) → **les abonnements ne seront jamais créés** alors que l'abonnement Stripe continue de tourner et d'être facturé, sans aucun accès module ni trace
- **Idem** pour la boucle partielle : N-1 abonnements créés, 1 manquant, non rattrapable.
- **Remarque** : la garde elle-même est un bon réflexe anti-double-traitement (elle protège `checkout.session.completed` contre le rejeu) — c'est l'**absence de transaction englobante** (`UPDATE` + `INSERT`s + futur revenu dans la même tx) qui la transforme en piège.

---

## P2

### P2-1 — Aucune dédup `event.id` globale : tout rejeu réexécute les 3 branches ; prolongation de page publique gratuite

- L172-181 : chaque rejeu de `checkout.session.completed` recalculle `expireLe = calculerExpiration(joursValiditePages())` = `maintenant + N jours` (`src/lib/expiration-pages.ts` L10-16) → **la date d'expiration est repoussée à chaque rejeu** (greffe/prorogation non voulue).
- Contraste : la branche cotisation est correctement gardée `isNull(cotisations.datePaiement)` (L197) — bon pattern **non reproduit** sur la page publique ni sur les revenus.

### P2-2 — `payment_status` jamais vérifié sur `checkout.session.completed`

- L172-209 : aucun contrôle `session.payment_status === "paid"` (ni `session.status`). Une session Checkout **`unpaid` / `async_payment_failed`** (SEPA, virement différé, mode `setup_future_usage`) déclenche prolongation de page publique (L176-181) et **démarrage des abonnements + passage `payee`** (L207-208) **avant encaissement réel**.

### P2-3 — Exceptions métier non capturées : 500 non journalisés + rejeu illimité

- Le seul `try/catch` couvre `constructEvent` (L153-170). Tout throw ultérieur (erreur PG, `RangeError` de P2-4, uuid invalide de P2-5) propage → 500 générique sans corps ni log → Stripe rejoue en backoff jusqu'à épuisement ; **aucune idempotence ne protège les branches non gardées** (P1-1, P2-1).

### P2-4 — `Number()` sans garde : `NaN` → `RangeError` permanent

- L125-128 `joursValiditePages()` : `Number(valeur)` sans `Number.isFinite`. `PAGES_PUBLIQUES_EXPIRATION_JOURS="abc"` → `NaN` → `calculerExpiration(NaN)` → `new Date(NaN).toISOString()` **throw RangeError « Invalid time value »** (`expiration-pages.ts` L15) → **chaque** `checkout.session.completed` finit en 500. Variable d'env non validée à la lecture (contrairement à la règle « dégradation silencieuse » : ici c'est un crash, pas un repli).

### P2-5 — Métadonnées uuid injectées en SQL sans validation zod

- L174/L180 (`pagePubliqueId`), L188-197 (`cotisationId`), L202/L29 (`commandeModuleId`) : strings de `session.metadata` passées telles quelles dans `eq(colonne, valeur)` → erreur Postgres **22P02 « invalid input syntax for type uuid »** si format invalide → 500 + rejeu (voir P2-3). Aucun `z.string().uuid()` ni `validerCorps` (le corps n'est pas JSON ici, mais les métadonnées méritent le même traitement via `uuidSchema` de `src/lib/validation.ts`).

---

## P3

### P3-1 — Aucun journal d'exécution

Ni `console.*`/logger sur `evenement.id`, `evenement.type`, issue de chaque branche ; les types non gérés retournent `200 { received: true }` en silence (L230) → impossible d'auditer un rejeu, un traitement partiel ou une perte de revenu (P1-1/P1-2 indétectables a posteriori).

### P3-2 — Aucun test pour la cible

`src/app/api/stripe/webhook/route.test.ts` absent, alors que les paires existent (`brevo/reserver-envoi/route.test.ts`, `store/commandes/[id]/paiement/route.test.ts`, `webhooks/universign/route.test.ts`…). La logique métier (revenu, démarrage, résiliation) est **intégralement couplée à la route** et non extraite en fonctions pures de `src/lib/` → non testable selon le pattern du projet sans refactor.

### P3-3 — Retours silencieux = revenus/traitements perdus

- L88 `if (!commande) return;` : `stripeSubscriptionId` introuvable → **revenu non constaté, sans trace** (ex. commande purgée, erreur de correspondance).
- L101 `if (!ligne.auteurId) continue;` : comportement voulu, mais non comptabilisé ni journalisé.

### P3-4 — Dépendance à la version API Stripe sur `invoice.parent`

- L218 `invoice.parent?.subscription_details?.subscription` : champ de l'API version basil (2025+). Une facture exposée avec l'ancien champ top-level `invoice.subscription` → `stripeSubscriptionId` undefined → **aucun revenu constaté, silencieusement**. (Version fixée dans `src/lib/stripe.ts`, non audité — lock `lock-audit-4035-stripe-lib.md` = `locké`.)

### P3-5 — Ordre des événements non contrôlé

Aucune comparaison `evenement.created`, aucun séquençage : Stripe peut livrer hors ordre. Cas concret : `customer.subscription.deleted` (L225-228, `actif=false`) traité **avant** un `invoice.paid` final → constat de revenu post-résiliation (acceptable) ; et un rejeu tardif de `checkout.session.completed` **réactiverait** `abonnements_modules` via `onConflictDoUpdate set actif:true` (L67-75) — ici sauvé par la garde `ne(statut,"payee")` (L48), donc dépendant de P1-2 : la protection n'est pas structurelle.

---

## Points contrôlés conformes (INFO)

- **Signature raw-body : OK, fail-closed** — corps lu via `await request.text()` (L144, pas de JSON pré-analysé), `constructEvent` sur le brut (L154-158) ; secret absent → **500** (L136-141), signature absente → 400 (L145-150), signature invalide → 400 (L160-165), autre erreur → 500 (L166-169). Aucun chemin ne traite l'événement sans vérification.
- Chemin bien déclaré public côté proxy (`src/proxy.ts` L21 `CHEMINS_PUBLICS`), conforme à l'exception « webhook signé » ; absence de `verifierDroit` donc justifiée (auth = signature Stripe, pas de session).
- Branche cotisation idempotente (`isNull(datePaiement)` L197) et timestamp `datePaiement` en `AAAA-MM-JJ` (L193) — conforme aux conventions.
- `resilierAbonnementsModule` (L118-123) ne supprime pas l'historique de revenu — conforme à l'intention documentée.
- Erreurs JSON au format `{ error: string }` — conforme.

---

## Synthèse

| Niveau | Nb | Résumé |
|---|---|---|
| P1 | 2 | P1-1 revenus auteurs non idempotents (connu, confirmé) ; P1-2 démarrage abonnement non atomique + garde `ne(statut,"payee")` définitive (**nouveau**) |
| P2 | 5 | pas de dédup `event.id` + prolongation rejeu ; `payment_status` ignoré ; exceptions non capturées ; `Number()`→NaN→RangeError ; uuid métadonnées non validés |
| P3 | 5 | aucun journal ; aucun test ; retours silencieux ; dépendance `invoice.parent` ; ordre des événements |

**P1 ? OUI (2).**
