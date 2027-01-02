# W3E-4 — Audit RSI support tickets (routes client → registre)

**Périmètre (autorisé)** :
- `src/app/api/support/tickets/route.ts`
- `src/app/api/support/tickets/[id]/route.ts`
- `src/app/api/support/tickets/[id]/messages/route.ts`

**Contexte lu (lecture seule)** : `src/lib/sav-registre.ts`, `src/lib/validation.ts`, `src/app/api/sav/tickets/[id]/route.ts`, `src/app/api/sav/tickets/route.ts`, `src/app/api/sav/tickets/[id]/messages/route.ts`, `src/lib/autorisation.ts` (MATRICE `tickets`), test existant `src/app/api/support/tickets/[id]/route.test.ts`.

**Date** : 2027-01-01

---

## 1) Synthèse

| Fichier | Verdict | Correctifs auto |
|---|---|---|
| `route.ts` (GET/POST `/api/support/tickets`) | ✅ Conforme après correctif | Passage à `lireCorps` (T-063) sur POST |
| `[id]/route.ts` (GET `/api/support/tickets/[id]`) | ✅ Conforme | Aucun (ne pas casser le test existant) |
| `[id]/messages/route.ts` (POST `/api/support/tickets/[id]/messages`) | ✅ Conforme après correctifs | Validation `idSchema` + passage à `lireCorps` (T-063) |

**Lint (ciblé, 3 fichiers)** : ✅ `npx.cmd eslint <3 fichiers>` → 0 erreur.  
**TypeScript** : ✅ `npx.cmd tsc --noEmit` → exit 0.  
**Test existant** : ✅ `npx.cmd vitest run src/app/api/support/tickets/[id]/route.test.ts` → 5/5 pass.

---

## 2) Audit par critère

### 2.1 Conventions FR, mapping Drizzle
- Nommage FR cohérent (`refus`, `validation`, `lecture`, `cree`, `donnees`, `idValide`, `mis_a_jour` côté registre). Commentaires FR explicites (D13, IDOR/S2S côté registre).
- **Aucun mapping Drizzle local** dans ces 3 routes : ce sont des routes proxy (conteneur client → registre central) qui délèguent à `src/lib/sav-registre.ts`. Pas de schéma métier/Drizzle à mapper ici (conforme à l'architecture D13).

### 2.2 Surface d'endpoints attendue
- `GET /api/support/tickets` ✅ présent (`route.ts`).
- `POST /api/support/tickets` ✅ présent (`route.ts`).
- `GET /api/support/tickets/[id]` ✅ présent (`[id]/route.ts`).
- `PATCH /api/support/tickets/[id]` ⚠️ **absent volontairement** (voir §3 Architecture pending). Le registre central expose bien un PATCH (`src/app/api/sav/tickets/[id]/route.ts`) mais il est **réservé à l'équipe MIDAS (interface centrale, session)** : commentaire source « Changement de statut/priorité : réservé à l'équipe MIDAS (interface centrale), jamais au client — un client ne clôt pas lui-même son ticket, il échange seulement des messages ». Exposer un PATCH proxy côté client contredirait cette règle métier/sécurité.
- `POST /api/support/tickets/[id]/messages` ✅ présent (`[id]/messages/route.ts`).

### 2.3 Proxy registre central via `sav-registre.ts` + repli D13
- `route.ts` : `listerMesTickets()`, `obtenirMonQuotaSav()`, `creerMonTicket()` importés de `@/lib/sav-registre`. ✅
- `[id]/route.ts` : `consulterMonTicket()` importé de `@/lib/sav-registre`. ✅
- `[id]/messages/route.ts` : `envoyerMonMessage()` importé de `@/lib/sav-registre`. ✅
- Aucun `REGISTRE_URL`/`CLIENT_ID`/secret exposé au navigateur ; aucun appel `fetch` direct au registre depuis les routes (tout passe par `sav-registre.ts` qui porte le timeout 5s + repli D13). ✅
- Repli D13 :
  - `route.ts` GET : `tickets === undefined` → 503 `{ error: "Registre central injoignable ou non configuré." }` ; `quota ?? null` non bloquant. ✅
  - `route.ts` POST : `cree === undefined` → 503 même message. ✅
  - `[id]/route.ts` GET : discrimination `consulterMonTicket` (`trouve` / `introuvable` / `indisponible`) propagée en 200 / 404 / 503 (pas de 404 systématique sur panne). ✅
  - `[id]/messages/route.ts` POST : `cree === undefined` → 503. ✅

### 2.4 `verifierDroit` en tête, validation zod
- `verifierDroit(request, "tickets", "lecture"|"ecriture")` est la **première instruction** de chaque handler (GET/POST/GET/POST). ✅
- Table `"tickets"` présente dans la MATRICE RBAC (`src/lib/autorisation.ts`, ligne ~185) avec commentaire confirmant le double usage registre/client. ✅
- Validation zod :
  - `route.ts` POST : `ticketSchema.omit({ clientId: true })` via `validerCorps`. ✅ (le `clientId` est injecté côté serveur par `sav-registre.ts`, jamais pris du corps client).
  - `[id]/route.ts` GET : `idSchema.safeParse(id)` avant tout appel registre. ✅
  - `[id]/messages/route.ts` POST : `messageTicketSchema.pick({ contenu: true })` via `validerCorps` + `idSchema` sur `id`. ✅
- Erreurs JSON uniformes `{ error: string }` avec statuts cohérents (400 validation/id invalide, 503 indisponible, 404 introuvable, 201 création). ✅

### 2.5 TypeScript strict + ESLint
- `tsc --noEmit` global : ✅ 0 erreur.
- `eslint` ciblé sur les 3 fichiers : ✅ 0 erreur.
- Pas d'`any`, typage explicite des retours NextResponse, usage de `idValide.data` après narrowing. ✅

---

## 3) Correctifs auto appliqués

1. **`src/app/api/support/tickets/route.ts` (POST)** — passage de `await request.json()` à `lireCorps(request)` + contrôle `!lecture.ok` (statut 400/413 propagé). Alignement T-063 (lecture bornée avant parse, pas d'exception propagée) et cohérence avec le reste du codebase (58+ usages de `lireCorps`). Import `lireCorps` ajouté.
2. **`src/app/api/support/tickets/[id]/messages/route.ts` (POST)** — deux correctifs :
   - Ajout validation `idSchema.safeParse(id)` **avant** lecture du corps / appel registre, avec retour 400 `Identifiant invalide`. Supprime une requête sortante inutile sur identifiant invalide et aligne sur `[id]/route.ts` + la route registre `sav/tickets/[id]/messages`.
   - Passage de `await request.json()` à `lireCorps(request)` (T-063) + contrôle `!lecture.ok`.
   - Utilisation de `idValide.data` (UUID normalisé/validé) pour l'appel `envoyerMonMessage`.

Aucun autre fichier modifié (contrainte périmètre respectée).

---

## 4) Architecture / décisions en attente (pending)

1. **PATCH `/api/support/tickets/[id]` non exposé côté client (écart de spec vs règle métier)**. Le critère de mission liste `GET/PATCH /api/support/tickets/[id]`, mais la règle métier codée côté registre (et commentée) interdit au client de modifier statut/priorité (`src/app/api/sav/tickets/[id]/route.ts`, lignes 76-78). **Recommandation** : ne PAS ajouter de PATCH proxy client ; confirmer que la spec attendue est bien GET-only côté conteneur client. Si un jour un PATCH client est requis (cas d'usage à définir), il devra passer par `sav-registre.ts` (nouvelle fonction `modifierMonTicket`) avec liste blanche stricte des champs autorisés côté client (≠ statut/priorité) et S2S.
2. **Incohérence mineure de message 503** (non corrigée) : `[id]/route.ts` renvoie `{ error: "service indisponible" }` alors que `route.ts` et `messages/route.ts` renvoient `{ error: "Registre central injoignable ou non configuré." }`. Le test existant (`[id]/route.test.ts`, ligne 106) fige le message `"service indisponible"` → correction différée pour ne pas casser le contrat testé. À harmoniser en concertation (mettre à jour le test + les 3 routes).
3. **`obtenirSession(request)!` (non-null assertion)** dans `messages/route.ts` (ligne 25 avant edit, conservée) : sûr car `verifierDroit` a déjà garanti la session, et pattern déjà présent (`chatter`, `configuration-initiale/import`). Dette de style TS strict mineure, non bloquante.
4. **Pas de test unitaire** pour `route.ts` (GET/POST) ni pour `messages/route.ts` (POST). Seul `[id]/route.ts` est couvert (5 tests). Recommandation : ajouter des tests Vitest node sur les 2 routes manquantes (mock `verifierDroit` + `sav-registre` + `lireCorps`), hors périmètre de cet audit.

---

## 5) Fichiers hors périmètre signalés (non modifiés)

- `src/app/api/sav/tickets/route.ts` (registre) : POST utilise `await request.json()` (pas de `lireCorps`) — même dette T-063, hors périmètre.
- `src/app/api/sav/tickets/[id]/messages/route.ts` (registre) : POST utilise `await request.json()` + contient du code mort/commentaires confus (lignes 83-99) — hors périmètre.
- `src/lib/sav-registre.ts` : pas de fonction PATCH client (cohérent avec la règle métier). Aucune modification.

---

## 6) Preuves d'exécution

- Lecture des 3 fichiers cibles + contexte `sav-registre.ts`, `validation.ts`, routes registre SAV, MATRICE autorisation, test existant.
- Édits appliqués uniquement sur les 3 fichiers autorisés.
- `npx.cmd eslint` (3 fichiers) : sortie vide, exit 0.
- `npx.cmd tsc --noEmit` : sortie vide, exit 0.
- `npx.cmd vitest run src/app/api/support/tickets/[id]/route.test.ts` : 1 fichier, 5 tests passés.
