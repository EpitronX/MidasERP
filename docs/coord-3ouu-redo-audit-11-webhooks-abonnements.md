# REDO — Audit 11 : `src/app/api/webhooks/abonnements/route.ts`

- **ID** : coord-20261230-004111-3ouu (REDO — section « Audit 11 » détruite par réécriture tierce, reconstruite from scratch)
- **ISO** : 2026-12-30T20:28:23+01:00
- **Cible** : `src/app/api/webhooks/abonnements/route.ts` (GET + POST) ; contexte minimal : imports directs (`autorisation.ts`, `validation.ts`, `webhooks.ts`, `schema-webhooks.ts`, `ecriture-auditee.ts`, `rbac-middleware.ts`) + voisins `[id]/route.ts`, `dispatch/route.ts` en comparaison uniquement
- **Nature** : audit P1 **lecture seule** — aucun code modifié
- **Bilan** : **0 P1 / 2 P2 / 3 P3 / 3 Info**

## 0. Re-scan `docs/lock-*.md` (statut ≠ libéré)

- Tous les fichiers `docs/lock-*.md` contiennent un champ `statut` (vérification : 0 fichier sans statut).
- Locks ≠ libéré mentionnant la cible ou sa zone :
  - `lock-audit-k3m9-webhooks-dispatch.md` — `statut : locké`, périmètre `src/app/api/webhooks/dispatch/` (sous-répertoire distinct) → **ne couvre pas** la cible ;
  - `lock-t048f-webhooks-universign*.md` — `locké`, cible `src/app/api/webhooks/universign/route.ts` → hors sujet ;
  - `lock-audit-4035-stripe-lib.md` — `locké`, cible `src/lib/stripe.ts` ; `webhooks/abonnements` y figure en **zone exclue de son périmètre** (inverse d'un verrou sur notre cible) ;
  - `lock-audit-hdz4-webhooks-abonnements-id.md` — cible `[id]/route.ts`, **`statut : libéré`** (nettoyage orphelin) ; notre route n'y est citée qu'en « voisin consulté pour comparaison ».
- **Conclusion : aucun lock actif ne couvre `src/app/api/webhooks/abonnements/route.ts` → cible abordable, audit conduit.**

## 1. P1 — AUCUN (confirmé)

- **RBAC matrice, admin-only** : `src/lib/autorisation.ts:214-216` — table `webhooksAbonnements` : `administrateur` seul (`lecture`/`ecriture`/`suppression`), deny-by-default. Appels route : `route.ts:11` (GET → `lecture`), `route.ts:20` (POST → `ecriture`), refus retourné tel quel. Filet redondant : `src/lib/rbac-middleware.ts:45` (préfixe `/api/webhooks/abonnements` → table, couvre aussi le `[id]` via `correspond`), prouvé par `rbac-middleware.test.ts:30-35` (gestionnaire → 403, administrateur → autorisé).
- **Validation zod, liste fermée** : `src/lib/validation.ts:22-33` — `evenements: z.array(z.enum(EVENEMENTS_WEBHOOK_DISPONIBLES)).min(1)` avec `EVENEMENTS_WEBHOOK_DISPONIBLES = ["evenements.cree", "billets.cree"]` (`as const`) ; `url: z.string().trim().url()` ; `actif` booléen optionnel. Corps invalide → 400 `{ error }` (`route.ts:23-26`) via `validerCorps` (`validation.ts:739-751`).
- **Secret non exposé en liste** : GET filtre via `sansSecret()` (`route.ts:16` ; `webhooks.ts:38-42`, destructuring serveur) → réponse sans `secret` ; test `webhooks.test.ts:50`.
- **Injection** : requêtes Drizzle entièrement paramétrées (`route.ts:14`, `route.ts:28-36`) ; `evenements` enum fermé ; `charge` jsonb produite côté serveur (`webhooks.ts:64-70`). Aucun SQL ni injection d'en-tête constaté (URL passée telle quelle à `fetch`, parsée par undici).
- **Erreurs** : validation → 400 JSON ; la route ne lève rien d'autre que les erreurs DB (500 standard Next.js, sans fuite de stack). Pas de P1.

## 2. P2 — 2 constats (les 2 connus, confirmés)

### P2-1 — SSRF : `url` validée seulement par `.url()`, puis `fetch(abonnement.url)` côté serveur

- `validation.ts:28` : `.url()` ne fait que parser (`new URL`) → accepte `http://127.0.0.1`, `http://10.x/192.168.x/172.16.x` (RFC1918), `http://169.254.169.254` (metadata cloud), `http://[::1]`, tout scheme non-`http`. **Aucun filtre** : grep `127.0.0.1|RFC1918|isPrivate|ssrf|loopback` sur `src/` → 0 match.
- `webhooks.ts:134` : `fetch(abonnement.url, …)` exécuté par le cron (`src/scripts/dispatcher-webhooks.ts`) ou `POST /api/webhooks/dispatch` (auth `WEBHOOKS_DISPATCH_SECRET`, `dispatch/route.ts:8-17`) → requête serveur vers l'adresse choisie (timeout 10 s, `webhooks.ts:142`).
- Exposition réelle : admin-only (réduit la surface) ; la réponse tierce n'est **pas** réinjectée (seul `reponse.status` est conservé, `webhooks.ts:144`) → exfiltration limitée à un oracle de code HTTP/timing, pas de lecture de corps. D'où **P2** (et non P1) : pivot réseau interne possible dès qu'un compte admin est compromis ou dupé.

### P2-2 — Journal d'audit absent à la création

- `route.ts:28-36` : `db.insert(webhooksAbonnements)…returning()` nu — **aucun** `creerAvecAudit` / `consignerAudit`. Or le standard projet est `src/lib/ecriture-auditee.ts:34-52` (écriture + `consignerAudit` dans la **même transaction**), utilisé par 18 routes (`evenements/route.ts:35`, `adherents:26`, `artistes:29`, `billets:29`, `contacts:66`, `store/commandes:90`…).
- Incohérence interne : la **suppression** journalise bien (`[id]/route.ts:41` → `supprimerParId` → `supprimerAvecAudit`, `api.ts:26`) mais la **création** d'un abonnement (URL + secret ouvrant un flux continu de données métier) est invisible du journal immuable `audit_log` (`audit.ts:17-42`).

## 3. P3 — 3 constats (nouveaux, hors du connu)

### P3-1 — `request.json()` non gardé : 500 au lieu de 400 sur corps malformé

- `route.ts:23` : `validerCorps(webhookAbonnementSchema, await request.json())` — l'appel `request.json()` est évalué **avant** `validerCorps` ; un corps non-JSON fait lever `SyntaxError` non catché → 500 Next.js hors format `{ error }` (au lieu du 400 contractuel).
- Motif déjà corrigé ailleurs : `brevo/reserver-envoi/route.ts:122-127` (commentaire explicite « `request.json()` lève avant que… »), `contacts/route.ts:38-39`, `auth/login/route.ts:34-35`, `cles-api/[id]/route.ts:31-32` (try/catch). Même dérive sur le voisin `[id]/route.ts:15` (PATCH) — hors cible.

### P3-2 — Idempotence POST absente

- `src/db/schema-webhooks.ts:17-24` : colonne `url` **sans contrainte ni index unique** ; `route.ts:28-36` : aucune pré-vérification d'unicité → deux POST identiques créent deux abonnements actifs (deux secrets, livraisons en double pour chaque événement via `declencherWebhook`, `webhooks.ts:56-69`). Pas de 409 « déjà abonné ».

### P3-3 — Tests manquants pour la route

- Aucun `route.test.ts` sous `src/app/api/webhooks/abonnements/` (glob : uniquement `route.ts` et `[id]/route.ts` ; le seul test de la zone est `webhooks/universign/route.test.ts`).
- Couverture indirecte seulement : `rbac-middleware.test.ts:30-35` (RBAC GET) et `webhooks.test.ts` (`sansSecret`, signature, backoff). Zéro test du POST (400 sur événement hors liste, défaut `actif: true`, 201) ni du GET au niveau route (secret retiré).

## 4. Info (3)

1. **Secret renvoyé en clair en réponse POST** (`route.ts:40`, commentaire `route.ts:38-39`) : assumé et documenté (affichage unique côté client ; rotation = supprimer puis recréer). Aucun journal de réception du secret — acceptable vu le P2-2 ci-dessus.
2. **GET sans pagination ni filtre `actif`** (`route.ts:14`) : table admin-only à volume faible ; à revoir si le nombre d'abonnements croît.
3. **Voisin `[id]/route.ts:23-27` (PATCH)** : update nu sans audit, même dérive que le P2-2 — hors périmètre de cette cible, signalé pour reprise éventuelle.

## 5. Note de divergence avec le connu

- **Conforme au connu, aucune infirmiation** :
  - P1 connu : **AUCUN** → confirmé (**0 P1**) : RBAC admin-only double (matrice + middleware), liste fermée, secret strippé en GET, aucune injection ;
  - P2 connu : **SSRF** (confirmé P2-1) + **journal d'audit manquant** (confirmé P2-2) ;
  - Aucun nouveau P1 ni nouveau P2 détecté ; **3 P3 nouveaux** (`request.json()` non gardé, idempotence POST, tests) + **3 Info**.
