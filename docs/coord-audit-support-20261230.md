# Audit P1 lecture seule — Routes `src/app/api/support/**` (2026-12-30)

- **Périmètre** : `src/app/api/support/**` (famille libérée par l'annulation de T-005).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-support-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/support/**`, 3 fichiers, tous `route.ts`)

```
src/app/api/support/
└── tickets/
    ├── route.ts                      GET (L14-31) / POST (L33-59)
    └── [id]/
        ├── route.ts                  GET (L5-23)
        └── messages/
            └── route.ts              POST (L9-45)
```

Aucun autre fichier (pas de `page.tsx`, pas de sous-route DELETE/PATCH, pas de `favicon`/`middleware` local).

### Contrôle des locks (27 fichiers `docs/lock-*.md` au moment du scan)

- **Grep du périmètre** : `support|ticket|sav-registre|sav/` (insensible à la casse) sur `docs/lock-*.md` → **1 seule occurrence** : `docs/lock-audit-4035-stripe-webhook.md:7` — « exclus : zones interdites contacts/documents/**prospection/support**/vitrine-informations/… », c'est-à-dire une **exclusion**, pas une couverture. Grep `src/app/api/support` → **0 occurrence**.
- **Locks actifs (statut locké/Locké/LOCKÉ/locke) : 15** — `lock-t023`, `lock-t024`, `lock-t025`, `lock-t026`, `lock-t027`, `lock-t029`, `lock-t030`, `lock-t031`, `lock-t032`, `lock-t033`, `lock-audit-4035-stripe-webhook`, `lock-audit-e9ad-echanges-id-route`, `lock-audit-efje-donnees-demo`, `lock-audit-modules-client-postfix`, `lock-audit-store-activer-executer-postfix` — **tous hors périmètre** (cibles : jetons/limiteur/migration/registre-cache/Brevo/modules-client/erreurs/stripe/echanges/démo/store).
- **Locks libérés : 12** (`t004`, `t007`, `t010` ×2, `t022`, `t028`, `t034`, `audit-k9t4-webhooks-lib`, `audit-lib-api-publique-v1`, `audit-public-docs`, `audit-registre-cache-postfix`, `audit-store-modules-commandes`).
- **T-005** : `docs/coord-tasks.md:19` → statut **ANNULE** (« Lot30 batch abandonné — lock lot30 libéré, routes disponibles pour audits individuels ») ; le fichier `lock-lot30-prospection-support-webhooks-vitrine-recherche.md` **n'existe plus** (nettoyage T-026) → l'ancienne zone interdite `support/` n'est plus verrouillée.

**Résultat : 0 route exclue, aucun conflit de lock, périmètre intégralement auditable (3/3 routes).**

---

## Méthode

- **Fichiers lus (intégral)** : les 3 routes du périmètre ; en contexte : `src/lib/sav-registre.ts` (106 l., proxy HTTP), `src/lib/autorisation.ts` (MATRICE `tickets` L171-178, `verifierDroit` L286-302), `src/lib/rbac-middleware.ts` (L41), `src/lib/validation.ts` (`ticketSchema` L405-410, `messageTicketSchema` L437-445, `validerCorps` L739-751), `src/lib/sav-quota.ts` (L14-26), `src/lib/whatsapp.ts` (L95-129) ; côté registre central (contre-preuve des replis de codes) : `src/app/api/sav/tickets/route.ts`, `src/app/api/sav/tickets/[id]/route.ts`, `src/app/api/sav/tickets/[id]/messages/route.ts`.
- **Grille** : 1) auth/RBAC, 2) validation corps zod (+ dates `AAAA-MM-JJ` si pertinent), 3) idempotence/suppression, 4) exposition (fuite d'info, méthodes HTTP, erreurs JSON `{ error }`).
- **Légende** : **P1** = exploitable sans condition rare (isolation/accès) · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention·sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Route A — `GET|POST /api/support/tickets`

`src/app/api/support/tickets/route.ts` (60 lignes)

### Points solides (non retenus comme constat)

- **Auth/RBAC en tête** : `verifierDroit(request, "tickets", "lecture"|"ecriture")` en première instruction, `refus` retourné tel quel (`route.ts:15-16`, `route.ts:34-35`) → 401 `{error:"Non authentifié"}` / 403 `{error:"Non autorisé"}` (`autorisation.ts:294,298`), deny-by-default (`estAutorise` `autorisation.ts:277-279`).
- **Double couche RBAC** : `rbac-middleware.ts:41` mappe `/api/support/tickets` → table `tickets` (403 `rbac-middleware.ts:108-110`) indépendamment de la route.
- **MATRICE commentée** : `autorisation.ts:171-178` documente l'usage double (registre = vue /sav, conteneur = page /support) ; seuls `administrateur` et `gestionnaire` → `mc`/`artiste`/`pilotage`/`editeur` en 403 (échec fermé).
- **Validation corps zod** : `ticketSchema.omit({clientId:true})` via `validerCorps` → 400 `{error}` (`route.ts:37-43`) ; `sujet` 1-200, `description` ≤5000, `priorite` enum fermé (`validation.ts:405-410`). **Aucun champ date → règle `AAAA-MM-JJ` non pertinente ici.**
- **D13 appliqué** : registre absent/injoignable → 503 JSON `{error}` (`route.ts:23-28, 47-52`), `AbortSignal.timeout(5000)` + `catch` → `undefined` (`sav-registre.ts:44-52`), aucun rethrow.
- **Notification non bloquante** : `.catch(console.error)` (`route.ts:54-57`) ; `notifierGroupesWhatsapp` tolère l'absence de config WhatsApp (`whatsapp.ts:99-101`) et logge les échecs par groupe sans remonter (`whatsapp.ts:120-127`).
- **Pas de fuite `clientId`** : le proxy injecte son propre `CLIENT_ID` env (`sav-registre.ts:91`), jamais celui du navigateur.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | P3 | `src/app/api/support/tickets/route.ts:39` (idem `messages/route.ts:19`) | **`await request.json()` hors `try/catch`** : un corps non-JSON (ou `Content-Type` vide) lève une exception → **500 Next non conforme** à la convention « erreurs JSON `{ error }` » (AGENTS.md), au lieu d'un 400. Pattern repo-wide, mais constaté ici. | Envelopper dans un helper `lireCorps(request)` → 400 `{error:"Corps JSON invalide"}` sur `SyntaxError`. |
| A2 | P3 | `route.ts:33-59` | **POST non idempotent** : aucun identifiant client ni verrou ; un double-clic sur « Ouvrir un ticket » (`src/app/support/nouveau-ticket-form.tsx:24`) ou un retry réseau crée 2 tickets + 2 notifications WhatsApp. La MATRICE et la quota n'y font rien (quota non bloquant, `sav-quota.ts:14-16`). | Accepter un `idempotencyKey` (ou dédup `clientId+sujet+fenêtre courte`) ; anti-double-submit côté formulaire suffirait en P3. |
| A3 | P3 | `route.ts:56` → `src/lib/whatsapp.ts:121` | **`sujet` utilisateur interpolé brut dans le message WhatsApp** (`Nouveau ticket support ouvert : ${sujet}`, 200 car max) : un gestionnaire/attquant authentifié peut rédiger un message d'apparence officielle dans le groupe admin (phishing interne, faux « paiement reçu… »). Pas d'identifiant de ticket dans le message → non traçable. | Préfixer avec l'ID ticket + tronquer à ~80 car, ex. `Nouveau ticket ${cree.id} : ${sujet.slice(0,80)}`. |
| A4 | INFO | `route.ts:30` | Dégradation partielle silencieuse : `quota ?? null` — si `/api/sav/quota` échoue mais que la liste aboutit, l'utilisateur reçoit 200 avec `quota:null` sans signal (le reste de D13 documente le repli). | Loguer le repli quota ou renvoyer `{tickets, quota, quotaDisponible:false}`. |
| A5 | INFO | `route.ts:33-59` + `src/lib/sav-quota.ts:14-16` | **Aucun rate-limit** sur l'ouverture de ticket : le quota mensuel est explicitement « jamais bloquant » (signal d'affichage seulement) et aucun appel au `limiteur` (cohérent avec le constat T-022 : `/api/support/*` hors périmètre du limiteur) → flooding de tickets + notifications WhatsApp possible par un compte `gestionnaire` compromis. | Brancher `limiteur` (palier SAV) en P3 si le spam devient un risque opérationnel ; le comportement actuel est documenté. |
| A6 | INFO | `route.ts:25,49` | Message 503 unique « Registre central injoignable **ou non configuré** » : mélange indisponibilité transitoire et défaut de config (`REGISTRE_URL`/`CLIENT_ID` absents, `sav-registre.ts:29-34`) → impossible à distinguer en monitoring. | Séparer 503 (injoignable/timeout) de 500/503-config (alarme de déploiement). |

**Route A : 0 P1 / 0 P2 / 3 P3 / 3 INFO.**

---

## Route B — `GET /api/support/tickets/[id]`

`src/app/api/support/tickets/[id]/route.ts` (23 lignes)

### Points solides

- **Auth en tête** : `verifierDroit(request,"tickets","lecture")` (`route.ts:9-10`) avant tout appel registre → 401/403 JSON corrects.
- **Aucune donnée locale** : pas de DB, pas de session exposée ; le corps renvoyé est celui du registre.
- **Pas de `supprimerParId` / PATCH ici** : la route n'expose que GET — la règle 404/409 du helper n'est **pas pertinente** (le PATCH de statut/priorité vit uniquement côté central, `src/app/api/sav/tickets/[id]/route.ts:43-75`, qui renvoie bien 404 `route.ts:71`).
- **Aucun champ date** → règle `AAAA-MM-JJ` non pertinente.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | **P2** | `route.ts:12-13` → `src/lib/sav-registre.ts:69` → central `src/app/api/sav/tickets/[id]/route.ts:22-25` | **`id` interpolé sans `encodeURIComponent` dans une URL porteuse d'un paramètre de sécurité** : `id = "<ticketVICTIME>?clientId=<clientVICTIME>&z="` produit `…/tickets/<id>?clientId=VICTIME&z=?clientId=<nous>` ; `searchParams.get("clientId")` (central `route.ts:13`) renvoie la **première** valeur → le contrôle `ticket.clientId !== clientId` (central `route.ts:23-24`) valide le clientId de la victime → **lecture trans-locataire du ticket + de tous ses messages** (données personnelles), proxy par un simple `GET`. Condition : session `administrateur`/`gestionnaire` sur *un* conteneur + connaissance de 2 UUIDv4 (ticket + client) — non exposés publiquement aujourd'hui (grep `clientId` dans `src/app/api/public` → 0 occurrence), d'où P2 et non P1 ; **devient P1 dès qu'un `clientId` ou un `ticketId` fuit** (log, support, export). Même racine : path traversal `id="x/../../…"` reste possible (`fetch` normalise `..`). | `encodeURIComponent(id)` dans `sav-registre.ts:69` (+ `:59`, `:77`, `:101`) **et** validation `z.string().uuid()` du param en tête de route ; côté central, exiger un `clientId` unique (`getAll("clientId").length===1`). |
| B2 | **P2** | `route.ts:15-20` + `src/lib/sav-registre.ts:48` | **Effondrement de tous les codes centraux en 503** : central 404 `Introuvable` (`sav/tickets/[id]/route.ts:17`), 403 client mismatch (`:24`), 4xx/5xx et timeout → `reponse.ok === false` → `undefined` → **503 « Registre central injoignable, non configuré, ou ticket introuvable »** (`route.ts:17-18`). Conséquences : (a) un ticket inexistant renvoie 503 au lieu de 404 (impossible de distinguer « pas de ticket » d'« incident »), (b) **le 403 de garde trans-locataire du central devient un 503 silencieux** → une tentative de lecture croisée ne laisse aucune trace différenciée, (c) le monitoring voit de l'indisponibilité sur des 404. | Faire remonter le statut réel via `appelRegistre` (type `{statut, corps}` ou erreur typée) : 404→404, 403→404/403, timeout→503. |
| B3 | P3 | `route.ts:12-13` | **`id` jamais validé en UUID** : `/api/support/tickets/abc` → URL centrale malformée → 503 (via B2) au lieu d'un 400/404 ; aucun `idSchema` dans le périmètre (grep `validation.ts` : aucun schéma de param UUID, cf. constat équivalent P2-1 du rapport `coord-coord-20261230-015556-9310-report.md:66`). | `const id = z.string().uuid().safeParse(params.id)` → 400/404 JSON. |
| B4 | INFO | `route.ts:17` | Le libellé d'erreur expose à l'utilisateur final l'existence et l'état du « registre central » (architecture de déploiement + cause racine). Faible (réservé aux rôles admin/gestionnaire), mais sur-uniforme. | Message générique côté client : « Ticket introuvable ou service indisponible », détail en log serveur. |

**Route B : 0 P1 / 2 P2 / 1 P3 / 1 INFO.**

---

## Route C — `POST /api/support/tickets/[id]/messages`

`src/app/api/support/tickets/[id]/messages/route.ts` (45 lignes)

### Points solides

- **Auth en tête** : `verifierDroit(request,"tickets","ecriture")` (`route.ts:13-14`) avant lecture corps/params → 401/403 JSON corrects (couche middleware `rbac-middleware.ts:41` en plus).
- **Validation corps zod** : `messageTicketSchema.pick({contenu:true})` → 400 `{error}` (`route.ts:17-23`) ; `contenu` trim 1-5000 (`validation.ts:444`). **Pas de champ date → `AAAA-MM-JJ` non pertinent.**
- **`auteurNom` non spoofable côté client** : la route le force depuis la table `utilisateurs` (`route.ts:26-30,34`) au lieu du corps — contrairement au central qui accepte `d.auteurNom` (`sav/tickets/[id]/messages/route.ts:41,46`). Bonne pratique.
- **Isolation en écriture préservée** : le proxy envoie toujours `CLIENT_ID` env dans le corps (`sav-registre.ts:104`), et le central exige `ticket.clientId === d.clientId` sinon **403** (`sav/…/messages/route.ts:36-39`) → une tentative d'écriture trans-locataire est refusée (contrairement à B1 en lecture).
- **Réponse 201** avec l'enregistrement créé (`route.ts:44`), erreurs JSON `{error}` partout.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | P3 | `route.ts:16,32` → `src/lib/sav-registre.ts:101` | **`id` interpolé sans encodage dans l'URL POST central** (`/api/sav/tickets/${id}/messages`) : l'écriture trans-locataire est bloquée par le contrôle de corps du central (voir ci-dessus), mais le path traversal reste ouvert (`id="foo/messages/../.."` normalise vers `POST /api/sav/tickets`, autres chemins centraux atteignables en écriture) — surface d'attaque inutile sur un proxy serveur→serveur. | `encodeURIComponent(id)` + validation UUID du param (correctif commun avec B1). |
| C2 | P3 | `route.ts:25` | **`obtenirSession(request)!` (assertion non nulle)** : sûr aujourd'hui (`verifierDroit` garantit une session, `autorisation.ts:291-295`) mais fragile : toute évolution où `verifierDroit` renverrait `null` sans session (ex. auth par jeton API publique) provoquerait un 500 runtime au lieu d'un 401. | `const session = obtenirSession(request); if (!session) return 401;` (défense en profondeur). |
| C3 | P3 | `route.ts:19` | **`await request.json()` hors `try/catch`** → corps non-JSON = 500 Next non JSON (même constat A1, applicable ici aussi). | Helper `lireCorps` → 400 `{error}`. |
| C4 | P3 | `route.ts:16-35` | **Aucun contrôle d'existence/appartenance du ticket avant le `SELECT` local** : la requête DB (`route.ts:26-30`) tourne toujours, même si `id` est malformé, inexistant ou étranger au conteneur ; l'échec n'est détecté qu'après coup via le repli 503 central (B2) — pas de 404 local. De plus **aucun rate-limit** : un `gestionnaire` peut écrire un nombre illimité de messages (le quota SAV ne compte que les tickets, `sav-quota.ts:60-69`). | Valider `id` (UUID) avant la requête ; reporter le 404 central tel quel (lien avec B2) ; rate-limit léger par session si le spam interdevient un risque. |
| C5 | INFO | `route.ts:34` | `utilisateur?.nom` peut être `undefined` (compte supprimé mais session encore valide 12 h) → message créé **sans `auteurNom`**, silencieusement, sans trace d'incident. | Repli `auteurNom ?? "MIDAS"` ou log. |

**Route C : 0 P1 / 0 P2 / 4 P3 / 1 INFO.**

---

## Constats transverses (hors route, impacts le périmètre)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | P3 | `src/lib/sav-registre.ts` (glob `src/**/*.test.ts`) | **Zéro test sur le périmètre** : grep `support|sav-registre` dans `*.test.ts` → 1 seule occurrence, `src/lib/whatsapp.test.ts:33` (déclencheur). La construction des URL (`sav-registre.ts:59,69,77,101`) — cœur du constat B1/C1 — n'est testée nulle part. | Tests unitaires avec `fetch` stubé : encodage de l'`id`, repli `undefined`, propagation du statut (pattern « logique pure + stubs env » d'AGENTS.md). |
| T2 | P3 | `src/lib/autorisation.ts:171-178` vs `src/app/api/sav/tickets/route.ts:14-15` | **Dissension commentaire/MATRICE sur `editeur`** : le commentaire de la MATRICE parle de « vue /sav » côté registre et la route centrale dit « interface centrale authentifiée par session, **équipe MIDAS** » or la MATRICE `tickets` n'accorde les droits qu'à `administrateur`/`gestionnaire` — le rôle `editeur` (équipe MIDAS, non assignable via l'UI) est **exclu** de `/sav`. Soit le commentaire est faux, soit le bon compte MIDAS n'est pas `editeur`. | Vérifier l'intention : accorder `editeur: ["lecture","ecriture"]` sur `tickets` ou corriger les deux commentaires. |
| T3 | INFO | `src/app/api/sav/tickets/route.ts:16-26` (contexte) | Le central accepte `?clientId=` **sans aucune authentification** (« le registre fait confiance au réseau interne », `:48-50`) : le proxy `/api/support/*` est donc le **seul** garde-fous de locataire — ce qui rend B1 (injection sur ce même paramètre) critique. | Encodage + UUID (B1) et/ou jeton signé conteneur→registre à terme. |
| T4 | INFO | périmètre | **`supprimerParId` non pertinent** : aucune route DELETE/PATCH dans `src/app/api/support/**` (les clôtures/changes de statut ne se font que côté central, `sav/tickets/[id]/route.ts:43-75`, avec 404 `:71` et 400 « Rien à mettre à jour » `:58`). Rien à vérifier sur 404/409 ici. | — |
| T5 | INFO | `validation.ts:405-410,437-445` | **Dates `AAAA-MM-JJ` non pertinentes** : aucun champ date dans `ticketSchema` ni `messageTicketSchema` (seuls `sujet/description/priorite/contenu` + `createdAt` serveur). | — |
| T6 | INFO | les 3 routes | **Méthodes non exportées** (GET/POST uniquement) : Next.js renvoie un 405 texte/HTML par défaut, pas `{ error }` — écart mineur à la convention « erreurs JSON ». | Optionnel : wrapper 405 JSON global. |

---

## Bilan global

| Sévérité | Nb |
|----------|----|
| **P1** | **0** |
| **P2** | **2** |
| **P3** | **10** |
| **INFO** | **9** |
| **Total** | **21** |

**0 P1 / 2 P2 / 10 P3 / 9 INFO** — répartition par route : Route A `tickets` = 0/0/3/3 ; Route B `[id]` = 0/2/1/1 ; Route C `[id]/messages` = 0/0/4/1 ; transverse = 0/0/2/4 (T1, T2 / T3-T6).

### Les 2 P2 à corriger en priorité (aucun GO demandé, audit lecture seule)

1. **B1 — injection de paramètre `clientId` par `id` non encodé** (`sav-registre.ts:69`, et symétriquement `:59,77,101`) : contournement de l'isolation locataire en lecture sur le registre. Fix : `encodeURIComponent(id)` + validation UUID du param, contrôle `clientId` unique côté central.
2. **B2 — effondrement 404/403 → 503** (`support/tickets/[id]/route.ts:15-20` + `sav-registre.ts:48`) : masque les 404 métier et les 403 de garde trans-locataire. Fix : propager le statut HTTP réel du registre.

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-support-20261230.md` créé/édité ; aucun fichier `src/` lu en écriture ; aucun lock posé ni libéré ; aucun commit ; aucune commande npm ; zones T-004 (RGPD/GED) non touchées ; **aucune question posée à l'utilisateur**.
