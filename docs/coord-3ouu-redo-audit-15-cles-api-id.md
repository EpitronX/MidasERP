# REDO Audit 15 — `src/app/api/cles-api/[id]/route.ts` (PATCH révocation)

- **id** : coord-20261230-004111-3ouu
- **date ISO** : 2026-12-30T20:36:45+01:00
- **cible** : `src/app/api/cles-api/[id]/route.ts` (64 lignes — PATCH de révocation d'une clé API, registre central)
- **type** : audit sécurité P1 lecture seule (redo — la section « Audit 15 » d'origine a été détruite par la réécriture tierce du rapport ; cette section la **remplace**)
- **lock** : re-scan `docs/lock-*.md` statut ≠ libéré avant rédaction → **aucun lock actif ne couvre la cible** :
  - grep `( ?i)cles` sur tous les `docs/lock-*.md` → **0 occurrence** ; glob `docs/lock-*cles*.md` → **0 fichier**.
  - Le lock historique `docs/lock-audit-k9t4-cles-api-id.md` (périmètre exact = ce fichier) **n'existe plus sur disque** ; sa dernière trace le donne couvrant ce fichier à l'audit k9t4 antérieur (`docs/coord-k9t4-audit-cles-api-id.md`), rapport clos.
  - Aucun lock listé au scan ne cite `cles-api` ni `src/app/api/cles` → **cible abordable, audit mené (lecture seule)**.

## Résumé

**1 P1 / 3 P2 / 3 P3.** Le P1 connu est **confirmé à l'identique** : la double garde `x-cle-interne` (timing-safe) **ET** session (`verifierDroit`) rend la **révocation inopérante** — l'appelant S2S `revoquerMaCleApi` n'envoie jamais de cookie, il reçoit 401, `revoquerMaCleApi` retourne `false`, et le proxy client renvoie 503 : `cles_api.revoqueeLe` **reste NULL**, une clé compromise continue d'émettre des jetons (`POST /api/cles-api/jeton` filtre `isNull(revoqueeLe)`). Écarts suivants : `clientId` **auto-déclaré** dans le corps (IDOR horizontal latent, secret interne **global unique** partagé registre+clients), **aucun journal d'audit** sur la révocation (la colonne `audit_log.cle_api_id` existe et n'est jamais remplie), et les tests **mockent les deux gardes** (le P1 est structurellement invisible en CI). Côté sain : `request.json()` gardé (400), zod complet, MATRICE `clesApi` deny-by-default, requêtes Drizzle paramétrées, 204 vide sans divulgation.

## P1 — Constats

### P1-1 — Double garde inopérante : la révocation est inutilisable, `revoqueeLe` reste NULL (confirmé, connu)

**Les deux gardes** : `refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE")` (`route.ts:22-23`) puis `verifierDroit(request, "clesApi", "ecriture")` (`route.ts:25-26`).

**Voie 1 — appelant S2S (le seul réel) : il échoue à la 2ᵉ garde.**
- Seul appelant de `PATCH /api/cles-api/[id]` : `src/lib/cles-api-registre.ts:67-82` (`revoquerMaCleApi`), appelé par le proxy client `src/app/api/parametres-api/cles/[id]/route.ts:13` (lui-même gardé `verifierDroit(..., "suppression")` côté conteneur, `:9`).
- `revoquerMaCleApi` n'envoie que `Content-Type` + `x-cle-interne` (`cles-api-registre.ts:74`) — **aucun cookie `session`** (fetch serveur→serveur, aucun forwarding de cookie).
- Côté registre, `verifierDroit` lit exclusivement `request.cookies.get("session")` (`autorisation.ts:282,291-295`) → session absente → **401 « Non authentifié »**. La 1ʳᵉ garde (clé interne) passe, la 2ᵉ tue la requête.
- Conséquence en cascade : `reponse.ok === false` → `revoquerMaCleApi` retourne `false` (`cles-api-registre.ts:78`) → le proxy client renvoie **503** (`parametres-api/cles/[id]/route.ts:14-19`) → **aucune écriture** : `cles_api.revoqueeLe` **reste NULL** (`route.ts:42-51` jamais exécuté).

**Voie 2 — navigateur direct : il échoue à la 1ʳᵉ garde.**
- Le proxy applicatif **exempte** `/api/cles-api` de la session (`proxy.ts:55-58`, `CHEMINS_PUBLICS`), la requête atteint donc la route sans cookie — mais le navigateur ne peut **pas** envoyer `x-cle-interne` : secret serveur (`cle-interne.ts:13`, déclarée `env.ts:66` / `.env.example:17` / `provisionner-client.sh:43,82`, jamais exposée au client ; grep `x-cle-interne` côté `src/app`/`src/components` → 0 usage navigateur) → **401** (`cle-interne.ts:21-29`).

**Bilan : aucun appelant du produit ne satisfait la conjonction « clé interne valide » ∧ « session admin valide ».** La révocation — action de sécurité **irréversible** — est **inopérante en production** : une clé compromise reste utilisable (`POST /api/cles-api/jeton` : `jeton/route.ts:25` filtre `isNull(revoqueeLe)`, donc tout nouveau jeton continue d'être émis) pendant tout le délai d'intervention ; l'écran `/parametres-api` affiche « Révocation impossible » (503) alors que l'UI montre le bouton (`parametres-api/page.tsx:50`).

**Statut** : hypothèse forte déduite de la lecture statique, cohérente avec les audits k9t4 (`docs/coord-k9t4-audit-cles-api-id.md:14`) et 3ouu-10 (`docs/coord-3ouu-redo-audit-10-cles-api.md:18-33`) — non vérifiée en runtime (interdit en lecture seule).

**Correctif à trancher (hors périmètre lecture seule)** : aligner sur le modèle S2S des voisines (`/api/licence/verifier` : clé interne seule + exemption proxy déjà en place) **ou** sur un modèle session seule — jamais les deux. La 2ᵉ garde (`route.ts:25`) est celle à retirer, **mais** corriger ainsi **rouvre le P2-1** (IDOR) : les deux sont indissociables, arbitrage COORD1 requis avant tout patch (cf. `docs/coord-coord-20261230-000813-m7q9-report.md:98-99`).

## P2 — Constats

### P2-1 — `clientId` auto-déclaré + secret interne global : IDOR horizontal latent (confirmé connu, latant sous P1-1)

Le `WHERE` filtre `eq(clesApi.clientId, validation.donnees.clientId)` (`route.ts:47-49`) avec un `clientId` venu du **corps** (`route.ts:10-12`), validé UUID (`:11`) mais **non corrobore avec l'appelant**. Le commentaire `route.ts:14-17` (« clientId vérifié pour qu'un client ne puisse révoquer que ses propres clés ») décrit une **autodéclaration**, pas un contrôle.

Or `CLES_API_CLE_INTERNE` est un **secret global unique** partagé entre le registre et *tous* les conteneurs clients : une seule valeur d'env (`cle-interne.ts:13`), injectée telle quelle partout (`docker-compose.prod.yml:39` `${CLES_API_CLE_INTERNE:-}`, `provisionner-client.sh:43,82`, `docs/runbook-deploiement-prod.md:74` « registre **et** chaque client (**même valeur**) », rotation trimestrielle `docs/runbook/secret-rotation.md:41`) — **aucune dérivation par client**.

- **Aujourd'hui** : le P1-1 bloque tout le monde (401) → IDOR **mitigé par accident**.
- **Dès la correction du P1** (retrait de `verifierDroit`) : un conteneur compromis (ou fuite d'un seul `.env`) peut s'adresser à `/api/cles-api/<id>` avec le `clientId` d'un **autre** locataire et **révoquer ses clés** (même famille que le constat GET/POST de l'audit 10, `docs/coord-3ouu-redo-audit-10-cles-api.md:44`).

**Correction à arbitrer avec le P1-1** : lier `clientId` côté registre (secret/jeton **par client** signé, ou mapping `clients` vérifié serveur) plutôt que le lire du corps — **ou** réécrire le commentaire `route.ts:14-17` pour ne pas promettre un cloisonnement inexistant et documenter l'absence d'isolation multi-locataire.

### P2-2 — Révocation sans journal d'audit (confirmé connu — recoupement audit 10 P2-2)

`route.ts:42-51` exécute un `db.update(clesApi)` **nu** : **aucun** appel à `consignerAudit`/`modifierAvecAudit` (`src/lib/audit.ts:24-49`, `src/lib/ecriture-auditee.ts:70-…`), alors que `audit.ts:16-22` l'exige « pour toute écriture critique » et que 18 routes homologues l'utilisent. La **révocation d'un credential d'accès API** ne laisse **aucune trace** : ni acteur (aucune session possible de toute façon — cf. P1-1), ni IP, ni chemin, ni valeur « avant » (l'horodatage précédent est perdu, cf. P3-2).

D'autant plus gênant que le schéma d'audit est **déjà prêt pour ce cas** : `audit_log.cle_api_id` existe (`src/db/schema-audit.ts:17`) et n'est **jamais remplie** (grep `cleApiId` sur `src/` → 1 occurrence, la déclaration seule) — signal que la journalisation des clés API était prévue et non câblée.

### P2-3 — Les tests mockent les deux gardes : le P1 est invisible en CI (confirmé connu, ff3b/audit 10 P2-1)

`src/app/api/cles-api/[id]/route.test.ts:27-29` mock `@/lib/cle-interne` (`refuserSiCleInterneInvalide → null`), `:33-35` mock `@/lib/autorisation` (`verifierDroit: vi.fn()`), `:81` force `verifierDroitMock → null`. Les deux gardes **ne s'exécutent jamais pour de vrai** : le test « renvoie 401 quand il n'y a pas de session » (`:92-106`) **fabrique** la 401 avec `mockReturnValue` au lieu de la produire par l'absence de cookie. Seul le branchement est verrouillé (`toHaveBeenCalledWith(request, "clesApi", "ecriture")`, `:100-104`).

Aucun test ne reproduit le **cas réel** « `x-cle-interne` valide + **pas** de cookie » (l'appelant S2S exact) : la combinatoire qui cause le P1-1 n'est couverte nulle part, d'où une **suite verte sur un endpoint mort**. Le test envoie même `x-cle-interne: CLE_INTERNE` (`:64`) avec `CLES_API_CLE_INTERNE` stubée (`:78`) alors que la garde est mockée — l'en-tête est décoratif.

## P3

1. **`id` (paramètre de route) non validé UUID → 500 au lieu de 400/404** : `route.ts:28` récupère `id` sans validation et le passe tel quel à `eq(clesApi.id, id)` (`:47`). Un `id` non-uuid déclenche une erreur de cast Postgres (`invalid input syntax for type uuid`) → avalée par le `catch` → **500 « Erreur lors de la révocation »** (`:52-57`). Le `clientId` du corps est UUID-validé (`:11`) mais pas l'`id`. Convention du projet : validation zod de l'id (`src/app/api/contacts/[id]/anonymiser/route.ts:10,24` : `idSchema = z.string().uuid(...)`, 400 sinon). Correctif : `z.string().uuid()` sur `params.id` → 400/404.
2. **`catch` silencieux sans journalisation** : `route.ts:52-57` avale toute exception DB et renvoie 500 générique — aucun `console.error`, aucune trace (grep `console.` dans le fichier → 0) : une panne DB est indiagnosticable côté serveur. Convention ailleurs : journaliser avant le 500 générique (même constat audit 10 P3-1).
3. **Révocation répétée écrase l'horodatage d'origine** : `.set({ revoqueeLe: new Date() })` (`route.ts:44`) sans condition `isNull(revoqueeLe)` — un second PATCH (retry, double-clic) **re-date** la révocation et **détruit** la valeur « avant », qui est précisément la donnée d'intérêt pour un incident. Correctif : ajouter `isNull(revoqueeLe)` à la condition (le 404/204 couvrant déjà l'idempotence).

## Info / points conformes (vérifiés)

- **`request.json()` gardé** : enveloppé en `try/catch` → **400 `{ error: "Corps JSON invalide" }`** (`route.ts:30-34`) — conforme au modèle du projet ✔.
- **Validation zod** : `revocationSchema` exige un `clientId` UUID (`route.ts:10-12`) → 400 via `validerCorps` (`:35-38`, `validation.ts:739`) ✔.
- **Garde clé interne** : comparaison **timing-safe** réelle — longueur égale + `timingSafeEqual` (`cle-interne.ts:21-29`), **503 fail-closed** si `CLES_API_CLE_INTERNE` absente (`:13-19`, conforme AGENTS.md : jamais d'accès ouvert) ✔.
- **MATRICE `clesApi`** : présente et deny-by-default — `administrateur` seul en lecture/écriture/suppression (`autorisation.ts:209-211`), `estAutorise` renvoie `false` pour toute entrée absente (`:277-279`) ; aucun contrôle de rôle ad hoc dans la route ✔.
- **Injection** : `clientId` validé UUID avant usage, `id` paramétré (jamais concaténé), requêtes Drizzle entièrement paramétrées (`.set().where(eq(...)).returning()`) — aucun SQL injectable ✔.
- **Divulgation** : 204 vide, `returning({ id: clesApi.id })` strictement minimal (`route.ts:51`), aucun secret ni `secretHash` en jeu, messages d'erreur statiques sans écho de saisie ni d'ID (`:33,37,54,60`) ✔.
- **404 non-oraculaire** : id inexistant **et** `clientId` non correspondant renvoient le **même** 404 « Clé introuvable » (`route.ts:59-61`) — pas de distinguo permettant d'énumérer les ids d'autrui ✔.
- **Proxy** : `/api/cles-api` exemptée de session (`proxy.ts:58`) — c'est le point de tension du P1-1, pas une faille d'exposition par elle-même (la route se re-garde) ✔.
- **Injection env** : `CLES_API_CLE_INTERNE` présente `.env.example:17`, `env.ts:66`, `docker-compose.prod.yml:39`, `provisionner-client.sh:43,82` ✔.

## Divergence avec le briefing connu

| Attendu (P1 connu) | Constaté |
|---|---|
| P1 : **double garde = révocation inopérante** | **Confirmé à l'identique** (P1-1) — S2S sans cookie → 401 au 2ᵉ garde (`autorisation.ts:291-295`), navigateur sans clé → 401 au 1ᵉʳ (`cle-interne.ts:28`), aucun appelant ne satisfait la conjonction → `revoqueeLe` reste NULL |
| nb P1 d'origine | **1 P1** — identique ✔ |

**Aucune divergence** : le constat connu est répliqué, aucun P1 nouveau. Écarts ajoutés vs la version perdue : 3 P2 (IDOR `clientId` auto-déclaré latent — connu k9t4 ; journal d'audit absent — connu audit 10 ; tests qui mockent les gardes — connu ff3b) et 3 P3. Fichier **non modifié** (lecture seule) ; seuls `docs/coord-3ouu-redo-audit-15-cles-api-id.md` et `docs/coord-log.md` ont été écrits.
