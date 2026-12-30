# Audit P1 lecture seule — Routes `src/app/api/sav/**` (2026-12-30)

- **Périmètre** : routes du registre central `src/app/api/sav/**` (4 fichiers, 6 handlers), modèle trans-locataire selon `docs/coord-audit-support-20261230.md`.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-sav-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Légende** : **P1** = exploitable sans condition rare (aujourd'hui ou dès l'ouverture du proxy, voir T1) · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention·sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/sav/**`, 4 fichiers `route.ts`, 6 handlers)

```
src/app/api/sav/
├── quota/
│   └── route.ts                  GET   (L6-14)
└── tickets/
    ├── route.ts                  GET   (L16-46) / POST (L51-88)
    └── [id]/
        ├── route.ts              GET   (L8-38) / PATCH (L43-75)
        └── messages/
            └── route.ts          POST  (L12-62)
```

Aucun autre fichier (pas de `page.tsx` local, pas de `DELETE`, pas de sous-route supplémentaire ; la page UI du registre vit dans `src/app/sav/` et consomme ces API).

### Contrôle des locks — scan LIVE (les locks ont CHANGÉ pendant l'audit : nettoyage automatique `2026-12-30T15:06:42Z` puis réclamations ; 3 fichiers `lock-*` créés pendant le scan)

- **Grep du périmètre, TOUS les locks y compris untracked** (`grep -i "sav"` sur `docs/lock-*.md`) → **1 seule occurrence** : `docs/lock-audit-hdz4-support-tickets-id.md:7` — imports directs `src/lib/sav-registre.ts` ; périmètre déclaré = `src/app/api/support/tickets/[id]/*` (**hors** `src/app/api/sav/**`) ; statut final **libéré** (nettoyage auto 15:06:42Z, cf. ligne 9 du fichier).
- **Grep `api/sav|proxy.ts|sav-registre`** → 2 occurrences : `lock-audit-hdz4-support-tickets-id.md:7` (ci-dessus, libéré) et `lock-audit-registre-cache-postfix.md:16` (« Contexte lu : `src/lib/*-registre.ts`, `src/proxy.ts` » — contexte de lecture, statut **libéré**). **Aucun lock actif ne cible `src/app/api/sav/**`, `src/lib/sav-registre.ts` ou `src/proxy.ts`.**
- **Locks actifs au moment du dernier scan (11)** : `lock-audit-k3m9-webhooks-dispatch`, `lock-audit-hdz4-store-signalements-id`, `lock-t035-modules-client`, `lock-audit-hdz4-chatter-mentions-lu`, `lock-audit-efje-feature-flags`, `lock-audit-4035-stripe-lib`, `lock-audit-3ouu-cles-api-route`, `lock-t025-migration-doublon-0022`, `lock-t024-limiteur-multi-instance`, `lock-audit-v0hf-budget-id`, (+ réclamations en cours) — **tous hors périmètre** (cibles : webhooks/dispatch, store signalements/revue, modules-client, chatter mentions, feature flags, stripe lib, cles-api route, migration 0022, limiteur, budget).
- Ancien lock `audit-sav-registre-proxy` (mentionné dans `docs/coord-20261229-153000-q7z2-report.md:35`, périmètre `src/app/api/sav/**` + `sav-registre.ts` + `proxy.ts`) **n'existe plus** (nettoyage T-026) : le périmètre est libre.

**Résultat : 0 route exclue, aucun conflit de lock, périmètre intégralement auditable (4/4 fichiers, 6/6 handlers).**

---

## Méthode et contexte d'architecture (indispensable à la lecture des constats)

- **Fichiers lus (intégral)** : les 4 routes ; en contexte : `src/proxy.ts` (106 l., middleware applicatif Next 16), `src/lib/rbac-middleware.ts` (113 l.), `src/lib/autorisation.ts` (MATRICE `tickets` L171-178, `verifierDroit` L286-302), `src/lib/validation.ts` (`ticketSchema` L405-410, `ticketMajSchema` L412-415, `messageTicketSchema` L437-445, `validerCorps` L739-751), `src/lib/sav-quota.ts`, `src/lib/sav-registre.ts` (proxy conteneur→central), `src/lib/cle-interne.ts`, `src/app/api/cles-api/route.ts`, `src/app/api/brevo/reserver-envoi/route.ts` (patrons d'auth S2S), `drizzle.config.ts`.
- **Grille** : 1) auth/RBAC, 2) isolation trans-locataire (flux complet), 3) validation zod + erreurs JSON, 4) exposition (fuite d'info, méthodes, limites).
- **Le fait central à connaître avant tout** : les 4 routes sont protégées **aujourd'hui** par le proxy applicatif, **pas par elles-mêmes**.
  - `src/proxy.ts:73-75` + `:84-87` : `/api/sav/**` **n'est pas** dans `CHEMINS_PUBLICS` (`proxy.ts:8-63`) → toute requête **sans cookie `session` central valide reçoit 401** avant d'atteindre la route.
  - `src/proxy.ts:96-99` + `rbac-middleware.ts:40` : si la requête **a** une session, le filet RBAC centralisé mappe `/api/sav/tickets` → table `tickets` (MATRICE : `administrateur`/`gestionnaire` seuls, `autorisation.ts:175-178`) → 403 pour tout autre rôle. **`/api/sav/quota` n'a PAS de préfixe RBAC** (seul `/api/sav/tickets` est listé, `rbac-middleware.ts:40`) → voir constat D1.
  - Conséquence double : (a) **le seul « secret » qui protège réellement le central est l'absence de session** — or les appels légitimes conteneur→registre (`src/lib/sav-registre.ts:36-53`) n'envoient **aucun cookie, aucun en-tête, aucun secret** → **401 systématique → `undefined` → repli 503 silencieux sur `/api/support/*`** : la fonctionnalité D13 SAV est **cassée en l'état** (panne latente déjà tracée : `q7z2-report.md` P1.1, `cvc4-report.md` F10/F12, `22s8-report.md`) ; (b) **la protection repose entièrement sur un 401 qui tue la fonctionnalité** — le correctif le plus probable (exempter `/api/sav` comme `/api/cles-api` et `/api/brevo/reserver-envoi`, cf. `proxy.ts:16-19,55-58`) **ouvre les routes SAV sans qu'aucune d'elles n'ait la moindre authentification de l'appelant** (aucune clé interne type `refuserSiCleInterneInvalide`, `cle-interne.ts:9-31`, ni signature HMAC type `brevo/reserver-envoi/route.ts:53-72,99-141`).
- **Le `clientId` n'est jamais authentifié** : c'est un **simple paramètre de requête (GET) ou de corps (POST), auto-déclaré par l'appelant**, validé en format UUID seulement dans les corps zod (`validation.ts:406,442`) et **pas du tout** dans les query params (`quota/route.ts:7`, `tickets/route.ts:17`, `[id]/route.ts:13`). Aucun jeton registre, aucun secret, aucune liaison session↔clientId nulle part dans les 6 handlers.

---

## Route A — `GET|POST /api/sav/tickets`

`src/app/api/sav/tickets/route.ts` (88 lignes)

### Points solides

- **Branche « interface centrale » authentifiée** : `verifierDroit(request, "tickets", "lecture")` en tête de la branche sans `clientId` (`route.ts:28-29`) → 401/403 JSON (`autorisation.ts:294,298`), deny-by-default (`:277-279`).
- **Double couche proxy** : filet RBAC centralisé sur le préfixe (`proxy.ts:96-99`, `rbac-middleware.ts:40,108-110`).
- **Validation corps zod** sur POST : `ticketSchema` via `validerCorps` → 400 `{error}` (`route.ts:52-55`) ; `clientId` forcé en `z.string().uuid()` (`validation.ts:406`), `sujet` 1-200, `description` ≤5000, `priorite` enum fermé (`:407-409`).
- **Existence du client vérifiée** : 404 `{error:"Client introuvable"}` si UUID inconnu (`route.ts:58-65`).
- **Pas de 503 silencieux côté central** : aucune route du périmètre ne renvoie 503 ; 400/403/404/201 en JSON `{error}`/objet. Les replis 503 sont côté **conteneur** (`src/app/api/support/*`, cf. rapport support B2).
- Projection explicite sans `description` sur la liste centrale (`route.ts:31-40`) vs `select()` complet sur la branche conteneur (`:20-25`, cohérent : le conteneur a besoin de ses propres descriptions).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | **P1 (latent)** | `route.ts:17-26` | **Branche `?clientId=` sans la moindre authentification ni liaison d'identité** : ni `verifierDroit`, ni session, ni clé interne (`refuserSiCleInterneInvalide` absent), ni UUID validé sur le param. Le `clientId` est **auto-déclaré** : tout appelant qui atteint la route lit **la liste complète (description incluse) de TOUS les tickets de n'importe quel locataire**. Neutralisé aujourd'hui **uniquement** par le 401 du proxy (`proxy.ts:84-87`), qui bloque aussi l'appelant légitime (constat T1). **Devient P1 exploitable sans condition dès que `/api/sav` est ajouté à `CHEMINS_PUBLICS`** (correctif le plus probable de la panne D13) ou dès tout contournement réseau. | Clé interne type `cles-api` (`cle-interne.ts`, `timingSafeEqual`, fail-closed 503) **+** liaison du `clientId` à l'appelant (signature HMAC type `brevo/reserver-envoi:134-141`), **puis** exemption proxy explicite ; `z.string().uuid()` sur le query param. |
| A2 | **P1 (latent)** | `route.ts:51-88` (notamment `:48-50`) | **POST sans aucune authentification en tête** : le commentaire assume « le registre fait confiance au réseau interne » — **faussement** (les appels passent par l'URL publique du registre, cf. `q7z2-report.md:38` ; et le proxy les 401 actuellement). Validation zod OK, mais **aucune preuve que l'appelant est le propriétaire du `clientId`** déclaré dans le corps → en cas d'ouverture proxy : création illimitée de tickets pour n'importe quel locataire (pollution de données trans-locataire + faux tickets). | Même garde que A1 (clé interne + signature `clientId`), en tête de handler avant `request.json()`. |
| A3 | **P2** | `route.ts:9-13,48-50` ; `src/app/api/cles-api/route.ts:17-22` | **Commentaires factuellement faux + panne D13 silencieuse** : les routes disent « pas besoin de session », `cles-api/route.ts:21-22` affirme que « le proxy laisse passer ce chemin sans session pour cette raison » en citant `/api/sav/tickets` — or `/api/sav` est **absent** de `CHEMINS_PUBLICS` (`proxy.ts:8-63`) → tout appel conteneur reçoit 401 → `sav-registre.ts:48` (`!reponse.ok` → `undefined`) → l'utilisateur final voit 503/`quota:null` sans explication, **aucun log d'alerte**. Risque de « réparation » naïve (exempter le proxy sans remettre l'auth → A1/A2 deviennent P1). Déjà signalé non corrigé : `q7z2-report.md:17`, `cvc4-report.md:107,109`. | Arbitrage GO unique : modèle d'auth S2S (clé interne + signature client recommandés, patrons existants) **alignant** route + proxy + commentaires des 3 fichiers. |
| A4 | P3 | `route.ts:52` | **`await request.json()` hors `try/catch`** : corps non-JSON → exception → 500 Next hors convention `{ error }` (AGENTS.md), au lieu du 400 déjà implémenté 3 lignes plus bas. Le patron correct existe : `brevo/reserver-envoi/route.ts:118-127`. | Helper `lireCorps` → 400 `{error:"Corps JSON invalide"}`. |
| A5 | P3 | `route.ts:20-25,31-43` | **Aucune pagination ni limite** : `select()` complet sur la branche conteneur et liste globale inter-locataires (avec `innerJoin clients`) renvoyées **en un seul payload illimité** → réponse de taille non bornée (DoS léger, temps de réponse dégradé quand le registre accumule). | `limit` + `cursor`/`offset` (même 100 par défaut), ou `limit(500)` défensif. |
| A6 | P3 | `route.ts:51-88` ; `src/lib/sav-quota.ts:14-16` | **Aucun rate-limit sur l'ouverture de ticket** : ni `estLimite` (patron `brevo/reserver-envoi:75-86`), ni quota bloquant (« jamais bloquant » documenté) → flooding de la table `tickets` + `messages_ticket` possible par un appelant autorisé (et par tout appelant si ouverture proxy, A2). | Brancher `limiteur` (clé par source réseau, patron brevo) sur le POST. |
| A7 | P3 | `route.ts:63-65` | **Oracle d'existence d'UUID clients** : 404 « Client introuvable » vs 201 différencie un UUID `clients` valide/invalide pour un appelant atteignant la route (aujourd'hui session central requise ; si ouverture proxy → énumération d'UUID de locataires). | Réponse 201 identique quelle que soit la branche, ou 404 générique + log serveur. |
| A8 | INFO | `route.ts:87` | Le 201 inclut `quota` (volume mensuel du locataire créé) — cohérent avec l'usage conteneur (`sav-registre.ts:85-92`), pas de fuite supplémentaire au-delà de D1. | — |
| A9 | INFO | `route.ts:14-15,31-45` | Liste globale multi-locataires **sans `clientId`** = vue /sav du registre, comportement assumé (MATRICE `tickets` : admin/gestionnaire). | — |

**Route A : 2 P1 / 1 P2 / 4 P3 / 2 INFO.**

---

## Route B — `GET|PATCH /api/sav/tickets/[id]`

`src/app/api/sav/tickets/[id]/route.ts` (75 lignes)

### Points solides

- **Branche session** : `verifierDroit(request, "tickets", "lecture")` (`GET`, `route.ts:27-28`) et `verifierDroit(..., "ecriture")` en **tête** du `PATCH` (`:47-48`) → 401/403 JSON ; filet RBAC proxy sur le préfixe en plus.
- **Validation zod PATCH** : `ticketMajSchema` → 400 (`:51-54`), enum statut/priorité fermés (`validation.ts:412-415`), 400 « Rien à mettre à jour » (`:57-59`), **404 si aucune ligne** (`:70-72`).
- **404/403/400 en JSON `{error}`** partout ; pas de repli 503.
- **PATCH sans branche `clientId`** : impossible de muter par simple paramètre ; réservé équipe MIDAS par conception (`:40-42`).

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| B1 | **P1 (latent)** | `route.ts:13,22-25` | **Le contrôle d'appartenance valide le `clientId` auto-déclaré, pas l'appelant** : `searchParams.get("clientId")` (aucune validation UUID) est comparé à `ticket.clientId` — mais **qui prouve que l'appelant est ce `clientId` ? Personne** (ni session, ni secret, ni jeton ; `verifierDroit` est *sauté* dans cette branche, `:22-25` vs `:26-29`). Connaître 2 UUID (ticket + locataire) = **lire le ticket + tous ses messages (PII)** via un simple `GET ?clientId=<victime>`. Neutralisé aujourd'hui par le 401 proxy (`proxy.ts:84-87`) ; **P1 exploitable sans condition dès ouverture proxy** (T1/A3). Même classe que A1, mais avec **données nominatives** en plus. | Clé interne + signature du `clientId` (patron brevo) ; `z.string().uuid()` sur le param ; **exiger un unique `clientId`** (`getAll("clientId").length === 1`) ; garder `verifierDroit` en secours même dans la branche. |
| B2 | P3 | `route.ts:12-15` → `sav-registre.ts:69` | **`id` jamais validé en UUID** et interpolé **sans `encodeURIComponent`** côté client (`sav-registre.ts:69`, idem `:59,77,101`) : un `id` contenant `?`/`/` (ex. segment `%3F` décodé par Next) modifie la query centrale (`clientId` en **première** valeur = celui de la victime) ou tente un path traversal ; sans effet aujourd'hui (401 proxy), mais la racine est identique au P2 B1 du rapport support. Aucun `idSchema` dans le périmètre. | `encodeURIComponent(id)` dans `sav-registre.ts` **+** `z.string().uuid()` sur `params.id` en tête de handler (400/404 JSON). |
| B3 | P3 | `route.ts:51` | **`await request.json()` hors `try/catch`** sur le PATCH → corps absent/non-JSON = 500 Next non `{error}` (au lieu du 400 juste en dessous). | Helper `lireCorps` → 400. |
| B4 | P3 | `route.ts:15-18` vs `:26-29,31-35` | **Requêtes DB exécutées avant toute autorisation** : `select()` ticket (`:15`) puis `select()` messages (`:31`) tournent avant `verifierDroit` (`:27`) — l'ordre révèle aussi **404 vs 403/200 (oracle d'existence de ticket)** avant le contrôle d'accès (pertinent si le proxy est ouvert, T1). Défense en profondeur manquante : aujourd'hui seule la couche proxy empêche l'appel anonyme. | Déplacer `verifierDroit`/la garde `clientId` **avant** le premier `select()`, ou tout au moins avant le chargement des messages ; UUID avant tout. |
| B5 | INFO | `route.ts:40-42,43-75` | PATCH « par design » sans cloisonnement locataire (équipe MIDAS) — cohérent avec la MATRICE (`autorisation.ts:171-178`) : admin/gestionnaire seulement, via `verifierDroit` + RBAC proxy. | — |

**Route B : 1 P1 / 0 P2 / 3 P3 / 1 INFO.**

---

## Route C — `POST /api/sav/tickets/[id]/messages`

`src/app/api/sav/tickets/[id]/messages/route.ts` (62 lignes)

### Points solides

- **Branche session** : `verifierDroit(request, "tickets", "ecriture")` en tête de la branche sans `clientId` (`route.ts:43-44`) + filet RBAC proxy.
- **Validation zod** : `messageTicketSchema` → 400 `{error}` (`:18-21`) ; `contenu` trim 1-5000 (`validation.ts:444`).
- **404 avant écriture** si ticket inexistant (`:29-31`) ; **403 si `clientId` ≠ propriétaire** (`:36-39`) ; 201 avec l'enregistrement (`:61`).
- **Réouverture documentée** : `resolu`/`ferme` → `en_cours` (`:54-59`), cohérent avec le cycle de vie du schéma.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| C1 | **P1 (latent)** | `route.ts:36-41` | **Écriture trans-locataire par `clientId` auto-déclaré dans le corps** : si `d.clientId` est présent, **aucune authentification n'est exigée** (`verifierDroit` sauté, `:42-47`) — la seule garde compare le `clientId` déclaré au ticket, c'est-à-dire **« l'appelant dit-il posséder ce ticket ? »** : réponse oui pour n'importe quel couple ticket/locataire connu. Impact : injection de messages dans la conversation d'un autre locataire **+ bascule de statut** (`resolu`/`ferme` → `en_cours`, `:57-58`, sabotage de clôture). Neutralisé aujourd'hui par le 401 proxy ; **P1 dès ouverture** (T1/A3). | Clé interne + signature HMAC du `clientId` (patron `brevo/reserver-envoi:134-141`) ; ne jamais se fier au seul corps. |
| C2 | P3 | `route.ts:18` | **`await request.json()` hors `try/catch`** → corps non-JSON = 500 non conforme `{ error }` (patron correct : `brevo:118-127`). | Helper `lireCorps` → 400. |
| C3 | P3 | `route.ts:12-62` | **Aucun rate-limit sur l'écriture de messages** (le quota SAV ne compte que les tickets, `sav-quota.ts:60-69`) : volume illimité de messages par appelant autorisé, + coûts de stockage/notifications. | `limiteur` léger par source/pair (patron brevo `:75-86`). |
| C4 | P3 | `route.ts:16` → `sav-registre.ts:101` | **`id` non validé en UUID** et interpolé sans encodage côté client (`sav-registre.ts:101`) : même racine que B2 (segment `%3F`/`/` → traversal de chemin vers d'autres routes centrales en écriture). Sans effet aujourd'hui (401), surface inutile. | `encodeURIComponent` + `uuid()` (correctif commun B2). |
| C5 | P3 | `route.ts:41,46` | **`auteurNom` libre dans le corps** sur la branche `clientId` (`d.auteurNom ?? null`) : un appelant (conteneur ou, après ouverture proxy, n'importe qui) peut signer un message d'un faux auteur (ex. nom d'un responsable) dans la conversation — attribution non fiable côté centrale (le côté conteneur, lui, force l'auteur depuis la table `utilisateurs`, cf. rapport support C). | Imposer `auteurNom = null` sur la branche conteneur (l'auteur est déjà `auteur:"client"`) ou le préfixer systématiquement. |

**Route C : 1 P1 / 0 P2 / 4 P3 / 0 INFO.**

---

## Route D — `GET /api/sav/quota`

`src/app/api/sav/quota/route.ts` (14 lignes)

### Points solides

- **400 JSON `{error:"clientId manquant"}`** si param absent (`route.ts:8-10`) — seule route du périmètre qui refuse explicitement l'appel incomplet.
- **Logique quota non bloquante** documentée (`sav-quota.ts:14-16`) et pure (testée : `sav-quota.test.ts`), pas d'effet de bord écriture.
- Pas de 503 silencieux : toujours 200/400.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| D1 | **P2** | `route.ts:6-13` (+ `rbac-middleware.ts:40`, `proxy.ts:96-99`) | **IDOR d'information : la seule des 4 routes sans aucune branche RBAC ni garde d'appartenance** — pas de `verifierDroit`, pas d'`obtenirSession`, pas de clé interne, et **`/api/sav/quota` n'est listé dans aucun préfixe `PREFIXES_RBAC`** (seul `/api/sav/tickets`, `rbac-middleware.ts:40`) → **n'importe quelle session centrale valide, quel rôle** (y compris un rôle bas privilège futur : `editeur`, `mc`…) passe le proxy et interroge **le quota de tout locataire par UUID arbitraire** : volume de tickets du mois + **plafond négocié** (`abonnements.plafond_tickets_sav_negocie`, `sav-quota.ts:38-57`) + `horsForfait` = **donnée commerciale sensible** (énumération possible, aucun rattachement appelant↔`clientId`). Si le proxy est ouvert (T1) → **anonyme complet**. Déjà tracé non corrigé : `r9en-report.md:198 Q36, 367-374` (P1-2). | Traiter comme pur endpoint S2S : **clé interne** (`cle-interne.ts`) **+** signature du `clientId` (patron brevo) ; à défaut, ajouter `/api/sav/quota` à `PREFIXES_RBAC` (mais un simple RBAC ne lie toujours pas le locataire). |
| D2 | P3 | `route.ts:7,12` | **`clientId` non validé en UUID** (`z.string().uuid()` absent contrairement aux corps) → chaîne arbitraire injectée dans `obtenirQuotaSav` (paramétrée drizzle, pas d'injection SQL, mais requêtes DB inutiles sur valeurs quelconques). | `z.string().uuid().safeParse()` → 400. |
| D3 | INFO | `route.ts:4-5` | Commentaire D13 explicite et honnête (« appelé par chaque conteneur client, non bloquant ») — mais il décrit un appel qui **échoue aujourd'hui** (401 proxy, T1/A3). | Mettre à jour après l'arbitrage GO. |

**Route D : 0 P1 / 1 P2 / 1 P3 / 1 INFO.**

---

## Traçage complet de l'isolation trans-locataire (réponse à la question 2)

Question : *« un admin d'un conteneur peut-il lire/écrire les tickets d'un autre ? »* — les 5 voies possibles, tracées :

| Voie | Chemin | Résultat aujourd'hui |
|------|--------|----------------------|
| **1. Directe (navigateur/script vers le registre)** | `GET/POST https://<registre>/api/sav/...?clientId=<victime>` — aucun secret exigé par la route (`tickets/route.ts:17-26`, `[id]/route.ts:13-25`, `messages:36-41`, `quota:7`) | **Bloquée** : `proxy.ts:84-87` → **401** (pas de cookie de session *central* ; `/api/sav` absent de `CHEMINS_PUBLICS`). La session du client est **invalide** sur le central : `SESSION_SECRET` généré **par déploiement** (`scripts/provisionner-client.sh:23,61`). |
| **2. Via les routes `/api/sav/*` du propre conteneur attaquant** | Même code exécuté localement sur la DB du conteneur | **Aucune donnée trans-locataire** : `tickets`/`clients` sont des tables du schéma registre (`src/db/schema.ts:58,194,212`, absent de `schema-metier.ts`), **vides côté conteneur** (seed central uniquement, `db:seed`) → `[]`, 404, ou requêtes sans effet. |
| **3. Via le proxy conteneur avec injection d'`id`** | `GET /api/support/tickets/<ticketVictime>%3FclientId%3D<clientIdVictime>&z=` sur **son** conteneur → `sav-registre.ts:69` reconstruit l'URL **sans encodage** → la query centrale porte en **première** valeur le `clientId` de la victime → `[id]/route.ts:22-24` valide la victime → **lecture du ticket + messages** (racine P2 B1 du rapport support) | **Bloquée aujourd'hui** par le même 401 central (`sav-registre.ts:48` n'envoie ni cookie ni clé → `undefined` → 503 conteneur). **Mais le defect d'encodage et le contrôle auto-déclaré restent intacts** (B1/B2). |
| **4. Avec une session centrale volée/copiée** | Cookie `session` + `?clientId=<victime>` | Nécessite le `SESSION_SECRET` du **central** (déploiement distinct) → condition rare (compromission MIDAS) ; avec une session admin/gestionnaire légitime, l'accès multi-locataires est **par design** (vue /sav). |
| **5. APRÈS réparation de la panne D13 (le scénario probable)** | Ajout de `/api/sav` à `CHEMINS_PUBLICS` (`proxy.ts:8-63`) **sans** ajouter de clé interne/signature aux routes | **Échec total de l'isolation** : les voies 1 et 3 redeviennent exploitables **sans condition** → lecture (A1, B1), écriture (C2→C1), statut (C1), quota (D1) trans-locataires. **C'est le vrai P1 du périmètre.** |

**Conclusion isolation** : la sécurité trans-locataire actuelle **ne repose sur aucune route** — elle repose sur un 401 proxy qui interrompt aussi le flux légitime. Le `clientId` est un **paramètre de confiance, jamais un élément d'authentification** (ni jeton registre, ni secret, ni signature — comparaison : `cles-api` = `x-cle-interne` (`cles-api/route.ts:24`), `brevo/reserver-envoi` = `x-cle-interne` **+** `x-signature-client` HMAC (`:99-141`), SAV = **rien**).

---

## Constats transverses (hors route, impacts tout le périmètre)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | **P2** | `src/proxy.ts:8-63,84-87` vs `src/lib/sav-registre.ts:36-53` vs les 4 routes | **Modèle d'auth S2S non tranché (double verrou contradictoire)** : les routes sont écrites pour un appel **sans session** (« confiance réseau interne »), le proxy **exige** une session → chaîne D13 **cassée fail-closed** (401 → `undefined` → 503 silencieux sur `/api/support/*`, aucun log d'alerte), **et** le correctif probable (exemption proxy) sans clé interne transformerait les 4 P1 latents en P1 réels. Aucune des routes `/api/sav` n'utilise `refuserSiCleInterneInvalide` (`cle-interne.ts:9-31`) alors que le patron existe et est testé (`cle-interne.test.ts`), ni le HMAC `x-signature-client` qui **lie** le `clientId` à l'appelant (brevo `:134-141`), ni le `limiteur`. Déjà tracé non corrigé : `q7z2-report.md:17,26` (P1.1 + GO en attente), `cvc4-report.md:107-109` (F10/F12), `22s8-report.md:152`. | **GO à trancher (COORD1)** : clé interne `SAV_CLE_INTERNE` (+ signature `clientId`) sur les 6 handlers **puis** exemption proxy explicite `"/api/sav"` + mise à jour des 3 commentaires faux ; fail-closed si variable absente (patron `cle-interne.ts:14-19`). |
| T2 | P3 | glob `src/**/*.test.ts` | **Zéro test des 6 handlers** : grep `sav|tickets` dans `*.test.ts` → uniquement `src/lib/sav-quota.test.ts` (logique pure `evaluerQuotaSav`) ; ni les branches `clientId`, ni la garde 403, ni `validerCorps` sur ces routes. (Les routes `cles-api` ont, elles, des tests : `cles-api/route.test.ts`, `[id]/route.test.ts`.) | Tests unitaires avec `db`/`fetch` stubés : 403 sur `clientId` étranger, 400 UUID, garde session (pattern AGENTS.md). |
| T3 | P3 | `autorisation.ts:171-178` vs `tickets/route.ts:14-15` | **Dissension commentaire/MATRICE sur `editeur`** : la route parle d'« interface centrale authentifiée par session, équipe MIDAS » mais la MATRICE `tickets` n'accorde `lecture`/`ecriture` qu'à `administrateur`/`gestionnaire` → un compte `editeur` (équipe MIDAS) serait **403 sur toute la vue /sav** (même constat que T2 du rapport support, toujours non tranché). | Trancher : accorder `editeur` sur `tickets` ou corriger le commentaire. |
| T4 | INFO | les 4 fichiers | **Méthodes non exportées** : Next renvoie un 405 texte/HTML par défaut (pas `{ error }`) — écart mineur à la convention (ex. `DELETE /api/sav/tickets/[id]`). | Optionnel : 405 JSON. |
| T5 | INFO | `validation.ts:405-415,437-445` | **Dates `AAAA-MM-JJ` non pertinentes** : aucun champ date dans `ticketSchema`/`ticketMajSchema`/`messageTicketSchema` (`createdAt` serveur seul). | — |
| T6 | INFO | les 6 handlers | **Erreurs JSON `{error}` respectées partout** (400/401/403/404/429 absent) et **aucun repli 503 silencieux côté central** : les 503 vivent côté conteneur (`src/app/api/support/*`, cf. rapport support B2) — à corriger de ce côté, pas ici. | — |
| T7 | INFO | les 4 routes | **Aucune injection SQL** : tous les accès passent par drizzle paramétré (`eq`, `insert.values`) ; les chaînes `id`/`clientId` non validées ne font que produire 404/`[]` (constats B2/D2 sur la robustesse, pas sur l'injection). | — |

---

## Bilan global

| Sévérité | Nb |
|----------|----|
| **P1** | **4** (tous **latents** : neutralisés aujourd'hui par le 401 proxy, exploitables sans condition dès l'ouverture `/api/sav` — voir T1) |
| **P2** | **3** |
| **P3** | **14** |
| **INFO** | **8** |
| **Total** | **29** |

**Répartition par route** :

| Route | P1 | P2 | P3 | INFO | Total |
|-------|----|----|----|------|-------|
| A — `GET|POST /api/sav/tickets` | 2 | 1 | 4 | 2 | 9 |
| B — `GET|PATCH /api/sav/tickets/[id]` | 1 | 0 | 3 | 1 | 5 |
| C — `POST /api/sav/tickets/[id]/messages` | 1 | 0 | 4 | 0 | 5 |
| D — `GET /api/sav/quota` | 0 | 1 | 1 | 1 | 3 |
| Transverse (T1-T7) | 0 | 1 | 2 | 4 | 7 |
| **Total** | **4** | **3** | **14** | **8** | **29** |

### Les 4 P1 + 3 P2 à trancher en priorité (aucun GO demandé, audit lecture seule)

1. **T1 (racine)** — arbitrer le modèle d'auth conteneur→registre sur `/api/sav` : clé interne + signature `clientId` (patrons `cle-interne.ts` et `brevo/reserver-envoi`), **puis** exemption proxy, **puis** mise à jour des commentaires faux (`tickets/route.ts:9-13,48-50`, `cles-api/route.ts:17-22`). Ordre obligatoire : l'inverse ouvre les 4 P1.
2. **A1/B1/C1/A2 (latent)** — le `clientId` auto-déclaré n'est **jamais** authentifié : le rendre non forgable (HMAC) avant toute ouverture proxy ; `encodeURIComponent` + `uuid()` sur `id`/`clientId` (correctif commun B2/C2, racine du P2 B1 du rapport support).
3. **D1 (P2, explicable aujourd'hui)** — `/api/sav/quota` : IDOR de données commerciales pour **toute** session centrale (aucun préfixe RBAC, aucune garde) → clé interne + signature.
4. **A3/T1 (P2, fonctionnel)** — panne D13 SAV silencieuse (401 proxy → 503 conteneur) : visibilité + GO, sans « réparation » naïve du proxy.
5. **P3 de confort** : `lireCorps` 400 (A4/B3/C2), pagination (A5), rate-limit (A6/C3), ordre auth/DB (B4), `auteurNom` (C5).

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-sav-20261230.md` créé/édité ; aucun fichier `src/` modifié ; aucun lock posé ni libéré ; aucun commit ; aucune commande npm ; locks des autres audits intacts ; **aucune question posée à l'utilisateur**.
