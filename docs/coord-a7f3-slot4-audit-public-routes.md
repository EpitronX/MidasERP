# Audit P1 — routes `/api/public/*` hors couverture T-048e (SLOT 4/10)

- **Horodatage (UTC)** : 2026-12-30T20:07:24Z
- **Agent** : sous-agent reconnaissance (lecture seule), coordinateur COORD2 `coord-20261230-194902-a7f3`
- **Branche** : `phase-2-conception-design`
- **Périmètre** : `src/app/api/public/**/route.ts`, limiteur T-048e (`src/lib/limiteur-api-publique.ts`, commit `5ba1d86`)
- **Statut** : **AUDIT FAIT**
- **Écriture** : uniquement ce rapport (aucune modification de code, de lock ni de bus)

---

## 1. Méthode

1. `glob src/app/api/public/**/route.ts` → **11 fichiers de route** (aucun segment dynamique, aucune route hors `route.ts`).
2. Pour chaque handler exporté, recherche de `verifierDebit` / `verifierDebitProbleme` (T-048e) en tête de handler.
3. `git status --porcelain -- src/app/api/public/` + `git diff` pour les WIP non committés.
4. Revue handler par handler : auth (`verifierDroitApiPublique` / `verifierDroitApiV1` / `obtenirJetonApiPublique` / `obtenirSession`), scopes fermés (`src/lib/api-publique-scopes.ts`, `estAutoriseParScope`), zod (`validerCorps`), plafond, format d'erreur, coût.
5. Exécution (lecture seule) : `npx.cmd vitest run` sur les 3 fichiers de tests concernés → **29 tests / 29 OK**.

**Comptage handlers** : 16 handlers exportés (`GET`/`POST`) sur les 11 fichiers = **16 appels de débit** → couverture handler : **16/16**.

---

## 2. Tableau complet des routes `/api/public/*`

| Chemin (handler)                                                                     | Couverte T-048e | Auth                                                                                           | Validation                                                   | Plafond (clé de débit)                                | Verdict                                 |
| ------------------------------------------------------------------------------------ | --------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------- | --------------------------------------- |
| `GET /api/public/evenements` (`route.ts:18`)                                         | **OUI** (`:19`) | Bearer + scope `evenements:lecture` (`:22`)                                                    | —                                                            | 120/min `public:evenements:lecture`                   | CONFORME                                |
| `POST /api/public/evenements` (`route.ts:33`)                                        | **OUI** (`:34`) | Bearer + scope `evenements:ecriture` (`:41`)                                                   | zod `evenementSchema` (`:52`), corps borné 64 Ko (`:44`)     | **30/min** `DEFAUT_ECRITURE` (**WIP non committé**)   | CONFORME sous WIP                       |
| `GET /api/public/billets` (`route.ts:14`)                                            | **OUI** (`:15`) | Bearer + scope `billets:lecture` (`:18`)                                                       | —                                                            | 120/min                                               | CONFORME (SELECT non borné → P2-2)      |
| `POST /api/public/billets` (`route.ts:29`)                                           | **OUI** (`:30`) | Bearer + scope `billets:ecriture` (`:37`)                                                      | zod `billetSchema` (`:48`), corps borné (`:40`)              | **30/min** (`DEFAUT_ECRITURE`, **WIP**)               | CONFORME sous WIP                       |
| `GET /api/public/contacts` (`route.ts:12`)                                           | **OUI** (`:13`) | Bearer + scope `contacts:lecture` (`:16`)                                                      | —                                                            | 120/min `public:contacts:lecture`                     | CONFORME (SELECT non borné, PII → P2-2) |
| `GET /api/public/lieux` (`route.ts:9`)                                               | **OUI** (`:10`) | Bearer + scope `lieux:lecture` (`:13`)                                                         | —                                                            | 120/min                                               | CONFORME (SELECT non borné → P2-2)      |
| `GET /api/public/docs` (`route.ts:45`)                                               | **OUI** (`:48`) | **Aucune** (document public, choix explicite commenté `:46`)                                   | —                                                            | **360/min** (`public:docs:lecture`, config explicite) | CONFORME (INFO)                         |
| `GET /api/public/demandes-amelioration` (`route.ts:24`)                              | **OUI** (`:25`) | Session cookie + MATRICE `demandesAmelioration:lecture` (`:31-37`)                             | —                                                            | **360/min** (config explicite)                        | CONFORME (liste non bornée → P3-1)      |
| `POST /api/public/demandes-amelioration` (`route.ts:47`)                             | **OUI** (`:51`) | Session **ou** jeton valide, tout scope (`:71-92`)                                             | zod `demandeAmeliorationSchema` (`:66`), corps borné (`:58`) | **30/min** (`DEFAUT_ECRITURE`, **WIP**)               | CONFORME sous WIP (email Brevo → P2-3)  |
| `GET /api/public/v1/evenements` (`v1/route.ts:40`)                                   | **OUI** (`:41`) | `verifierDroitApiV1` + scope (`:44`), erreurs RFC 7807                                         | liste : `analyserRequeteListe` (limite 1–100)                | 120/min `public:v1:evenements:lecture`                | CONFORME                                |
| `POST /api/public/v1/evenements` (`:92`)                                             | **OUI** (`:93`) | `verifierDroitApiV1` + scope `evenements:ecriture` (`:96`)                                     | zod `evenementSchema` (`:105`), corps borné (`:99`)          | **120/min (défaut LECTURE)**                          | **NON CONFORME → P2-1**                 |
| `GET /api/public/v1/billets` (`v1/billets/route.ts:36`)                              | **OUI** (`:37`) | `verifierDroitApiV1` + scope (`:40`)                                                           | curseur + `limite` 1–100 + `champs`                          | 120/min                                               | CONFORME                                |
| `POST /api/public/v1/billets` (`:91`)                                                | **OUI** (`:92`) | `verifierDroitApiV1` + scope `billets:ecriture` (`:95`)                                        | zod `billetSchema` (`:104`), corps borné (`:98`)             | **120/min (défaut LECTURE)**                          | **NON CONFORME → P2-1**                 |
| `GET /api/public/v1/contacts` (`v1/contacts/route.ts:36`)                            | **OUI** (`:37`) | `verifierDroitApiV1` + scope `contacts:lecture` (`:40`)                                        | curseur + limite 1–100                                       | 120/min                                               | CONFORME                                |
| `GET /api/public/v1/lieux` (`v1/lieux/route.ts:30`)                                  | **OUI** (`:31`) | `verifierDroitApiV1` + scope `lieux:lecture` (`:34`)                                           | curseur + limite 1–100                                       | 120/min                                               | CONFORME                                |
| `POST /api/public/v1/demandes-amelioration` (`v1/demandes-amelioration/route.ts:15`) | **OUI** (`:16`) | `obtenirJetonApiPublique` : jeton valide, **tout scope** (`:22-25`) — choix documenté `:13-14` | zod `demandeAmeliorationSchema` (`:33`), corps borné (`:27`) | **120/min (défaut LECTURE)**                          | **NON CONFORME → P2-1** (+ P2-3)        |

**Conclusion de couverture : 11/11 routes et 16/16 handlers sont couverts par T-048e. Aucune route `/api/public/*` n'est restée hors couverture.**
Les écarts restants sont des _qualités_ de couverture (quota d'écriture, coût), pas des trous de couverture.

---

## 3. Findings

### P1 — 0 dans le périmètre strict `/api/public/*`

Aucun P1 sur les routes auditées : débit en 1ʳᵉ instruction, avant toute auth et tout parse (vérifié sur les 16 handlers), corps borné 64 Ko sur toutes les routes d'écriture, zod sur toutes les écritures, scopes fermés partout.

### P1 candidate (hors périmètre `/api/public`, à trancher par COORD1)

- **[P1-hors] Écriture anonyme 100 % non limitée : `POST /api/questionnaires/[id]/reponses`**
  - `src/app/api/questionnaires/[id]/reponses/route.ts:16-83`
  - Accessible sans session (regex `REPONSE_QUESTIONNAIRE_PUBLIQUE` dans `src/proxy.ts:68,77`), **aucun appel à `limiteur-api-publique.ts` ni `limiteur.ts`** (grep négatif sur tout `src/app/api/questionnaires` et `src/app/api/store`), corps lu via `await request.json()` **sans borne de taille** (`:35`), puis jusqu'à 2 INSERT (`:57`, `:79`) par requête.
  - C'est exactement la classe de défaut P1-C17 (« POST d'écriture sans compteur ») que T-048e a corrigé — mais en dehors du périmètre `/api/public`.
  - Même famille : `src/app/api/erreurs/route.ts:45` (`await request.json()` sans borne, mais **session requise** via `verifierDroit` → dégradé en P3).

### P2

- **[P2-1] Écritures v1 plafonnées au quota LECTURE (120/min) au lieu de 30/min**
  - `src/app/api/public/v1/billets/route.ts:92`, `src/app/api/public/v1/evenements/route.ts:93`, `src/app/api/public/v1/demandes-amelioration/route.ts:16` : `verifierDebitProbleme(...)` sans 3ᵉ argument → `ConfigDebit = DEFAUT_LECTURE` (`src/lib/limiteur-api-publique.ts:170`).
  - Déjà signalé P2-1 par l'audit T-048h : **le WIP en cours ne corrige que les 3 routes non v1** (cf. §4), l'incohérence v1/non-v1 subsiste.
- **[P2-2] SELECT non bornés sur les 5 GET non v1** — coût + export massif, y compris PII :
  - `src/app/api/public/contacts/route.ts:19` — `db.select().from(contacts)` : table entière, colonnes `nom/email/telephone/adresse/siret` (RGPD), **pas de `limit`**, à 120/min par IP ;
  - `src/app/api/public/billets/route.ts:21-24`, `src/app/api/public/evenements/route.ts:25-28`, `src/app/api/public/lieux/route.ts:16`, `src/app/api/public/demandes-amelioration/route.ts:39-44` — mêmes listes complètes sans `limit`.
  - Les routes `/v1/*` font toutes `limit(limite + 1)` avec `limite` 1–100 (`api-publique-v1.ts:10-11`) : le non-v1 est le seul angle mort.
- **[P2-3] Notification email Brevo déclenchée par toute écriture de feedback, sans réservation de quota**
  - `src/lib/notification-feedback.ts:61-74` : `fetch(api.brevo.com)` direct, **sans passer par `src/lib/brevo-quota.ts`** (contrairement à `/api/brevo/reserver-envoi`), uniquement `catch` best-effort.
  - Volume : `POST /api/public/demandes-amelioration` (30/min sous WIP) + `POST /api/public/v1/demandes-amelioration` (120/min aujourd'hui, P2-1) → jusqu'à ~150 emails/min/IP si `BREVO_CLE_API_TRANSACTIONNEL` + `FEEDBACK_EMAIL_DESTINATAIRE` sont configurés (`notification-feedback.ts:23-28`), et multiplié par le nombre d'IP (pas de quota global côté feedback).
- **[P2-4] Clé de débit bâtie sur la 1ʳᵉ valeur de `X-Forwarded-For`**
  - `src/lib/limiteur-api-publique.ts:117-124` : premier élément de la liste retenu. Si un proxy _append_ l'IP réelle au lieu de réécrire l'en-tête, un attaquant qui injecte des valeurs XFF fictives change de clé à chaque requête → **contournement total du plafond par IP** (le 2ᵉ niveau `clientId` ne compense que pour les requêtes porteuses d'un jeton).
  - Même convention que `src/app/api/auth/login/route.ts` et `src/lib/audit.ts` (donc préexistant à T-048e) → **à confirmer sur la config Traefik** (`infra/docker-compose.yml`, labels Traefik) avant de trancher la sévérité.

### P3

- **[P3-1]** `GET /api/public/demandes-amelioration` (`route.ts:39-44`) : liste complète non bornée, mais protégée par session + MATRICE et plafond 360/min.
- **[P3-2]** `src/app/api/erreurs/route.ts:45` : `await request.json()` sans borne de taille (session obligatoire, `verifierDroit` `:42`) — même défaut de corps non borné que P1-C15 mais hors périmètre anonyme.
- **[P3-3]** `GET /api/public/docs` (`docs/route.ts:54-556`) : régénère 5× `z.toJSONSchema` à chaque appel — CPU anonyme **borné** à 360/min (`:48-51`), le commentaire le couvre explicitement. Aucune auth : document public assumé.
- **[P3-4]** Limiteur en mémoire : perdu au redémarrage, non partagé entre instances derrière un répartiteur (limite **documentée** dans `limiteur-api-publique.ts:7-12`), mémoire bornée 10 000 clés (`:46`).
- **[P3-5]** Fuite d'information minime et standard : `401 "Jeton invalide, expiré ou absent"` vs `403 "Scope insuffisant"` (`autorisation.ts:339-348`) distingue un jeton signé valide mais non scopeé d'un jeton invalide — aucun détail de signature ni de `clientId` renvoyé.

### INFO

- **[INFO-1]** Couverture T-048e **totale** : 11/11 fichiers, 16/16 handlers, import `limiteur-api-publique` présent dans chaque fichier (grep 11/11). Le commit `5ba1d86` a touché exactement ces 11 `route.ts`.
- **[INFO-2]** Formats d'erreur conformes aux conventions : non-v1 = `{ error }` JSON ; v1 = RFC 7807 `application/problem+json` (`api-publique-v1.ts:57-64`) ; 429 v1 = problem+json + `retry-after` (`limiteur-api-publique.ts:205-228`).
- **[INFO-3]** `src/proxy.ts:62` : `/api/public` est explicitement dans `CHEMINS_PUBLICS` (jamais de session) — l'auth y est bien celle du jeton, vérifiée dans chaque route.
- **[INFO-4]** `docs` et `v1/demandes-amelioration` n'ont **aucun contrôle de scope** : choix produit documenté dans les commentaires (`docs/route.ts:46`, `v1/demandes-amelioration/route.ts:13-14`) — un canal de feedback n'est pas lié à une table.
- **[INFO-5]** Tests exécutés en lecture : `npx.cmd vitest run` sur `src/lib/limiteur-api-publique.test.ts`, `src/app/api/public/demandes-amelioration/route.test.ts`, `src/app/api/public/contacts/route.test.ts` → **3 fichiers, 29 tests, 29 OK** (427 ms).

---

## 4. WIP en cours (non committé) — décrit sans rien modifier

`git status --porcelain -- src/app/api/public/` :

```
 M src/app/api/public/billets/route.ts
 M src/app/api/public/demandes-amelioration/route.test.ts
 M src/app/api/public/demandes-amelioration/route.ts
 M src/app/api/public/evenements/route.ts
?? src/app/api/public/contacts/route.test.ts
```

Contenu des diffs (`git diff`) :

1. **`billets/route.ts`** — le `POST` passe de `verifierDebit(request, "public:billets:ecriture")` (défaut = 120/min) à `verifierDebit(request, "...", DEFAUT_ECRITURE)` (30/min) + import de `DEFAUT_ECRITURE`.
2. **`evenements/route.ts`** — identique sur le `POST` : quota d'écriture explicite `DEFAUT_ECRITURE`.
3. **`demandes-amelioration/route.ts`** — identique sur le `POST`, avec commentaire mis à jour (« quota d'écriture explicite DEFAUT_ECRITURE (30 requêtes / 60 s) »).
4. **`demandes-amelioration/route.test.ts`** — le test 429 écriture bascule de `DEFAUT_LECTURE.maxRequetes` (121ᵉ requête) à `DEFAUT_ECRITURE.maxRequetes` (31ᵉ requête) ; commentaire du test mis à jour (correction du P2-1 de l'audit T-048h).
5. **`contacts/route.test.ts` (non tracké, nouveau)** — 3 tests de débit sur `GET /api/public/contacts` : nominal 200, 429 `{ error }` sans fuite de la clé/IP, indépendance des compteurs par IP.

**Lecture** : ce WIP corrige le P2-1 **uniquement sur les routes non v1**. Les 3 POST `/api/public/v1/*` restent au défaut `DEFAUT_LECTURE` (voir P2-1) — incohérence à arbitrer (corriger aussi v1, ou acter 120/min pour v1).

Vérification : `npx.cmd vitest run` sur les 3 fichiers de tests impactés → **29/29 OK** (le WIP est cohérent avec ses tests).

---

## 5. Conventions AGENTS.md — conformité

| Convention                                                    | Constat                                                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `verifierDroit` / `verifierDroitApiPublique` en tête de route | ✅ respecté partout (débit T-048e inséré **avant** l'auth, comme demandé par le docstring `limiteur-api-publique.ts:156-158`)        |
| Scopes fermés `table:droit` (`api-publique-scopes.ts`)        | ✅ `estAutoriseParScope` (`autorisation.ts:312-318`) sur toutes les routes à table ; `lieux:ecriture` absent de la liste fermée (D3) |
| Validation zod `validerCorps`                                 | ✅ sur les 6 handlers d'écriture ; corps borné 64 Ko (`lireCorpsJson`) avant parse                                                   |
| Erreurs JSON `{ error }`                                      | ✅ non-v1 ; RFC 7807 sur v1 (exception documentée `api-publique-v1.ts:68`)                                                           |
| `clientId === CLIENT_ID`                                      | ✅ `autorisation.ts:327`                                                                                                             |
| Degré de couverture du débit                                  | ✅ 1ʳᵉ instruction des 16 handlers, avant jeton et avant corps                                                                       |

---

## 6. Questions pour COORD1

1. **WIP en cours** : le correctif `DEFAUT_ECRITURE` sur les 3 routes non v1 est-il à commitér en l'état (qui ? quel message ?), et faut-il **étendre le même correctif aux 3 POST `/api/public/v1/*`** (P2-1) dans la même passe — sachant que T-048e est locké ?
2. **SELECT non bornés (P2-2)** : faut-il imposer un `LIMIT` par défaut sur les 5 GET non v1 ? C'est un **changement de contrat API** pour les clients existants (liste tronquée) — arbitrage produit nécessaire ; alternative : déprécier le non-v1 au profit de `/v1/*`.
3. **P1-hors périmètre** : `POST /api/questionnaires/[id]/reponses` (écriture anonyme, 0 limiteur, corps non borné) — ouverture d'une tâche dédiée (type T-048e) ou hors scope de la vague 1 ?
4. **XFF (P2-4)** : confirmer le comportement Traefik (réécriture ou append de `X-Forwarded-For`) avant de durcir `ipCliente()` ; à décider avec `devops-sec`.
5. **Quota Brevo (P2-3)** : le feedback par email doit-il passer par `src/lib/brevo-quota.ts` (réservation) comme `/api/brevo/reserver-envoi`, ou accepter le best-effort actuel ?
6. **Tests manquants** : `contacts/route.test.ts` existe en WIP mais aucun test de débit n'a été trouvé pour `docs`, `lieux`, `v1/*` (hors tests unitaires du limiteur) — faut-il exiger un test 429 par route avant QA ?

---

**Statut : AUDIT FAIT** — 11 routes auditées, 0 route `/api/public/*` hors couverture T-048e, 0 P1 dans le périmètre, 1 P1 candidate hors périmètre, 4 P2, 5 P3, 5 INFO.
