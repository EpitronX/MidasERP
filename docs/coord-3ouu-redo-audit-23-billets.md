# Redo audit 23 — `src/app/api/billets/route.ts`

- id: coord-20261230-004111-3ouu
- ISO: 2026-12-30T20:40:46+01:00
- tâche: REDO audit 23 billets (relance ; lock résiduel `lock-audit-3ouu-billets-route` libéré par 3ouu)
- cible: `src/app/api/billets/route.ts` — audit P1 lecture seule
- lock: aucun autre lock actif ne couvre la cible (`lock-audit-hdz4-billets-entree` exclut explicitement ce fichier et est `libéré`)
- total: **1 P1 / 2 P2 / 5 P3**

## P1

**B6 — La capacité/anti-surréservation n'est jamais appliquée à la vente interne (CONNU, inchangé).**

- `route.ts:29-34` : création via `creerAvecAudit(request, billets, …)` avec `evenementId`, `contactId`, `prix`, `source` — **jamais `statut`, jamais `rangListeAttente`, jamais lecture de `evenements.capacite`**. Le défaut de colonne `statut: text(...).notNull().default("confirme")` (`src/db/schema-metier.ts:223`) fait passer tout billet vendu en `confirme`.
- `grep "reserverBilletAvecGestionCapacite" src` → **1 occurrence = la définition seule** (`src/lib/billetterie-anti-surreservation.ts:74`) : le helper (verrou `SELECT capacite … FOR UPDATE` `:78-80`, comptage `confirme` `:86-89`, calcul `determinerStatutReservation` `:91`, rang d'attente `:94-100`, alerte 85 % `:114-120`) n'a **0 appelant** dans tout le projet, alors que son doc-comment `:71-72` affirme « Utilisée par les deux points d'entrée de création de billet » — **inexact**.
- Conséquences : (a) **surréservation possible** au-delà de `evenements.capacite` (colonne bien présente : `schema-metier.ts:150`, commentée « lue en SQL brut dans billetterie-anti-surreservation.ts » — lue par un code mort) ; (b) **aucun billet ne naît jamais en `liste_attente`** → la promotion d'annulation `annulerBilletEtPromouvoir` (`:161`, appelée par `src/app/api/billets/[id]/annuler/route.ts:22`) **ne trouve jamais rien à promouvoir** ; (c) l'**alerte 85 %** (`SEUIL_ALERTE_REMPLISSAGE = 0.85`, `:13`) ne se déclenche jamais côté vente interne (seule appelante du `doitAlerterRemplissage` = le helper mort, `:114`).
- Contournement identique côté public : `src/app/api/public/billets/route.ts:46` et `src/app/api/public/v1/billets/route.ts:110` (insert directs, hors périmètre de ce lock mais preuve que le helper est mort à **tous** les points d'entrée).
- **Tests verts faute d'intégration** : `src/lib/billetterie-anti-surreservation.test.ts` ne contient que 2 `describe` sur les fonctions **pures** (`determinerStatutReservation`, `doitAlerterRemplissage`) — 0 test de `reserverBilletAvecGestionCapacite`, 0 test de route (`grep "api/billets/route" src/**/*.test.ts` → 0). La suite reste verte alors que l'intégration est absente : faux sentiment de couverture.
- Atteignable par tout rôle en écriture (`MATRICE.billets` : `administrateur`, `gestionnaire` — `autorisation.ts:48-53`).

## P2

1. **`request.json()` non gardé** (`route.ts:24`) : corps absent/non-JSON → `SyntaxError` non intercepté → **500 au lieu de 400**. Aucun `try/catch` ni `validerCorps` sur l'analyse elle-même.
2. **FK `evenementId`/`contactId` inexistant → 500 au lieu de 400** : `creerAvecAudit` (`ecriture-auditee.ts:40-51`) n'intercepte pas la violation 23503 à l'`insert` (seule `supprimerAvecAudit:152` gère `estViolationContrainteFk`) → `DrizzleQueryError` → 500. Le contrôle n'existe pas non plus en amont (le schéma zod ne valide que le format UUID, `validation.ts:129-130`).

## P3

1. **POST non idempotent** : aucun identifiant client ni clé d'idempotence ; double envoi/double clic → deux billets distincts, audit journalisé deux fois.
2. **Effets hors transaction** (`route.ts:36-42`) : `notifier` et `declencherWebhook` s'exécutent **après** commit de `creerAvecAudit` ; si `notifier` échoue (son `db.select` interne, `push.ts:50-64`, n'est pas protégé — seul l'envoi webpush est `.catch`é, `push.ts:91`), le client reçoit un **500 alors que le billet est commité** → relance → doublon (aggravé par le P3-1). `declencherWebhook` est en revanche safe (`webhooks.ts:55,71` try/catch).
3. **GET non paginé** (`route.ts:15`) : `select().from(billets).orderBy(desc(dateAchat))` sans `limit`/`offset` ni filtre événement — table non bornée, réponse potentiellement huge, aucun `?evenementId=`.
4. **`prix` non borné côté haut** (`validation.ts:131`) : `z.number().nonnegative()` — pas de `.max()` ; un prix de 10^12 est accepté et converti en `toString()` (`route.ts:32`).
5. **0 test de route** : aucun test d'intégration de `GET`/`POST /api/billets` (validation, droits, 400 vs 500).

## Divergence vs rapport antérieur

- **P1 connu confirmé, inchangé** : surréservation possible en vente interne, `reserverBilletAvecGestionCapacite` toujours inutilisée (0 appelant). Aucun correctif n'a été appliqué entre-temps.
- Les 2 P2 et 5 P3 des audits précédents (`coord-audit-billets-20261230.md`, `synthese-p1-2026-12-30.md` P1-D10) sont **tous toujours reproduits** sur l'état courant du fichier (45 lignes, inchangé).
- Aucune nouvelle divergence introduite ; aucune correction non faite n'est passée.

## Recommandation (non appliquée — audit lecture seule)

Remplacer l'insert de `POST /api/billets` par `reserverBilletAvecGestionCapacite` (+ révéler `misEnListeAttente` en 201), garder `request.json()` et mapper la FK 23503 → 400, bornage `.max()` du prix, pagination GET, try/catch sur les effets de bord post-commit ; un seul fichier par agent (R4), sous GO COORD1.
