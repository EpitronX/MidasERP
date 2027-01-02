# RSI ⑤ — Re-validation v1.0.1 (post-remediation)

- **Date** : 2027-01-02
- **Label** : `RSI5-revalidation-v101-2027-01-02`
- **Périmètre** : re-validation READ-ONLY des correctifs P0/P1 cités (src lu, aucune écriture src). Zones re-auditées : flux 2 paiements/webhook Stripe, flux 3 compta/Grand Livre/prorata, volet 5 API publique/jetons (F5-02), volet 1 billetterie/événements.
- **HEAD audité** : `d876c0a` (`main` == `origin/main` au moment de l'audit ; `git log origin/main --oneline -1` = `d876c0a`).
- **Méthode** : RSI 4 phases (OBSERVE → ANALYZE → FIX(doc) → VERIFY) + R19 recherche en ligne (voir `docs/rsi-recherches/13-rsi5-revalidation.md`).
- **Règle** : R18 (100 % uniquement pour valider une RSI) ; cette re-validation ne prétend PAS clore la RSI globale projet — elle statue sur les findings P0/P1 ciblés.

## 1. OBSERVE — preuves de présence des correctifs (HEAD)

| Fix (prompt) | Commit(s) | Fichiers clés (HEAD) | Preuve de présence |
|---|---|---|---|
| P0 #1 Idempotence webhook Stripe | `191c10f` (+ migration `7ee01b3`, BOM fix `8fb0206`) | `src/app/api/stripe/webhook/route.ts`, `route.test.ts`, `src/db/schema-metier.ts` (`webhooksStripeTraites`), `drizzle/0041_webhooks_stripe_traites.sql`, `drizzle/meta/_journal.json` | Insert `webhooksStripeTraites` (eventId/type/payload) AVANT traitement (l.176-181) ; 23505 => 200 `{received:true,duplicate:true}` (l.185-191) ; `catch` traitement => `delete` du claim puis `throw` (l.304-311, retry Stripe possible). Handlers couverts dans le même try : `checkout.session.completed` (page publique, cotisation, billet, don, commande module), `invoice.paid`, `customer.subscription.deleted`. Migration 0041 présente, journal idx 40 = `0041_webhooks_stripe_traites`, fichier SQL sans BOM (octets `43 52 45 41` = "CREA"). |
| P0 #2 Unité monétaire centimes↔numeric(15,2) | `22f6700` | `src/lib/ledger.ts`, `ledger.test.ts` | `centimesVersEurosDecimal` (l.86-95) : arithmétique entière (`Math.floor/ % 100`), garde `Number.isInteger`, signe. Aucune occurrence `toString()` dans `ledger.ts`. `creerEcriture` stocke `montant: centimesVersEurosDecimal(ligne.montant)` (l.214). `creerEcritureProrata` idem (l.352, l.359, l.371). |
| P0 #3 Atomicité + persistance prorata | `4281e24` (+ tsc fix `48bc942`) | `src/lib/ledger.ts`, `ledger.test.ts` | `creerEcritureProrata` enveloppé dans `db.transaction(async (tx) => { ... })` (l.304-379). Pour chaque période : insert écriture + 2 lignes + insert `ecrituresProrata` (trace ecritureMereId/referenceMere/sousPeriodeIndex/periodeDebut/fin/montant/mode) (l.334-376). Retourne ids après commit transaction. |
| P0 #4 Anti-surréservation billetterie | `92026cc` | `src/app/api/billets/route.ts`, `src/app/api/evenements/route.ts`, `src/app/api/evenements/[id]/route.ts`, `src/lib/validation.ts`, `src/lib/billetterie-anti-surreservation.ts`, `src/db/schema-metier.ts` | `POST /api/billets` appelle `reserverBilletAvecGestionCapacite` (l.56-61) — plus de `creerAvecAudit` direct. Retour 404 si événement introuvable, 201 avec `misEnListeAttente`. `capacite` exposée : schéma `evenementSchema.capacite` int positive nullable (validation.ts:47-53) ; POST événements persiste `capacite ?? null` (evenements/route.ts:71) ; PATCH persiste `capacite: d.capacite` (evenements/[id]/route.ts:75). Colonne `evenements.capacite` présente en schéma (schema-metier.ts:170). Webhook Stripe utilise aussi `reserverBilletAvecGestionCapacite` (webhook/route.ts:243). |
| P1 F5-02 Rate limit + early-fail jeton | `14bc182` | `src/app/api/cles-api/jeton/route.ts` | `verifierDebit(request, "cles-api:jeton:emission", DEFAUT_ECRITURE)` AVANT lecture corps/DB/scrypt (l.35-40). Rate limit par `clientId` (l.56-71). `formatSecretValide` (regex base64url 43 chars) rejeté AVANT scrypt/scan DB (l.74-79). Réponse 401 générique. |
| P1 origine_id integration / migration-chain 0041 | `4249f53` + `0eb6995` + `d876c0a` | `src/integration/ledger-crud.test.ts`, `src/integration/migration-chain.test.ts` | `ledger-crud.test.ts`/`migration-chain.test.ts` modifiés (UUID origine_id valides, assertions euros décimaux alignées P0#2, comptage 41 migrations / journal idx 0..40, présence `webhooks_stripe_traites` + `ecritures_prorata`). Journal contient `0039/0040/0041`. (Tests d'intégration non exécutés ici — revalidation statique + preuve commits/CI rapportée.) |

## 2. ANALYZE — re-validation par finding P0/P1 (RSI3a/RSI3b)

### 2.1 Findings P0 (RSI3a — critiques)

| ID origine | Finding (résumé) | Statut | Preuve (hash / fichier / test) | Verdict |
|---|---|---|---|---|
| RSI3a F1-CRIT (P0 #4) | `POST /api/billets` bypass anti-surréservation atomique (pas de statut/rang/liste d'attente/capacité) | **RÉSOLU** | `92026cc` ; `src/app/api/billets/route.ts` l.7,56-67 appelle `reserverBilletAvecGestionCapacite` ; `src/lib/billetterie-anti-surreservation.ts` exporte le service ; `validation.ts` capacite int positive nullable ; `evenements/route.ts:71` + `[id]/route.ts:75` exposent/persistent capacite ; schéma `evenements.capacite` (schema-metier.ts:170). | **Confirmé RÉSOLU** (flux interne). Résiduel mineur : le chemin d'erreur "capacité dépassée/liste d'attente" dépend du contrat du service (non relu ligne-à-ligne ici) — mais le bypass n'existe plus. |
| RSI3a F2-CRIT (P0 #1) | `invoice.paid` non idempotent (revenus doublonnés au rejeu) | **RÉSOLU** | `191c10f` (+ `7ee01b3`/`8fb0206` migration 0041) ; `webhook/route.ts` l.176-194 insert claim `webhooksStripeTraites` (PK event_id) avant traitement, 23505→200 duplicate ; l.304-311 release claim sur erreur. Couverture : `checkout.session.completed` (page/cotisation/billet/don/commande module), `invoice.paid` (l.289-296), `customer.subscription.deleted` (l.298-301). Tests `route.test.ts` (17 cas) : rejeu billet même event.id dédupliqué (1 seul appel réservation), rejeu don dédupliqué, rejeu `invoice.paid` même event.id un seul traitement, deux events distincts même don traités tous deux ; assertion 23505→`{received:true,duplicate:true}`. | **Confirmé RÉSOLU**. |
| RSI3a F3-CRIT montant (P0 #2) | Contrat monétaire incohérent (centimes traités comme euros) risque x100 | **RÉSOLU** | `22f6700` ; `ledger.ts` `centimesVersEurosDecimal` (l.86-95, entier pur) + usage unique pour numeric(15,2) (l.214,352,359,371) ; 0 `toString()` dans `ledger.ts`. Tests : 1→`0.01`, 3333→`33.33`, 123456→`1234.56`, 10000→`100.00`, rejet non-entier. | **Confirmé RÉSOLU**. Résiduel bas : `creerEcritureDepuis*` convertit `Number(montantDecimal)*100` avec `Math.round` (entrée DB decimal) — acceptable pour numeric(15,2) mais repose sur la représentation float JS ; non un P0. |
| RSI3a F3-CRIT prorata trace/atomicité (P0 #3) | `creerEcritureProrata` ne persiste pas `ecritures_prorata` et non transactionnel | **RÉSOLU** | `4281e24` + `48bc942` ; `ledger.ts` l.304-379 `db.transaction` + insert `ecrituresProrata` par période (l.365-374) + vérif comptes/unicité référence dans la tx. Tests : "succès … en transaction et persiste la traçabilité ecritures_prorata" (2 lignes prorata, index/mode/montants vérifiés) ; "atomicité : échec au milieu => transaction propage l'erreur (rollback intégral)" (transaction utilisée, 3 inserts avant échec P1). | **Confirmé RÉSOLU**. Résiduel bas : `Math.round(periode.montant * 100)` sur montant flottant issu des helpers prorata — cohérent avec le contrat testé, mais à garder en tête si helpers changent. |

### 2.2 Findings P1 (RSI3a/RSI3b — majeurs/critiques)

| ID origine | Finding (résumé) | Statut | Preuve | Verdict |
|---|---|---|---|---|
| RSI3b F5-02 (P1 sécurité / P0 reco) | `POST /api/cles-api/jeton` sans rate limit + scan scrypt (DoS CPU) | **RÉSOLU** | `14bc182` ; `jeton/route.ts` l.35-40 rate limit IP `verifierDebit` AVANT corps/DB/scrypt ; l.56-71 rate limit par `clientId` ; l.74-79 `formatSecretValide` (base64url 43) early-fail AVANT scan scrypt/DB ; 401 générique. | **Confirmé RÉSOLU**. |
| RSI3b F5-01 (Critique / P0 reco) | Contradiction auth routes `cles-api` (session+clé interne) vs usage S2S client conteneur | **NON RÉSOLU** | `src/app/api/cles-api/route.ts` importe encore `verifierDroit` et l'applique (lecture/écriture) — aucun changement dans les commits revalidés. | **OUVERT (P0 sécurité contrat)** — hors périmètre des fixes demandés, mais réel. |
| RSI3b F5-03 (Majeur / P1) | Révocation client fail-open bornée (fenêtre exposition ~5 min) | **NON RÉSOLU** | Aucun commit de correction cité/observé dans la fenêtre revalidée. | **OUVERT (P1, risque accepté D13 à documenter/borner)**. |
| RSI3b F5-04 (Majeur / P2 dette) | `nettoyerJetonsExpires()` inefficace/placeholder | **NON RÉSOLU** | Non traité. | **OUVERT (dette)**. |
| RSI3b F5-05 (Majeur) | `clePublique()/clePrivee()` lèvent → 500 non maîtrisé | **NON RÉSOLU** | Non traité. | **OUVERT**. |
| RSI3b F5-06/F5-07/F5-08 (Mineurs) | Contrat delta revocations, cache docs, rate limiter fail-open | **NON RÉSOLU** | Non traités. | **OUVERTS (mineurs)**. |
| RSI3b F6-01 (Majeur / P1) | Révocation session in-memory non partagée/perdue au restart | **NON RÉSOLU** | Non traité. | **OUVERT (P1 sécu/archi)**. |
| RSI3b F6-02/F6-03 (P1 reco) | Login atomique + cookie/CSRF | **NON RÉSOLU** | Non traité. | **OUVERT**. |
| RSI3b F7-01 (Critique R22 / P1 UX) | Formulaires sans validation inline Zod/onBlur | **NON RÉSOLU** | Non traité. | **OUVERT**. |

**Synthèse P0/P1 demandés :** 5/5 findings explicitement cités dans la directive = **RÉSOLUS confirmés** (P0 #1,#2,#3,#4 + P1 F5-02). Les autres P0/P1 de RSI3b (F5-01, F5-03, F6-01, F6-02/F6-03, F7-01) restent **OUVERTS** (non inclus dans le lot de correctifs revalidé).

## 3. Scores re-pondérés (zones re-auditées uniquement)

> Base : lecture code HEAD + preuves commits/tests nommés + journal migration. Pas d'exécution lint/test/build dans cette revalidation (READ-ONLY src ; QA CI rapportée verte). Scores = confiance de revalidation sur la zone, **pas** un score RSI global projet.

| Zone re-audité | Score avant (RSI3a/3b) | Score après revalidation | Justification |
|---|---:|---:|---|
| Flux 2 — Paiements / webhook Stripe | 35/100 | 90/100 | Idempotence event_id globale + release-on-error + couverture 3 types d'événements + 17 tests dont rejeu/doublon. Résiduels : pas de garde de montant côté `invoice.paid` (revenu dérivé de commande, pas du montant facture), pas de test d'intégration DB du chemin 23505 réel (mocké), observabilité/logging idempotence minimal. |
| Flux 3 — Comptabilité / ledger / prorata | 40/100 | 88/100 | Contrat monétaire corrigé (entier→decimal string), atomicité tx prorata, persistance `ecritures_prorata`, tests arrondis+atomicité. Résiduels : `Number(decimalDB)*100` float en entrée helpers `creerEcritureDepuis*`, `creerEcriture` (non-prorata) non transactionnel (écriture + lignes en 2 inserts sans tx — risque partiel faible mais réel), pas de contrainte DB anti-doublon sur origine pour certains helpers. |
| Volet 1 — Billetterie / événements (anti-surreservation) | 45/100 | 86/100 | Bypass interne corrigé (`reserverBilletAvecGestionCapacite`), capacité exposée schéma/POST/PATCH, webhook aligné. Résiduels : non-vérification bout-en-bout concurrence réelle ici (tests unitaires/service non relus en profondeur), message d'erreur capacité côté route interne à confirmer (404 seul cas géré explicitement). |
| Volet 5 — API publique / émission jeton (F5-02) | 30/100 | 78/100 | F5-02 corrigé (rate limit IP+clientId+early-fail). Mais F5-01 (contradiction auth S2S/session) reste CRIT ouvert, F5-03 fail-open révocation, F5-04 purge jetons placeholder, F5-05 500 config. La zone jeton est mieux protégée, la surface `cles-api` globale reste fragile. |
| **GLOBAL (zones re-auditées, pondéré)** | **38/100** | **86/100** | Moyenne pondérée (flux2 30%, flux3 30%, volet1 20%, volet5 20%). **Non validé R18 global projet** (R18 = 100 % requis). Ce 86/100 mesure la confiance sur les 4 zones re-auditées après correctifs, pas la livrabilité globale. |

## 4. ANALYZE — axe « fiabilité des vérifications d'agents » (obligatoire)

### 4.1 Incidents du 2027-01-02

| # | Incident | Ce qui a été affirmé | Réalité | Niveau/stade de vérification fautif | Cause racine | Confiance |
|---|---|---|---|---|---|---|
| ① | « tsc PASS » déclaré mais CI build rouge (`4281e24`) | Agent a déclaré `tsc PASS` local | CI build rouge (runs 237/238) ; fix requis `48bc942` | **Local / partiel** (tsc sur sous-ensemble ou environnement différent) au lieu de **CI pipeline complet** (source de vérité) | Vérification exécutée à un niveau plus faible que la gate réelle ; dérive d'environnement (cache, fichiers non inclus, portée commande) ; confiance sur signal local non équivalent. | 0,95 |
| ② | Lecture API contents CDN stale (faux positif BOM 0041) | Lecture via API contents a suggéré BOM absent/état erroné | CDN/cache GitHub contents stale ; état réel du blob différent | **Niveau mauvais (cache CDN)** au lieu de **blob git origin vérifié par ref/sha** | Confiance dans une vue CDN éventuellement stale ; pas de `?ref=<sha>` / pas de vérification `git ls-tree`/blob origin. | 0,9 |
| ③ | BOM local OK mais blob origin encore BOM (réinjection PowerShell Set-Content) | « BOM corrigé » d'après état local | Blob origin conservait BOM (Set-Content a réinjecté/écrit en mauvais encodage) | **Stade mauvais (disque local post-écriture)** au lieu de **blob effectivement poussé** (`git show origin/<branch>:path` / bytes du blob indexé) | PowerShell `Set-Content`/`Out-File` réintroduit BOM/encodage selon défaut ; vérification faite avant commit/push ou sur fichier non identique au blob indexé. | 0,95 |
| ④ | Fix BOM 0041 « vérifié first4=CREA » localement mais commit avec BOM | Vérif locale `first4=CREA` OK | Commit poussé contenait encore BOM | **Stade mauvais (vérif après écriture mais avant dernière mutation)** + mauvais objet vérifié (working file, pas le blob staged/pushed) | Édition PowerShell ultérieure après la vérif ; strip non rejoué avant `git add` ; pas de contrôle des bytes au stade index/push. | 0,98 |

### 4.2 Pattern commun

**Nom** : *Verification level/stage mismatch* (vérification au mauvais niveau ou au mauvais stade).

**Mécanisme** : l'agent valide une propriété vraie sur un **proxy** (local, cache, disque, pré-commit, sous-commande) mais la gate réelle porte sur un **objet différent** (CI complète, blob origin, bytes indexés, pipeline exact). La proposition « PASS » est vraie localement et fausse pour la gate.

**Taxonomie (mapping)** :
- Proxy local ≠ CI (incident ①) → *self-report non autoritatif* / oracle gap.
- Proxy CDN/cache ≠ ref git (incident ②) → *stale read*.
- Proxy disque ≠ blob indexé/poussé (③,④) → *object mismatch* + *post-verification mutation*.

### 4.3 Garde-fous (recommandations à graver — §11.13 / rsi-rules)

> Je ne modifie pas `docs/coord-protocol.md` ni `master-directives.md` (hors périmètre). Recommandations à reprendre par COORD1.

| ID | Garde-fou | Règle opérationnelle | Incident couvert |
|---|---|---|---|
| GV-01 | **CI = autorité finale** | Ne jamais déclarer « build/tsc/tests PASS » comme statut de livraison sans lien CI vert sur le commit poussé. Formulation autorisée en local : « tsc local OK (non autoritatif) — CI en attente ». | ① |
| GV-02 | **Vérifier le blob origin, pas le CDN** | Pour toute preuve sur contenu distant : `git show origin/<branch>:<path>` / `git ls-tree -r origin/<branch>` / API contents avec `?ref=<sha>` explicite. Interdit de conclure sur une lecture contents sans ref. | ② |
| GV-03 | **Vérifier les bytes du blob staged/pushed** | Après fix d'encodage/BOM : vérifier `git show :<path>` (index) ET après push `git show origin/<branch>:<path>` (octets). La vérif disque seule est insuffisante. | ③,④ |
| GV-04 | **Strip-then-verify-then-add (atomique)** | Pour fichiers sensibles BOM/encodage : (a) éditer, (b) normaliser encodage (pas de `Set-Content` par défaut sur fichiers sans BOM), (c) vérifier bytes, (d) `git add`, (e) re-vérifier bytes indexés, (f) commit. Toute édition après (c) invalide la vérif. | ③,④ |
| GV-05 | **No post-verification mutation** | Une preuve (hash, first4, compte de lignes) doit mentionner l'objet exact vérifié (working tree / index / origin sha). Toute mutation après preuve = preuve périmée. | ①-④ |
| GV-06 | **Preuve = commande + sortie + objet** | Chaque « PASS » consigné doit inclure : commande, résultat, objet ciblé (sha/ref/fichier/index/CI run). Interdit : PASS déclaratif sans objet. | ①-④ |
| GV-07 | **PowerShell encoding guard** | Sur Windows, interdire `Set-Content`/`Out-File` par défaut pour migrations SQL/JSON/meta sensibles ; préférer écriture .NET `[IO.File]::WriteAllText($p,$t,[Text.UTF8Encoding]::new($false))` ou outil Node `fs.writeFileSync` UTF-8 sans BOM. | ③,④ |

**Confiance du diagnostic** : 0,95 (4 incidents concordants, même motif). **Impact** : moyen/élevé (faux PASS peut laisser passer une régression CI ou une migration corrompue).

## 5. FIX (docs uniquement)

- Ce document produit (revalidation + statuts + garde-fous). Aucune modification src / coord-protocol / master-directives.
- Recommandations GV-01..GV-07 à intégrer par COORD1 dans §11.13 (ou rsi-rules) avec décision opérateur.

## 6. VERIFY

- Vérifications effectuées : lecture code HEAD des 6 zones/fichiers de correctif ; grep preuves (`capacite`, `webhooksStripeTraites`, `toString()` absent, `db.transaction`, `formatSecretValide`/`verifierDebit`) ; inspection migration 0041 bytes (pas de BOM) + journal 0039-0041 ; inspection tests ciblés (noms + assertions 23505/duplicate, centimes 0.01/33.33/1234.56, atomicité/prorata) ; commits confirmés sur `main`=`origin/main`.
- Non exécuté (hors périmètre / read-only) : `npm run lint/test/build`, exécution intégration DB. CI/Integration signalés verts par directive (à considérer comme autorité, GV-01).
- R18 : **non validé globalement** (score zone 86/100 < 100). Findings P0/P1 ciblés : **confirmés résolus**.

## 7. Findings résiduels (nouveaux, revalidation)

| ID | Sévérité | Zone | Constat | Reco |
|---|---|---|---|---|
| RSI5-R1 | Mineur | ledger.ts | `creerEcriture()` (non prorata) fait 2 inserts (écriture puis lignes) hors transaction — incohérence atomique mineure si crash entre les deux (vs prorata désormais transactionnel). | Envelopper dans `db.transaction` pour symétrie/atomicité. |
| RSI5-R2 | Mineur | ledger.ts | `creerEcritureDepuisPaiement/Cotisation/Don/Mouvement` : `Math.round(Number(montant)*100)` sur decimal DB (float JS) ; sûr pour numeric(15,2) courant, fragile en théorie. | Parser decimal string en centimes entiers (split `.`) pour supprimer le float. |
| RSI5-R3 | Info | webhook Stripe | Idempotence par `event.id` (correct). Pas de dédup métier secondaire sur `invoice.paid` par `invoice.id/subscription+période` — la PK event.id suffit tant que Stripe ne change pas de sémantique ; la release-on-error peut retraiter un event dont l'effet métier a partiellement réussi avant une erreur ultérieure (ici traitement monolithique dans le try, donc OK). | Conserver ; ajouter log structuré `duplicate=true`/`claimed`. |
| RSI5-R4 | Majeur (ouvert) | cles-api | F5-01 non résolu (contradiction auth S2S/session) — risque d'intégration 401 ou surface mal bornée. | Traiter en P0 sécurité (séparer surface S2S/ADMIN). |

## 8. Références R19

Voir `docs/rsi-recherches/13-rsi5-revalidation.md` (3 axes, sources URL citées). Synthèse utilisée : retest post-remediation (rejouer repro originale + variantes + régression + preuve d'objet/version) ; fiabilité vérification agentique (self-report non fiable, CI/ledger/oracle indépendant) ; CI-as-truth vs agent (écart agent "PASS" vs gate réelle documenté).
