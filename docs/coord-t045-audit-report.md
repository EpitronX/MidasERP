# Rapport d'audit P1 lecture seule — T-045 (repli sûr vague 3)

- **Tâche** : T-045 — « Corriger le remboursement cosmétique » (GO tranché : _corriger_, `docs/master-directives.md:9`, `docs/coord-tasks.md:125`)
- **Mode** : AUDIT P1 LECTURE SEULE — **aucun fichier de code modifié, aucune commande git/npm, aucune question posée**
- **Lock** : `docs/lock-t045-audit-ses_d37d292ebffeAOQ2qGJe2158Zv.md`
- **Horodatage** : 2026-12-30T19:23:17+01:00 (création lock 19:19 approx., rapport 19:25 approx.)
- **Auditeur** : sous-agent reconnaissance (`ses_d37d292ebffeAOQ2qGJe2158Zv`)

## 0. Écart de périmètre (INFO-1, à lire avant tout)

Le chemin déclaré dans la tâche **n'existe pas** : `src/app/api/store/panier/rembourser/route.ts` (dossier `src/app/api/store/panier/` = `commander/route.ts` uniquement). La **seule** route de remboursement du projet est :

> `src/app/api/store/commandes/[id]/rembourser/route.ts` (69 lignes) — c'est elle qui est auditée ici.

Cet écart de nommage est déjà connu (`docs/coord-coord-20261229-233403-do0t-report.md:615` : « chemin fantôme ») et le lock préexistant `docs/lock-t045.md` porte **le même chemin fantôme** (voir INFO-2).

## 1. Synthèse des constats

| Sévérité | Nb    | Identifiants     |
| -------- | ----- | ---------------- |
| **P1**   | **3** | P1-1, P1-2, P1-3 |
| **P2**   | **6** | P2-1 … P2-6      |
| **P3**   | **4** | P3-1 … P3-4      |
| **INFO** | **6** | INFO-1 … INFO-6  |

---

## 2. Constats P1

### P1-1 — Remboursement cosmétique : zéro appel `stripe.refunds` — **CONFIRMÉ**

- **Localisation** : `src/app/api/store/commandes/[id]/rembourser/route.ts:58-66`
- **Constat** : le POST ne fait que `.set({ statut: "remboursee" })` sur `commandes_modules`. La route n'importe ni `src/lib/stripe.ts` ni aucun SDK Stripe.
  - Grep `refunds` dans tout `src/` : **0 occurrence** hors `route.test.ts` (les seules autres occurrences de « rembourse » sont `src/db/schema.ts:291` (enum) et la route elle-même).
  - `src/lib/stripe.ts:8-21` (`stripeConfigure()` / `obtenirStripe()`) **jamais appelé** ici (alors que `panier/commander/route.ts:11,34` et `cotisations/[id]/paiement/route.ts:6,22` les utilisent).
  - `commandesModules.stripeSessionId` / `stripeSubscriptionId` (`src/db/schema.ts:375-380`) ne sont même pas lus par la route (SELECT limité à `id, clientId, statut, montantTotalCentimes`, lignes 27-32).
- **Impact** : l'état « remboursée » est affiché alors qu'**aucun euro n'a été rendu** ; comptabilité et litige client. Conforme au constat source **P1-D02 / synthèse C02** (`docs/synthese-p1-2026-12-30.md:74`).
- **Réponse à la question de la tâche** : **OUI, la route simule un remboursement sans appel `stripe.refunds` réel.**

### P1-2 — Désactivation d'abonnement absente — **CONFIRMÉ (absente)**

- **Localisation** : `route.ts:58-66` (aucune autre ligne concernée) vs `src/db/schema.ts:399-419` (`abonnements_modules.actif`, `dateFin`)
- **Constat** : aucun des trois effets d'un remboursement n'existe :
  1. pas d'appel `stripe.subscriptions.cancel` (abonnement récurrent D5, `commandesModules.stripeSubscriptionId`, `src/db/schema.ts:380`) ;
  2. pas d'`UPDATE abonnements_modules` (`actif = false`, `dateFin`) — la route ne mentionne même pas la table ;
  3. pas de révocation d'accès : `executer` / `activer` / `mes-abonnements` ne testent que `abonnementsModules.actif = true`.
     Le seul code du projet qui pose `actif = false` est le webhook Stripe sur `customer.subscription.deleted` (`src/app/api/stripe/webhook/route.ts`, cf. `docs/coord-20261230-004111-3ouu-report.md:71`).
- **Impact** : client **remboursé mais toujours abonné et toujours facturé** (litige + trésorerie) ; côté local, accès payant conservé indéfiniment.
- **Réponse à la question de la tâche** : **NON, aucune désactivation d'abonnement n'est présente.**

### P1-3 — Suite de tests en contradiction avec l'implémentation → `npm test` rouge — **CONFIRMÉ (constat statique)**

- **Localisation** : `src/app/api/store/commandes/[id]/rembourser/route.test.ts` (424 lignes) **vs** `route.ts`
- **Constat** : le test codifie le comportement attendu par T-045 alors que la route ne l'implémente pas. Branches sans équivalent dans `route.ts` :
  - `400 "Corps JSON invalide"` — `route.test.ts:162-172` (la route ne lit **jamais** `request.json()`) ;
  - `503 STRIPE_SECRET_KEY absente` — `route.test.ts:175-188` (aucun `stripeConfigure()`) ;
  - `409 déjà remboursée` / `409 sans trace de paiement Stripe` — `route.test.ts:191-208, 225-241` ;
  - `refunds.create({payment_intent}, {idempotencyKey: "remboursement-commande-<id>"})` — `route.test.ts:278-281, 330-333` ;
  - `subscriptions.cancel` + `UPDATE abonnements_modules SET actif=false` — `route.test.ts:335-345` ;
  - `502` sur échec `refunds.create` / échec de résiliation — `route.test.ts:349-368, 394-423` ;
  - `409` sur course (UPDATE atomique sans ligne) — `route.test.ts:370-392` ;
  - `404` sur id non-UUID **sans interroger la base** — `route.test.ts:152-160`.
- **Méthode** : constat **statique** (aucune commande npm exécutée, conformément à la consigne). Certitude élevée : dès le premier test à branche Stripe/JSON (`route.test.ts:162`), l'absence de lecture du corps et l'absence d'appels Stripe font échouer l'assertion.
- **Impact** : la CI (`npm run lint` → `npm test` → `npm run build`) est **bloquée tant que le fix n'est pas posé** ; le fichier de test sert en pratique de **spécification de fix** (voir INFO-5).

---

## 3. Constats P2

### P2-1 — Contrôle d'appartenance inopérant **et** contradictoire avec le RBAC staff

- `route.ts:44` : `if (commande.clientId !== session.userId)`.
- `commandesModules.clientId` référence **`clients.id`** (`src/db/schema.ts:369-371`, table registre) alors que `session.userId` provient du login sur **`utilisateurs`** (`src/lib/autorisation.ts:281-284` → `verifierJetonSession`) : deux espaces d'UUID disjoints → **403 systématique, route morte** (fail-closed : pas de fuite, mais c'est un bug, pas une garantie).
- Deuxième défaut, indépendant : `route.ts:14` ouvre `commandes:ecriture` au **staff** (MATRICE `src/lib/autorisation.ts:85-89` : administrateur, gestionnaire) puis la ligne 44 n'accepte que le **propriétaire** → même avec les UUID alignés, un gestionnaire ne pourrait rembourser que « ses » commandes, cas d'usage exact interdit. Les deux contrôles s'annulent.
- Arbitrages ouverts : `docs/conflits.md:150-151` (#139 « staff only : supprimer lignes 44-49, MATRICE suffit », #140 « fix groupé avec paiement ? »).

### P2-2 — Aucune validation du corps

- `route.ts:10-69` : la route ne lit **jamais** `request.json()` et n'importe aucun schéma zod de `src/lib/validation.ts`.
- Convention non respectée : helper `validerCorps` (`src/lib/validation.ts:739-751`) ; routes voisines conformes : `commandes/[id]/route.ts:82-88`, `commandes/[id]/paiement/route.ts:27-30`.
- Test attendu : `route.test.ts:162-172` (400 `{error:"Corps JSON invalide"}`).

### P2-3 — Paramètre `id` non validé → 500 au lieu de 404

- `route.ts:19,34` : `id` brute passée à `eq()` ; un id non-UUID provoque une erreur Postgres (`invalid input syntax for type uuid`) **non interceptée** → 500 générique. Pas d'injection (drizzle paramètre la valeur), mais code d'erreur faux.
- Test attendu : `route.test.ts:152-160` (404, sans appel base).

### P2-4 — Aucune gestion d'erreur Stripe / aucun repli 503

- `stripeConfigure()` (`src/lib/stripe.ts:8-10`) jamais appelé ; aucun `try/catch` autour d'un appel tiers. Pattern de référence : `panier/commander/route.ts:34` et `cotisations/[id]/paiement/route.ts:22` (`if (!stripeConfigure()) … 503`).
- En l'état c'est la **conséquence directe de P1-1** (pas de code Stripe du tout) : dès que le fix sera posé, un échec Stripe non protégé dégénérerait en 500 au lieu d'un 502/503 lisible (attendus `route.test.ts:175-188, 349-368, 394-423`).

### P2-5 — Pas d'écriture auditée sur une transition financière

- `route.ts:58-66` : `db.update(...)` nu, sans transaction ni `consignerAudit` (`src/lib/audit.ts:24`, invoqué par `src/lib/ecriture-auditee.ts:43,107,158`).
- `commandesModules` n'a pas de colonne `version` (commentaire `commandes/[id]/route.ts:103-104`) → `modifierAvecAudit` inapplicable tel quel, mais **transaction `db` + `consignerAudit`** reste possible.
- Exigence tracée : UAT-041 exige « `audit_log` complet » après un remboursement (`docs/coord-20261230-013937-LxHq-t018-uat.md:120`).

### P2-6 — Idempotence / atomicité faibles

- `route.ts:51` (SELECT garde `statut === "payee"`) puis `route.ts:58-61` (`UPDATE … WHERE id = …` **sans** garde `ne(statut, "payee")`) : deux requêtes concurrentes passent toutes les deux la garde (TOCTOU). La route voisine webhook utilise la garde atomique (`src/app/api/stripe/webhook/route.ts`, transition `ne(statut,…)` — cf. `docs/coord-20261230-004111-3ouu-report.md:16`).
- Aucune clé d'idempotence Stripe (à venir : `idempotencyKey: remboursement-commande-<id>`, attendu `route.test.ts:280,332`).
- Conséquence aujourd'hui : double transition possible (même état final) ; **conséquence après fix P1-1** : double remboursement réel si la garde n'est pas rendue atomique → cet constat doit être corrigé **dans le même lot** que P1-1.

---

## 4. Constats P3

| ID       | Fichier:ligne          | Constat                                                                                                                                                                                                                 |
| -------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P3-1** | `route.ts:21-24`       | Re-vérification de session **inatteignable** après `verifierDroit` (qui renvoie déjà 401, `src/lib/autorisation.ts:291-295`) : code mort, inoffensif.                                                                   |
| **P3-2** | `route.ts:58,68`       | Si la ligne disparaît entre SELECT et UPDATE, `miseAJour` est `undefined` → `NextResponse.json(undefined)` = **200 sans corps** au lieu de 409/404.                                                                     |
| **P3-3** | `route.ts:31,65`       | `montantTotalCentimes` lu et retourné mais **jamais contrôlé ni journalisé** : aucun montant n'est passé à Stripe, aucun rapprochement.                                                                                 |
| **P3-4** | `route.ts:27-32,62-66` | SELECT/`returning()` restreints : ni `stripeSessionId`, ni `stripeSubscriptionId`, ni `payeeLe` — la route ne dispose d'**aucune preuve de paiement** pour justifier qu'un remboursement est possible (racine de P1-1). |

---

## 5. Constats INFO

| ID         | Référence                                             | Contenu                                                                                                                                                                                                                                                                                                                 |
| ---------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **INFO-1** | tâche T-045 vs `src/app/api/store/panier/`            | Chemin cible **fantôme** ; vraie route = `src/app/api/store/commandes/[id]/rembourser/route.ts` (déjà signalé `do0t-report.md:615`).                                                                                                                                                                                    |
| **INFO-2** | `docs/lock-t045.md`                                   | **Lock concurrent** : id `coord-20261230-135708-9swh`, statut `locké`, horodatage 2026-12-30T19:14:37+01:00, même chemin fantôme, tâche T-045 (fix, pas audit). → **Conflit de lock à arbitrer par COORD1** : mon lock (`lock-t045-audit-ses_…`) ne couvre que l'audit lecture seule.                                   |
| **INFO-3** | `docs/synthese-p1-2026-12-30.md:65` vs `:74`          | Écart d'ID : la tâche cite « P1-C02 », or **P1-C02 = tracking OpenReplay sans consentement (RGPD)** ; le remboursement cosmétique est **P1-D02** (source : synthèse **C02**). À corriger dans `coord-tasks.md` pour éviter une mauvaise traçabilité.                                                                    |
| **INFO-4** | grep `rembourse` dans `src/**/*.{ts,tsx}`             | **0 appelant front** identifié (route, schema, test uniquement) — cohérent avec `3ouu-report.md:116` et `k7f2-report.md:102`. L'endpoint reste exposé.                                                                                                                                                                  |
| **INFO-5** | `route.test.ts:244-248, 276-283, 338-345`             | Le fichier de test **existe déjà** et documente l'arbitrage T-045 (« Arbitrage RBAC T-045 », « un rejeu ne rembourse jamais 2× », « sans cela, un client remboursé garderait son accès payant ») : c'est la spécification à satisfaire, **à ne pas réécrire**.                                                          |
| **INFO-6** | `docs/coord-coord-20261229-233403-do0t-report.md:589` | Un état **intermédiaire avec du code Stripe** de ce fichier a existé (3 erreurs TS2339 « payment_intent » lignes 59-61, tsc/build rouges) ; l'état courant est revenu au remboursement cosmétique → tentative de fix revertée ou parallèle. **Vérification git à faire par COORD1** (aucune commande git exécutée ici). |

---

## 6. Réponse point par point aux questions de la tâche

| Question                                                                   | Réponse                                                                                                                                                                                                                                                        | Preuve                                                                                                    |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| La route simule-t-elle un remboursement sans appel `stripe.refunds` réel ? | **OUI (confirmé)**                                                                                                                                                                                                                                             | `route.ts:58-66` ; grep `refunds` = 0 hors test ; `src/lib/stripe.ts` non importé                         |
| Désactivation d'abonnement présente ?                                      | **NON (absente)**                                                                                                                                                                                                                                              | aucun `subscriptions.cancel`, aucun `UPDATE abonnements_modules` (`schema.ts:399-419`)                    |
| RBAC fail-closed (`verifierDroit`)?                                        | **OUI (conforme)** — appelé **en premier**, `route.ts:14-17` ; MATRICE deny-by-default `src/lib/autorisation.ts:12,277-279,286-302` ; clé `commandes` présente `:85-89` (admin/gestionnaire `ecriture`, pilotage `lecture` seul) — **mais** contredit par P2-1 |                                                                                                           |
| Gestion des erreurs / erreurs Stripe ?                                     | **ABSENTE**                                                                                                                                                                                                                                                    | aucun try/catch, aucun `stripeConfigure()` → 503, aucun 502 (P2-4)                                        |
| Idempotence ?                                                              | **INSUFFISANTE**                                                                                                                                                                                                                                               | garde SELECT/UPDATE non atomique, pas de garde `ne(statut,"payee")`, pas de clé idempotence Stripe (P2-6) |
| Validation du corps ?                                                      | **ABSENTE**                                                                                                                                                                                                                                                    | aucune lecture du corps, aucun schéma zod (P2-2)                                                          |

---

## 7. Verdict

> **P1-C02 / P1-D02 : CONFIRMÉ.** La route `POST /api/store/commandes/[id]/rembourser` produit un **remboursement purement cosmétique** : elle bascule `commandes_modules.statut` en `remboursee` sans rembourser un centime (0 `stripe.refunds`), sans résilier l'abonnement Stripe récurrent, sans désactiver `abonnements_modules` (le client remboursé garde l'accès **et** continue d'être facturé). Le RBAC est bien fail-closed (`verifierDroit` en tête, MATRICE deny-by-default), **mais** le contrôle d'appartenance `route.ts:44` compare `clients.id` à `utilisateurs.id` → 403 systématique (route morte) et contredit l'usage staff. Idempotence, validation du corps et gestion d'erreur Stripe sont absentes. La suite `route.test.ts` (424 lignes) attend exactement le comportement du fix → **`npm test` est rouge en l'état**.
>
> **Décompte : 3 P1 / 6 P2 / 4 P3 / 6 INFO.**

**Aucune ligne de code modifiée par cet audit.**

---

## 8. Recommandations de fix (sans code, à arbitrer par COORD1)

1. **Arbitrage préalable unique** sur le modèle d'identité (`docs/conflits.md:150-151` #139/#140, Q6 `9swh-report.md:110`) : **(A) staff only** — retirer `route.ts:44-49` et s'appuyer sur `verifierDroit` + audit (recommandé, conforme à l'objectif « un gestionnaire rembourse la commande d'un client ») ; (B) sessions tenants (mécanisme inexistant) ; (C) désactiver la route.
   ⚠️ **Ordre imposé** : corriger P2-1 (403) **sans** traiter P1-1/P1-2 rend la route à la fois utilisable et fausse (déjà signalé `3ouu-report.md:257`, `synthese-p1…:74`). Les deux doivent partir dans le **même commit**.
2. **Fix technique dans l'ordre** : (a) `stripeConfigure()` → 503 si clé absente (dégradation propre, cf. AGENTS.md) ; (b) lecture `stripeSessionId`/`stripeSubscriptionId` + résolution du paiement (`checkout.sessions.retrieve`, et `invoicePayments.list` pour l'abonnement D5) ; (c) `refunds.create({payment_intent}, {idempotencyKey: "remboursement-commande-<id>"})` ; (d) `subscriptions.cancel` + `UPDATE abonnements_modules SET actif=false, dateFin` ; (e) garde atomique `eq(statut,"payee")` sur l'UPDATE + transaction `consignerAudit` ; (f) validation zod du corps + `z.string().uuid()` sur le paramètre ; (g) codes 502 (échec Stripe, statut inchangé) / 409 (déjà remboursée, course) / 404 (id invalide).
3. **Tester contre le fichier existant** : `route.test.ts` est la spécification — le fix doit le faire passer **sans le modifier** (si un écart de spec apparaît, remonter à COORD1 plutôt que d'affaiblir un test).
4. **QA obligatoire (R6/R9)** : `npm.cmd run lint` → `npm.cmd test` → `npx.cmd tsc --noEmit` → `npm.cmd build`. Tenir compte d'INFO-6 (état intermédiaire Stripe signalé en échec tsc) : vérifier l'historique git du fichier avant d'écrire le fix.
5. **Périmètre groupé à arbitrer** : `paiement/route.ts:51` partage le même bug d'identité (P1-D02 voisin `synthese…:73`) — fix groupé recommandé (S4, `conflits.md:186`) pour éviter deux modèles d'identité concurrents dans la même famille.
