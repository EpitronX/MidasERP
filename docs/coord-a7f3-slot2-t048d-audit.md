# Rapport d'audit lecture seule — T-048d / P1-C01 (SLOT 2/10, Vague 1)

- **Coordonnée émettrice** : sous-agent slot 2, coordinateur `coord-20261230-194902-a7f3`
- **Mode** : **AUDIT LECTURE SEULE** — aucun fichier source modifié, aucun lock touché, aucun commit/push/changement de branche, aucun appel à l'outil `question`
- **Lock cible** : `docs/lock-t048d-paiement-preuve-e9ad.md` — **LOCKÉ** par `coord-20261230-014917-e9ad` (prise 2026-12-30T19:34:51Z) → périmètre interdit à l'écriture
- **Lock adjacent lu** : `docs/lock-audit-4035-stripe-lib.md` (`src/lib/stripe.ts`) — **locké** → lecture seule respectée
- **Horodatage ISO (UTC)** : début d'analyse **2026-12-30T20:04:00Z** · livraison du rapport **2026-12-30T20:12:00Z**
- **Branche** : `phase-2-conception-design` (vérifiée, inchangée)
- **Cible** : `src/app/api/store/commandes/[id]/paiement/route.ts` (74 lignes, tracké, propre vs HEAD)
  - `src/app/api/store/commandes/[id]/paiement/route.test.ts` (**non tracké**, 297 lignes)
- **Statut** : **AUDIT FAIT — aucun code modifié**

---

## VERDICT GLOBAL : **NON CONFORME**

**P1-C01 confirmé** : `POST /api/store/commandes/[id]/paiement` fait passer `commandes_modules.statut` de `en_attente` à `payee` (et horodate `payeeLe`) **sans la moindre preuve de paiement Stripe** — ni `stripeSessionId` lu en base, ni session Checkout interrogée, ni webhook signé, ni même le corps de la requête exploité. La seule voie conforme du projet reste le webhook signé (`/api/stripe/webhook`).

Décompte des findings de cet audit : **4 P1 · 8 P2 · 4 P3 · 4 INFO**.

---

## 1. État actuel de la route (flux ligne à ligne)

`src/app/api/store/commandes/[id]/paiement/route.ts` — export unique `POST` :

| Étape | Lignes    | Comportement                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a     | 15-18     | `verifierDroit(request, "commandes", "ecriture")` → refus 401/403 tel quel. MATRICE (`autorisation.ts:85-89`) : `administrateur` + `gestionnaire` en écriture, `pilotage` lecture seule, `mc`/`artiste`/`editeur` refusés. **Conforme** (deny-by-default).                                                                                                                                                                         |
| b     | 20        | `const { id } = await params` — **non validé UUID** (passé brut à `eq()`, `route.ts:41`).                                                                                                                                                                                                                                                                                                                                          |
| c     | 22-25     | Re-vérification `obtenirSession(request)` → 401. **Code mort** : `verifierDroit` renvoie déjà 401 sans session (`autorisation.ts:291-295`).                                                                                                                                                                                                                                                                                        |
| d     | 27-30     | `validerCorps(commandeModuleSchema, await request.json())` → 400. Trois défauts : `request.json()` **non gardé** (JSON malformé = `SyntaxError` propagée = 500) ; `commandeModuleSchema` (`validation.ts:543-549`) exige `sousDomaine` + `moduleIds`, c'est-à-dire le schéma du **panier**, pas d'une confirmation ; **`validation.donnees` n'est jamais lu** → le corps n'apporte aucune information exploitable.                 |
| e     | 32-49     | `SELECT id, clientId, statut, montantTotalCentimes, payeeLe` — **les colonnes de preuve ne sont pas lues** : `stripeSessionId` (`schema.ts:375`) et `stripeSubscriptionId` (`schema.ts:380`) sont hors SELECT. 404 si introuvable.                                                                                                                                                                                                 |
| f     | 51-56     | Garde d'appartenance `commande.clientId !== session.userId` → 403. **Inopérante** : `commandesModules.clientId` référence `clients.id` (`schema.ts:369-371`, registre) alors que `session.userId` est `utilisateurs.id` (`schema-metier.ts:48`, posé par `auth/login/route.ts:75`) — deux espaces d'UUID disjoints → **403 systématique (route morte aujourd'hui)**, et contradictoire avec l'usage staff autorisé par la MATRICE. |
| g     | 58-60     | Idempotence de lecture : 409 `Commande déjà payée` si `statut === "payee"`.                                                                                                                                                                                                                                                                                                                                                        |
| h     | **62-73** | **`UPDATE commandes_modules SET statut = "payee", payeeLe = now() WHERE id = $1`** → 200 avec la ligne. **Aucune vérification Stripe, aucun import de `@/lib/stripe`, aucune garde `AND statut <> 'payee'`, aucune transaction, aucun `consignerAudit`, `.returning()` non exploité.** C'est le constat P1-C01.                                                                                                                    |

**Constat d'ensemble** : aucun import `@/lib/stripe` dans le fichier (imports : `drizzle-orm`, `next/server`, `@/db`, `@/db/schema`, `@/lib/autorisation`, `@/lib/validation`), donc ni `stripeConfigure()`, ni `obtenirStripe()`.

---

## 2. Chemins qui atteignent `payee` (avec/sans preuve Stripe)

| #   | Chemin                                                                                  | Fichier:ligne                                                                                                                                                        | Preuve Stripe ?                                                                                                                                                                                                               | Verdict                                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `POST /api/store/commandes/[id]/paiement`                                               | `paiement/route.ts:62-71`                                                                                                                                            | **AUCUNE**                                                                                                                                                                                                                    | **NON CONFORME — P1-C01**                                                                                                                                      |
| 2   | `PATCH /api/store/commandes/[id]` avec `{ "statut": "payee" }`                          | `commandes/[id]/route.ts` (état de travail, **non commité**) `:125-171`                                                                                              | **OUI** en l'état : exige `stripeSessionId`, appelle `obtenirStripe().checkout.sessions.retrieve(...)`, contrôle `payment_status === "paid"` + rattachement `metadata.commandeModuleId === id` ou `existante.stripeSessionId` | **CONFORME mais NON COMMITÉ** → `git status` = ` M` → ne protège rien en CI                                                                                    |
| 3   | `POST /api/stripe/webhook` (`checkout.session.completed` → `demarrerAbonnementsModule`) | `stripe/webhook/route.ts:36-48`                                                                                                                                      | **OUI** : signature vérifiée `webhooks.constructEvent` (`:154`) + transition atomique `AND statut <> 'payee'` + création `abonnementsModules`                                                                                 | **CONFORME — seule source de vérité**                                                                                                                          |
| 4   | Retour client Stripe (`success_url`)                                                    | `panier/commander/route.ts:134-135` → `/store/panier?commande=en_cours`                                                                                              | sans objet                                                                                                                                                                                                                    | **Aucune bascule** : aucun code du repo ne lit `?commande=` (grep `en_cours`/`annulee` sans correspondance applicative) — le paramètre est purement cosmétique |
| 5   | Créations de commandes (toujours `en_attente`, jamais `payee`)                          | `panier/commander:93` (insert), `:142` (→ `echouee` si échec Stripe), `:149` (écrit `stripeSessionId`) ; `store/commandes:90` ; `store/modules/[slug]/commandes:179` | sans objet                                                                                                                                                                                                                    | Conforme (aucune bascule)                                                                                                                                      |
| 6   | `POST .../rembourser`                                                                   | `rembourser/route.ts:88`                                                                                                                                             | `payee` → `remboursee` (exige une trace Stripe `:182-190`, refund réel `:282`)                                                                                                                                                | Conforme (sens inverse)                                                                                                                                        |

**Réponse à la question 2 : OUI — il existe deux chemins sans preuve vérifiée :**

1. **`paiement/route.ts:64`** — chemin principal, **aucune vérification** (c'est P1-C01).
2. **`commandes/[id]/route.ts` PATCH** — historiquement sans vérification (version HEAD, commit `90164c3`, 121 lignes : `.set({ statut })` nu à `:105-109`) ; **le fix P1-D01 vient d'apparaître dans l'arbre de travail à 2026-12-30T20:06:42Z (non commité)**. En l'état de HEAD (ce que la CI teste), ce second chemin est **non conforme**.

Les deux chemins sont **indépendants** : corriger `paiement/route.ts` sans le PATCH (ou l'inverse) laisse une porte ouverte.

---

## 3. Couverture du test `paiement/route.test.ts` (non tracké)

**Exécution réelle (lecture seule)** : `npx.cmd vitest run "paiement/route.test.ts"` → **1 fichier / 10 tests — tous VERTS** (2026-12-30T20:05Z et reconfirmé 20:08Z).

### Cas couverts (10)

1. 403 sans droit d'écriture (RBAC) — aucun appel session/base.
2. 401 propagé par `verifierDroit` — aucun appel session/base.
3. 401 si `obtenirSession` renvoie `null`.
4. JSON malformé : l'exception `SyntaxError` **se propage** (« constat d'audit », le test attend explicitement un rejet — il faudra le basculer en 400 si la garde `try/catch` est ajoutée).
5. 400 si le corps viole `commandeModuleSchema` (« Sous-domaine requis »).
6. 404 commande introuvable.
7. 403 IDOR : commande d'un autre `clientId`.
8. 409 si déjà `payee` (pas de retraitement).
9. **Nominal gestionnaire : 200, commande marquée `payee`.**
10. **Nominal administrateur : 200, 1 SELECT + 1 UPDATE, `set({statut:"payee", payeeLe: Date})`.**

### Manques vis-à-vis de P1-C01 (aucun n'est couvert)

- **Aucun mock `@/lib/stripe`** (`vi.mock` ne déclare que `@/lib/autorisation` et `@/db`) → la suite est structurellement incompatible avec une route qui vérifierait Stripe.
- Pas de cas **503 `STRIPE_SECRET_KEY` absent** (`stripeConfigure()` false).
- Pas de cas **409 « Aucune session Stripe associée »** (`stripeSessionId NULL`).
- Pas de cas **402/409 « session non payée »** (`payment_status !== "paid"`).
- Pas de cas **anti-substitution** (`metadata.commandeModuleId !== id`).
- Pas de cas **erreur réseau/lecture Stripe → 502** (fail-closed).
- Pas de cas **montant divergent** (`amount_total` ≠ `montantTotalCentimes`).
- Pas de cas **transition atomique** (UPDATE `WHERE ... AND statut <> 'payee'`, `.returning()` vide → 409).
- Pas de cas **`insert(abonnementsModules)`** (livraison alignée sur le webhook) ni **`consignerAudit`**.
- **À l'inverse, les tests 9 et 10 ASSERT le passage à `payee` sans aucune interaction Stripe** → ils **figent la non-conformité P1-C01** et deviendront rouges dès que le fix arrive (sauf ajout d'un mock Stripe).

### Écart avec le lock (⚠ à trancher)

Le lock (`lock-t048d-paiement-preuve-e9ad.md:10-12`) décrit le test comme « **303 lignes — spécification du fix, à ne pas réécrire** » et l'audit précédent (`docs/coord-t048d-audit-report.md:70`) y référençait des cas Stripe aux lignes 168-302 (409 session absente, 503, 409 non payée, anti-substitution, `insert` abonnements). **Le fichier actuel fait 297 lignes, mtime 2026-12-30T19:31:42Z (antérieur de 3 minutes à la prise de lock à 19:34:51Z) et ne contient plus aucun de ces cas** : la « spécification » invoquée n'existe plus dans le working tree.

---

## 4. Helpers Stripe réutilisables (`src/lib/stripe.ts` — lock `4035` LOCKÉ, lecture seule)

Le fichier fait 21 lignes et n'exporte que :

| Export                       | Ligne             | Rôle                                                                                                                                                         |
| ---------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `stripeConfigure(): boolean` | `stripe.ts:8-10`  | `Boolean(process.env.STRIPE_SECRET_KEY)` — test de configuration, sans effet de bord                                                                         |
| `obtenirStripe(): Stripe`    | `stripe.ts:12-21` | Singleton **lazy** (lecture de `STRIPE_SECRET_KEY` au premier usage, jamais à l'évaluation du module — conforme AGENTS.md) ; **throw** si la clé est absente |

**Il n'existe aucun helper de vérification de paiement** (`verifierPaiement*`, wrapper `sessions.retrieve`, type exporté) : les voisins déduisent les types via `ReturnType<typeof obtenirStripe>[...]` (`panier/commander:114-118`).

Appels réels disponibles comme référence :

- **`checkout.sessions.retrieve`** : **une seule occurrence dans le repo**, `rembourser/route.ts:255` — enveloppée en `try/catch` → **502** en cas d'échec de lecture (`:261-268`). **Pattern réutilisable tel quel.**
- `paymentIntents.retrieve` : **jamais utilisé**.
- `webhooks.constructEvent` : `stripe/webhook/route.ts:154` (source de vérité signée).
- `stripeConfigure()` en garde 503 : `panier/commander/route.ts:34-39`, `cotisations/[id]/paiement/route.ts:22`.
- **Le PATCH voisin vient d'implémenter la vérification complète** (`commandes/[id]/route.ts:146-170`, non commité) : `sessions.retrieve` + `payment_status === "paid"` + rattachement metadata/base, fail-closed sur toute exception → **preuve de concept immédiatement réutilisable**, mais son lock (`lock-t049-commandes-payee.md`, owner `coord-20261230-154130-2783`) est un périmètre distinct.

Contrainte de périmètre : toute extraction de helper dans `src/lib/stripe.ts` exigerait de **libérer le lock `lock-audit-4035-stripe-lib.md`** (locké, owner `coord-20261230-130003-4035`) → **rester dans la route** tant que ce lock est pris.

---

## 5. Recommandation de correctif (NON APPLIQUÉE — à arbitrer par COORD1)

### 5.1 Signature proposée (fonctions pures testables, dans la route)

```ts
// Échec = aucun écriture (fail-closed). Succès = preuve exploitable
// pour horodater payeeLe ET créer l'abonnement local.
type ResultatVerification =
  | { ok: true; stripeSubscriptionId: string | null }
  | { ok: false; reponse: NextResponse };

async function verifierPreuvePaiementStripe(commande: {
  id: string;
  stripeSessionId: string | null;
  montantTotalCentimes: number;
}): Promise<ResultatVerification>;

// Transition idempotente : 0 ligne = course perdue → null (→ 409).
async function marquerPayee(
  request: NextRequest,
  commande: { id: string; statut: string; stripeSubscriptionId: string | null },
): Promise<CommandePayee | null>; // db.transaction + consignerAudit
```

### 5.2 Ordre imposé des opérations

1. `verifierDroit(request, "commandes", "ecriture")` → 401/403 (inchangé, en tête).
2. **Garde UUID** sur `id` (`/^[0-9a-f-]{36}$/i`, cf. `rembourser/route.ts:31-32,141-143`) → 404 `Commande introuvable` (évite le 500 Postgres `22P02`).
3. **Corps** : soit **ne pas le lire** (zéro entrée métier, pattern `rembourser:27-29`), soit `await request.text()` + `JSON.parse` gardé → 400 `Corps JSON invalide`. Si un schéma est maintenu : **schéma dédié**, plus `commandeModuleSchema` (qui décrit un panier).
4. `SELECT` **avec** `stripeSessionId`, `stripeSubscriptionId`, `statut`, `montantTotalCentimes`.
5. Garde d'existence → 404 ; garde d'appartenance (cf. Q5) → 403 ; `statut === "payee"` → **409** `Commande déjà payée`.
6. `stripeConfigure()` → **503** `Paiement non configuré (STRIPE_SECRET_KEY absent)` (dégradation propre AGENTS.md, cf. `panier/commander:34-39`).
7. `stripeSessionId === null` → **409** `Aucune session Stripe associée à cette commande` (voir Q4 pour le paiement manuel).
8. `try { await obtenirStripe().checkout.sessions.retrieve(stripeSessionId, { expand: ["payment_intent"] }) } catch → **502**` (lecture Stripe indisponible : **jamais** de bascule).
9. Contrôles de la session, dans l'ordre :
   - `payment_status === "paid"` sinon → **402** `Paiement Stripe non confirmé` (état **réparable** par le client : il doit payer) ;
   - `metadata.commandeModuleId === id` sinon → **409** `Session Stripe non associée à cette commande` (anti-substitution, metadata posée par `panier/commander:133`) ;
   - `amount_total === montantTotalCentimes` sinon → **409** `Montant Stripe divergent` (rapprochement, cf. P3-3) ;
   - `mode === "subscription"` → récupérer `session.subscription` → `stripeSubscriptionId`.
10. **Transition atomique dans une transaction** :
    `UPDATE commandes_modules SET statut='payee', payeeLe=now(), stripeSubscriptionId=$x WHERE id=$1 AND statut <> 'payee' RETURNING ...`
    → **0 ligne → 409** `Commande déjà traitée` (corrige TOCTOU + réactivation d'une commande `remboursee`/`echouee` + `.returning()` vide) ;
    puis `insert(abonnementsModules)` pour chaque ligne de `lignesCommandeModules` (alignement sur `stripe/webhook:50-60`, sinon « encaissement sans livraison ») ;
    puis `consignerAudit(tx, request, {...})` (exigence UAT-041).
11. Réponse 200 avec la ligne mise à jour.

### 5.3 Codes d'erreur retenus

| Code    | Cas                                                                                                                                 |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 401/403 | RBAC (`verifierDroit`) / propriété de la commande                                                                                   |
| 400     | corps malformé ou schéma invalide                                                                                                   |
| 404     | `id` non UUID ou commande inexistante (pas d'oracle)                                                                                |
| **402** | session Stripe existe mais **non payée** → le client peut payer puis relancer                                                       |
| **409** | déjà `payee` · `stripeSessionId` absent · session non rattachée à la commande · montant divergent · course concurrente sur l'UPDATE |
| **502** | échec de lecture/appel Stripe (transitoire, fail-closed)                                                                            |
| **503** | `STRIPE_SECRET_KEY` absent (dégradation propre)                                                                                     |

### 5.4 Option architecture (à trancher, cf. Q3)

- **(A) Correctif dans la route** (ci-dessus) — immédiat, aligné sur le test et sur le PATCH voisin.
- **(B) La route ne fait que LIRE** le statut Stripe (aucune écriture) ; la transition `payee` reste **exclusivement** le webhook signé. Plus sûr, mais casse le scénario manuel (Q4).
- **(C) Supprimer/désactiver la route** (0 appelant UI confirmé, cf. INFO-4).

---

## 6. Git

```text
$ git log -1 --format="%h %ad %s" -- "src/app/api/store/commandes/[id]/paiement/route.ts"
1113afa Wed Dec 30 00:31:47 2026 +0100 feat: ajoute route POST store commandes/[id]/paiement

$ git status --porcelain -- "src/app/api/store/commandes/[id]/paiement/route.ts" \
                           ".../paiement/route.test.ts"
?? src/app/api/store/commandes/[id]/paiement/route.test.ts
```

- **`route.ts`** : tracké, **propre vs HEAD** (aucune modification locale).
- **`route.test.ts`** : **`??` non tracké** → non couvert par la CI en l'état (il faut le committer avec le fix).
- **Branche** : `phase-2-conception-design` (inchangée, aucun commit, aucun push).
- Éléments constatés pendant l'audit (contexte, hors périmètre) : `commandes/[id]/route.ts` = ` M` (fix P1-D01 apparu à **20:06:42Z**), `src/app/layout.tsx` et `commandes/[id]/rembourser/route.ts` = ` M` **avec marqueurs de conflit git** à la même seconde.

---

## 7. Findings (gravité)

### P1

| ID         | Cible:ligne                                                                         | Finding                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F-P1-1** | `paiement/route.ts:62-71`                                                           | **P1-C01 CONFIRMÉ** : passage à `payee` sans aucune preuve Stripe (ni colonne de preuve lue, ni `sessions.retrieve`, ni webhook, ni corps exploité). Impact : commande marquée payée sans encaissement → revenus faux, commande **remboursable** (`rembourser:51`) sans encaissement, abonnement local jamais créé (divergence avec `stripe/webhook:50-60`).                                                            |
| **F-P1-2** | `commandes/[id]/route.ts` (HEAD `:105-109`)                                         | **Second chemin `payee` sans preuve** : le PATCH accepte `statut:"payee"` sans vérification **dans HEAD** ; le fix n'existe que dans l'arbre de travail **non commité** (20:06:42Z). En CI, la porte reste ouverte.                                                                                                                                                                                                     |
| **F-P1-3** | `paiement/route.ts:51-56`                                                           | **Contrôle d'appartenance inopérant** : `clients.id` vs `utilisateurs.id` → 403 systématique (route morte) **et** contradicts la MATRICE (`commandes:ecriture` staff). **Risque de séquence** : corriger ceci **sans** F-P1-1 transforme la route en bascule `payee` gratuite. Les deux partent dans le même commit.                                                                                                    |
| **F-P1-4** | `src/app/layout.tsx:1`, `commandes/[id]/rembourser/route.ts:15` (+ 14 autres blocs) | **Marqueurs de conflit git (`<<<<<<< local` / `>>>>>>> stash`) dans l'arbre de travail depuis 20:06:42Z** → `npm run test` **rouge** (`Test Files 1 failed \| 76 passed`, erreur de transformation vite:oxc sur `rembourser/route.ts`), `npm run build` et `npm run lint` a fortiori impactés → **CI bloquée pour tout le monde**, y compris pour livrer T-048d. Hors périmètre de l'audit, mais bloquant → **COORD1**. |

### P2

| ID         | Cible:ligne                                   | Finding                                                                                                                                                                                                                                                                                                       |
| ---------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F-P2-1** | `paiement/route.ts:58-65`                     | Transition **non atomique (TOCTOU)** : garde en lecture puis `UPDATE ... WHERE id` sans `AND statut <> 'payee'` → double traitement possible ; surtout, une commande **`remboursee` ou `echouee` repasse à `payee`** (la garde n'exclut que `payee`). Pattern correct : `stripe/webhook:38-48`.               |
| **F-P2-2** | `paiement/route.ts:27`                        | `await request.json()` **non gardé** → JSON malformé = 500 au lieu de 400 (figé comme « constat d'audit » par le test l.174-189).                                                                                                                                                                             |
| **F-P2-3** | `paiement/route.ts:27-30`                     | Schéma **inadapté et mort** : `commandeModuleSchema` = corps de panier pour une confirmation ; `validation.donnees` jamais lu → faux sentiment de contrôle.                                                                                                                                                   |
| **F-P2-4** | `paiement/route.ts` (absent)                  | Pas de `stripeConfigure()` → pas de **503** propre si `STRIPE_SECRET_KEY` absent (indispensable dès que F-P1-1 est corrigé, sinon 500).                                                                                                                                                                       |
| **F-P2-5** | `paiement/route.ts:62-71`                     | **Aucune trace d'audit** ni transaction sur une transition financière (contrairement à `rembourser:86-125` et à `creerAvecAudit` des voisins).                                                                                                                                                                |
| **F-P2-6** | `paiement/route.ts:20,41`                     | `id` **non validé UUID** → erreur Postgres `22P02` = 500 au lieu de 404.                                                                                                                                                                                                                                      |
| **F-P2-7** | `paiement/route.ts` vs `stripe/webhook:50-60` | **Encaissement sans livraison** : aucun `insert(abonnementsModules)` → commande `payee` mais module non activé, alors que le webhook crée les abonnements.                                                                                                                                                    |
| **F-P2-8** | `route.test.ts` (297 lignes)                  | La suite **fige le comportement non conforme** (tests nominaux sans aucun mock Stripe) et **contredit la « spécification du fix »** du lock (303 lignes, cas Stripe absents, mtime antérieur au lock). Sans arbitrage, le risque est un fix « vert » validé sur une base fausse — ou un fix bloqué par la CI. |

### P3

| ID         | Cible:ligne                                  | Finding                                                                                                                                                                                                                           |
| ---------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F-P3-1** | `paiement/route.ts:22-25`                    | Re-vérification de session **inatteignable** après `verifierDroit` (code mort, inoffensif — mais cause n°1 d'échec des mocks de test).                                                                                            |
| **F-P3-2** | `paiement/route.ts:41,73`                    | `and(eq(...))` sur une seule condition (superflu) ; `.returning()` non exploité → si la ligne disparaît entre SELECT et UPDATE, réponse **200 sans corps** au lieu de 409.                                                        |
| **F-P3-3** | `paiement/route.ts:37,70`                    | `montantTotalCentimes` lu/retourné mais **jamais rapproché** d'un montant Stripe.                                                                                                                                                 |
| **F-P3-4** | `paiement/route.ts:15` (vs `rembourser:133`) | `commandes:ecriture` ouvre les **deux** rôles staff, mais la ligne 51 n'accepte que « le propriétaire » : les deux contrôles s'annulent (le cas d'usage exact « un gestionnaire valide la commande d'un client » est impossible). |

### INFO

| ID         | Contenu                                                                                                                                                                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **INFO-1** | **Identifiant de tâche** : dans `docs/synthese-p1-2026-12-30.md`, `P1-C01` désigne _OpenReplay / PII_ (groupe C) ; le constat correspondant porte l'ID **P1-D01** (ligne 73, groupe D). L'audit précédent (`coord-t048d-audit-report.md` INFO-1) demande déjà la correction dans `coord-tasks.md` — **non faite à ce jour**.         |
| **INFO-2** | **0 appelant UI** : aucun `fetch("/api/store/commandes/...")` dans `src/**/*.{ts,tsx}` (seuls commentaires et tests). Endpoint exposé malgré tout.                                                                                                                                                                                   |
| **INFO-3** | **`/api/store` est dans `CHEMINS_PUBLICS`** (`proxy.ts:46-47`) : le proxy applicatif n'exige **aucune session** pour cette route ; seul le contrôle `verifierDroit` interne (existant) la protège. Conséquence : si F-P1-3 est « corrigé » en supprimant la garde de propriété, le garde-fou restant est uniquement la MATRICE RBAC. |
| **INFO-4** | **`store/modules/[slug]/commandes:86-88`** documente une commande « à encaisser ensuite via `/api/store/commandes/[id]/paiement` » — c'est-à-dire un **paiement hors Stripe**. Une vérification Stripe obligatoire rendra ces commandes **non-confirmables (409)** → arbitrage métier requis (Q4).                                   |

---

## 8. Questions pour COORD1

1. **Q1 — Identifiant** : valider la correction `P1-C01` → `P1-D01` dans `docs/coord-tasks.md` (INFO-1 ; demandé par l'audit précédent, toujours en attente).
2. **Q2 — Test** : le lock impose « `route.test.ts` (303 lignes) = spécification du fix, **à ne pas réécrire** », mais le fichier réel fait **297 lignes, ne contient plus aucun cas Stripe et passe 10/10 en figeant la non-conformité**. Faut-il **étendre** le test (ajouter les cas 503/402/409/502 + mock `@/lib/stripe`) — donc le modifier — ou la consigne « ne pas réécrire » s'entend-elle « ne pas affaiblir » uniquement ? Sans réponse, le fix ne peut ni passer ni être validé.
3. **Q3 — Arbitrage #332** : (A) corriger la route · (B) la supprimer (0 appelant UI) · (C) la désactiver ? Recommandation si elle reste : **(A)**, le PATCH voisin en est la preuve de concept.
4. **Q4 — Paiement manuel** : faut-il **exiger une preuve Stripe** au point de rendre non-confirmables les commandes hors-Stripe documentées (`modules/[slug]/commandes:86-88`, `store/commandes` POST sans `stripeSessionId`), ou prévoir une **confirmation staff tracée** (audit + note explicite, à la manière de `NOTE_REMBOURSEMENT_MANUEL` de T-045) ?
5. **Q5 — Modèle d'identité (F-P1-3)** : retirer la garde `clientId === userId` au profit du seul `verifierDroit` (**modèle staff-only déjà tranché pour `rembourser` en T-045**, `rembourser:11-18`) ou inventer un contrôle tenant ? **À faire dans le même commit que le fix**, jamais seul.
6. **Q6 — Double fix T-049** : le PATCH voisin porte désormais le fix **non commité** (20:06:42Z, lock `lock-t049-commandes-payee.md`, owner `…-2783`). Qui commit, et faut-il **extraire une fonction partagée** `verifierPreuvePaiementStripe` — ce qui demanderait de **libérer le lock `lock-audit-4035-stripe-lib.md` sur `src/lib/stripe.ts`** (sinon duplication dans les deux routes) ?
7. **Q7 — Conflits git (F-P1-4)** : qui résout les marqueurs de conflit dans `src/app/layout.tsx` et `commandes/[id]/rembourser/route.ts` (apparus 20:06:42Z, `npm test` rouge) ? Tant que c'est ouvert, **aucune livraison CI n'est possible**, y compris T-048d.
8. **Q8 — Sévérité** : confirmer le maintien en **P1** de F-P1-1 malgré l'aveuglement actuel par F-P1-3 (403 permanent) — l'audit précédent signale une requalification en P2 par `coord-audit-store-20261230.md`.

---

## 9. Méthode & conformité de l'audit

- Fichiers **lus** : `paiement/route.ts`, `paiement/route.test.ts`, `commandes/[id]/route.ts` (×2 états), `stripe/webhook/route.ts`, `panier/commander/route.ts`, `rembourser/route.ts`, `store/commandes/route.ts`, `store/modules/[slug]/commandes/route.ts`, `src/lib/stripe.ts`, `src/lib/validation.ts:543-549`, `src/lib/autorisation.ts:85-89,277-302`, `src/db/schema.ts:271-394`, `src/proxy.ts`, `scripts/test-integration.ts:88-98`, `docs/lock-t048d-paiement-preuve-e9ad.md`, `docs/lock-audit-4035-stripe-lib.md`, `docs/coord-t048d-audit-report.md`, `docs/synthese-p1-2026-12-30.md`.
- Commandes exécutées (**lecture seule**) : `git log`, `git status --porcelain`, `git rev-parse --abbrev-ref HEAD`, `npx.cmd vitest run` (1 fichier cible ×2 + 1 suite complète), `Get-Item` (mtimes), `grep`/`Select-String`.
- **Aucune écriture** hors de ce rapport : aucun fichier `src/`, aucun lock, aucun bus (`phase1-coord-log.md`, `phase1-coord-registry.md`, `coord-tasks.md`, `master-directives.md`), aucun commit, aucun push, aucun changement de branche, **aucune question posée à l'utilisateur** (outil `question` non utilisé).

> **Statut final : AUDIT FAIT — aucun code modifié.**
