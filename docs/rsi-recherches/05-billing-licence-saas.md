# 05 — Billing / Licence SaaS

## 1. Sources

- Webhooks = source de vérité unique état abonnement (softcare vercel + designrevision + vertexstack)
- Événements obligatoires Stripe
- JAMAIS d'accès depuis redirect success — attendre webhook (raithub)
- Entitlements LUS dans TA DB (mirrorée par webhooks), jamais appel Stripe à la requête
- Proration : preview Stripe natif avant confirmation changement plan
- Dunning day 1 : Smart Retries Stripe + séquence 3 emails J1/J3/J7 ou J1/J4/J7
- Customer Portal self-service
- Reconciliation nightly contre API Stripe
- Idempotency keys sur tout POST Stripe, metadata partout

## 2. Findings clés

- **Webhooks = source de vérité unique** : vérifier signatures, handler IDEMPOTENT keyed par event ID (stocker event IDs traités ≥30 jours — livraison at-least-once = piège double charge), logger échecs, retry.
- **Événements obligatoires** : `customer.subscription.updated` (tout changement), `invoice.paid` (accordé/prolongé), `invoice.payment_failed` (dunning + dégradation après N jours), `customer.subscription.deleted` (révoquer à `current_period_end`), `trial_will_end`.
- **JAMAIS d'accès accordé depuis redirect success** — attendre webhook (raithub). Entitlements LUS dans TA DB (mirrorée par webhooks), jamais appelés Stripe à la requête ; persister `current_period_end` ; c'est LUI qui gate l'accès (vertexstack).
- **Proration** : « là que la plupart des billing systems cassent » → utiliser la proration native Stripe + TOUJOURS previewer les montants avant confirmation de changement de plan (designrevision).
- **Dunning day 1** : Smart Retries Stripe (+10-15 %, ML) + séquence 3 emails (J1/J4/J7 ou J1/J3/J7) avec lien portal ; récupère 20-40 % du revenu sinon churné ; churn involontaire = 5-10 % revenu mensuel sans dunning (consumoteca).
- **Customer Portal** (self-service upgrades/downgrades/cards/cancel — réduit tickets support).
- **Reconciliation NIGHTLY** contre l'API Stripe (détection dérive — vertexstack).
- **Idempotency keys** sur tout POST Stripe ; metadata partout.

## 3. Application à MidasERP

### Store abonnements récurrents DÉJÀ câblé : `src/app/api/stripe/webhook/route.ts`
- **Webhooks traités** (lignes 173-279) :
  - `checkout.session.completed` (lignes 173-259) : pages publiques, cotisations, billetterie vitrine, dons, **commandes modules store** (ligne 251-258)
  - `invoice.paid` (lignes 265-271) : `enregistrerRevenuFacture()` — revenus auteurs modules communautaires
  - `customer.subscription.deleted` (lignes 274-277) : `resilierAbonnementsModule()` — désactive abonnements modules
- **Idempotence** : `ne(commandesModules.statut, "payee")` ligne 45, `isNull(cotisations.datePaiement)` ligne 198, `payment_status === "paid"` lignes 216-217/239-240
- **Signature vérifiée** : `obtenirStripe().webhooks.constructEvent()` lignes 155-159
- **Proration native Stripe** : **NON UTILISÉE** — logique prorata maison dans `src/app/api/abonnements/[id]/route.ts:115` (TODO: « créer écriture comptable / facture d'avoir ou de complément (prorata) »)

### Abonnements registre central : `src/db/schema.ts`
- `abonnements` table (lignes 130-147) : `clientId`, `palier`, `cycleFacturation`, `statut` (essai/actif/expiré/annulé), `dateDebut`, `dateFin`, `miseAJourAutomatique`, `plafondTicketsSavNegocie` (Custom)
- `paliersTarifs` (lignes 80-98) : prix mensuel/annuel par type structure, plafonds Brevo/tickets SAV
- `optionsAbonnement` (lignes 158-171) : portfolio_vitrine à 10€/mois, suivi facturation éditeur

### Gaps critiques vs recherche
| Pratique recherche | État MidasERP | Priorité |
|-------------------|---------------|----------|
| Webhooks source vérité unique | **IMPLÉMENTÉ** ✓ (checkout.completed, invoice.paid, subscription.deleted) | — |
| `customer.subscription.updated` | **MANQUANT** (changement plan, quantité, trial_end) | **P1** |
| `invoice.payment_failed` → dunning | **MANQUANT** (pas de dunning, pas d'emails J1/J3/J7) | **P1** |
| `trial_will_end` | **MANQUANT** | **P2** |
| Proration native Stripe + preview | **PRORATA MAISON** (TODO route.ts:115) → risque « la plupart cassent » | **P1** |
| Customer Portal self-service | **ABSENT** | **P2** |
| Reconciliation nightly Stripe | **ABSENTE** | **P2** |
| `current_period_end` persisté + gate accès | Partiel (`abonnements.dateFin`) mais pas gating automatique | **P2** |
| Idempotency keys sur POST Stripe | Partiel (webhook idempotent, pas sur créations Checkout) | **P2** |
| Metadata partout | Partiel (session.metadata utilisé) | **P3** |

### QCM #1 (opérateur) — Renouvellement abonnements
- Scopé à « cron + réactivation SANS refonte Stripe Subscription »
- Recherche positionne : **proration native Stripe** (notre lib prorata maison = risque) → aligner sur preview Stripe
- Dunning (`invoice.payment_failed` → emails J1/J3/J7) — **MANQUANT**
- Portal self-service — **MANQUANT**
- Reconciliation nightly — **MANQUANTE**

### Candidats backlog post-démo (documentés `docs/master-directives.md`)
- T-023 : Renouvellement abonnements (cron + réactivation)
- T-024 : Dunning / relances paiement échoué
- T-100 : Customer Portal Stripe
- T-059 : Proration native Stripe
- T-061 : Reconciliation nightly
- `db:seed` non idempotent

### Preuves d'ancrage repo
- `src/app/api/stripe/webhook/route.ts:1-280` — handler webhooks complet
- `src/app/api/stripe/webhook/route.ts:173-259` — checkout.session.completed (5 types paiement)
- `src/app/api/stripe/webhook/route.ts:265-271` — invoice.paid → enregistrerRevenuFacture
- `src/app/api/stripe/webhook/route.ts:274-277` — subscription.deleted → resilierAbonnementsModule
- `src/app/api/abonnements/[id]/route.ts:115` — TODO prorata maison
- `src/db/schema.ts:130-147` — table abonnements registre
- `src/db/schema.ts:80-98` — paliersTarifs avec prix/plafonds
- `src/db/schema.ts:158-171` — optionsAbonnement (portfolio_vitrine)
- `src/lib/billetterie-anti-surreservation.ts` — réservation atomique SELECT FOR UPDATE
- `src/lib/expiration-pages.ts` — calculerExpiration pour pages publiques

## 4. Critères/Actions recommandés pour les RSI futures

1. **Ajouter handler `customer.subscription.updated`** : détecter changement `plan`, `quantity`, `trial_end`, `cancel_at_period_end` → mettre à jour `abonnements.palier`, `cycleFacturation`, `statut`, `dateFin` en conséquence
2. **Implémenter `invoice.payment_failed` → dunning** :
   - Activer Smart Retries Stripe (dashboard)
   - Créer `scripts/dunning-emails.ts` (cron quotidien) : séquence 3 emails J1/J3/J7 avec lien Customer Portal
   - Dégradation après N jours (ex. 14j) : passer `abonnements.statut = "expire"`, désactiver accès
3. **Remplacer prorata maison par proration native Stripe** :
   - Utiliser `subscription.update({ proration_behavior: "create_prorations", items: [...] })` + `preview` avant confirmation
   - Supprimer TODO `src/app/api/abonnements/[id]/route.ts:115`
4. **Activer Customer Portal** :
   - Dashboard Stripe → Settings → Billing → Customer portal → configurer
   - Ajouter route `/api/stripe/portal` générant session portal (retour URL client)
   - Lien dans emails dunning + UI abonnements
5. **Reconciliation nightly** : `scripts/reconcile-stripe.ts` (cron 3h) :
   - Lister toutes subscriptions Stripe actives → comparer `abonnements` table (statut, palier, current_period_end)
   - Logger écarts, alerter si dérive > seuil, auto-corriger si confidentiel
6. **Persister `current_period_end` + gate accès** :
   - Ajouter `currentPeriodEnd` sur `abonnements` (timestamp)
   - Middleware `verifierAbonnementActif` lit `currentPeriodEnd` vs `now()` → 403 si expiré
7. **Idempotency keys sur créations Checkout** : header `Idempotency-Key` sur `POST /api/stripe/checkout` (côté client + serveur)
8. **Metadata exhaustive** : `clientId`, `palier`, `cycleFacturation`, `source` sur toutes sessions Checkout + subscriptions