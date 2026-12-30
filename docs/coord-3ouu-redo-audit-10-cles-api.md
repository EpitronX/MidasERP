# REDO Audit 10 — `src/app/api/cles-api/route.ts` (GET liste + POST création)

- **id** : coord-20261230-004111-3ouu
- **date ISO** : 2026-12-30T20:30:19+01:00
- **cible** : `src/app/api/cles-api/route.ts` (131 lignes — GET liste + POST création de clé API, registre central)
- **type** : audit sécurité P1 lecture seule (redo — la section « Audit 10 » d'origine a été détruite par la réécriture tierce du rapport ; cette section la **remplace**)
- **lock** : re-scan `docs/lock-*.md` statut ≠ libéré avant rédaction → **aucun lock actif ne couvre la cible** :
  - grep `( ?i)cles[-_]?api` sur tous les `docs/lock-*.md` (trackés + untracked) → **0 occurrence** ; glob `docs/lock-*cles*.md` → **0 fichier**.
  - Le lock historique `docs/lock-audit-3ouu-cles-api-route.md` (périmètre exact = `src/app/api/cles-api/route.ts`) a **disparu du disque** (nettoyage TTL déjà constaté ailleurs) ; ses dernières traces le donnent **libéré** (`coord-audit-parametres-api-20261230.md:27` : « statut final libéré … 2026-12-30T16:19:39+01:00 »). `lock-audit-k9t4-cles-api-id` couvrait `[id]/route.ts` (fichier distinct) et n'existe plus non plus.
  - Locks actifs listés au scan (statut `locké`/`locke`/`EN_COURS`, extraits du grep `statut`) : `k3m9-webhooks-dispatch`, `hdz4-store-signalements-id`, `hdz4-store-revue`, `hdz4-chatter-mentions-lu`, `4b17-page-billets-id`, `c411-installateur-pwa`, `c411-selecteur-photos`, `c411-suivi-ux-client`, `c411-suivi-erreurs-client`, `efje-feature-flags`, `4035-stripe-lib`, `t025-migration-doublon-0022`, `t045`, `t046a`, `t047-documents-stockage-p2`, `t048b-brevo-quota-cle-interne`, `t048e-limiteur-api-publique`, `t048f-webhooks-universign-route`, `t048g-openreplay`, `t049-commandes-payee`, `t050-universign-timeout`, `3ouu-billets-route`, `3ouu-adherents-route` — **aucun** ne cite `cles-api` ni `src/app/api/cles` → **cible abordable, audit mené (lecture seule)**.

## Résumé

**1 P1 / 3 P2 / 4 P3 / 4 Info.** Le P1 connu est **confirmé à l'identique** : la double garde `x-cle-interne` (timing-safe) **ET** session (`verifierDroit`) est **inopérante** — aucun appelant réel ne peut satisfaire les deux, donc `GET /api/cles-api` et `POST /api/cles-api` répondent 401 en production quelle que soit la voie d'accès (S2S sans cookie, navigateur sans clé). Tout le reste est sain : zod complet, `request.json()` gardé, `secretHash` jamais divulgué, secret 256 bits, MATRICE `clesApi` deny-by-default, injection nulle. Écarts complémentaires : les tests **mockent les deux gardes** (la contradiction passe en CI), **aucun journal d'audit** sur la création de clé, et un `clientId` auto-déclaré qui deviendra un IDOR cross-tenant dès la correction du P1.

## P1 — Constats

### P1-1 — Double garde inopérante : l'endpoint est inutilisable (confirmé, connu)

**Les deux gardes, dans les deux handlers** : `refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE")` puis `verifierDroit(request, "clesApi", …)` — `route.ts:24-28` (GET) et `route.ts:66-70` (POST).

**Voie 1 — appelant S2S (le seul réel) : il échoue à la 2ᵉ garde.**
- Seul appelant de GET/POST : `src/lib/cles-api-registre.ts` (`listerMesClesApi` :49-52, `creerMaCleApi` :60-64), appelé depuis `src/app/parametres-api/page.tsx:8` (Server Component) et `src/app/api/parametres-api/cles/route.ts:15,46` (conteneur client).
- `appelRegistre` n'envoie que `x-cle-interne` (`cles-api-registre.ts:34-38`) — **aucun cookie `session`** (le fetch part du serveur du conteneur client, aucun forwarding de cookie).
- Côté registre, `verifierDroit` lit exclusivement `request.cookies.get("session")` (`autorisation.ts:281-284,291-295`) → session absente → **401 « Non authentifié »**. La 1ʳᵉ garde (clé interne) passe, la 2ᵉ tue la requête.
- Conséquence UI : `appelRegistre` renvoie `undefined` sur tout non-2xx (`cles-api-registre.ts:39`) → repli D13 « registre injoignable » → **écran `/parametres-api` en 503/panne, création et liste de clés impossibles**.

**Voie 2 — navigateur direct : il échoue à la 1ʳᵉ garde.**
- Le proxy applicatif **exempte** `/api/cles-api` de la session (`proxy.ts:55-58`, `CHEMINS_PUBLICS`), donc la requête atteint bien la route sans cookie — mais le navigateur ne peut **pas** envoyer `x-cle-interne` : la variable est un secret serveur (`cle-interne.ts:13`, déclarée dans `env.ts`/`.env.example`/`provisionner-client.sh`, jamais exposée au client ; grep `x-cle-interne` côté `src/app`/`src/components` → 0 usage navigateur) → **401 « Non autorisé »** (`cle-interne.ts:21-29`).

**Bilan : la conjonction « clé interne valide » ∧ « session admin valide » n'est réalisable par aucun appelant du produit.** Aucun chemin ne transmet à la fois `x-cle-interne` et un cookie `session` ; et le registre central n'a de toute façon pas d'écran propre pour ces clés (`barre-navigation.tsx:104-106` : « le registre central n'a pas d'écran propre pour ça »).

**Correctif à trancher (hors périmètre lecture seule)** : aligner le contrat sur le modèle S2S des voisines (`/api/licence/verifier`, `/api/brevo/reserver-envoi` : clé interne seule + exemption proxy) **ou** sur le modèle session seule (`/api/parametres-api/*` côté client) — mais pas les deux. La 2ᵉ garde (`verifierDroit`, `route.ts:27,69`) est celle à retirer/casser côté registre, en vérifiant alors le `clientId` déclaré (voir P2-3).

## P2 — Constats

### P2-1 — Les tests mockent les deux gardes : la contradiction est invisible en CI (confirmé connu, ff3b P2-2)
`src/app/api/cles-api/route.test.ts:8-10` mock `@/lib/autorisation` (`verifierDroit: vi.fn()`), `:15-17` mock `@/lib/cle-interne` (`refuserSiCleInterneInvalide → null`), `:71` force `verifierDroit → null`. Les deux gardes **ne sont jamais exécutées pour de vrai** : le test « renvoie 401 quand il n'y a pas de session » (`:86-99`) **fabrique** la réponse 401 avec `mockReturnValue` au lieu de la produire par l'absence de cookie. Seul le branchement est verrouillé (`toHaveBeenCalledWith(request, "clesApi", …)`, `:94-98,146-150`) — la combinatoire « clé interne + session » (le P1-1) n'est testée nulle part, d'où une suite verte sur un endpoint mort. Même constat que `docs/coord-audit-ff3b-autorisation.ts.md:39` (P2-2).

### P2-2 — Création de clé API sans journal d'audit (nouveau)
`route.ts:107-124` insère en `db.insert(clesApi)` nu : **aucun** appel à `creerAvecAudit`/`consignerAudit` (`src/lib/ecriture-auditee.ts:34-52`, `src/lib/audit.ts:24-49`), alors que `audit.ts:16-22` l'exige « pour toute écriture critique » et que **18 routes homologues** l'utilisent (`grep creerAvecAudit(` → evenements, contacts, paiements, mouvements, cotisations, adherents, billets, budget, store/commandes…). Résultat : la naissance d'un **credential d'accès API** (qui ouvre l'API publique sur les tables scopées) ne laisse **aucune trace** — ni acteur, ni IP, ni chemin, ni valeurs « après ». D'autant plus gênant que la réponse 201 renvoie le secret en clair **une seule fois** (`route.ts:124`) : impossible d'établir *a posteriori* qui a reçu ce secret. Correction : transaction + `consignerAudit(tx, request, { action: "creation", table: "clesApi", entiteId, apres })` (le `returning()` fournit déjà l'id), idéalement aussi sur la révocation `PATCH [id]` (`[id]/route.ts:42-51`, hors cible).

### P2-3 — `clientId` auto-déclaré : IDOR cross-tenant latent (nouveau, latant sous P1-1)
GET accepte n'importe quel `?clientId=uuid` (`route.ts:30-39`) et POST n'importe quel `clientId` dans le corps (`route.ts:74-78,95`) **sans corroboration avec l'appelant** : la seule authentification S2S est la clé interne, qui est un secret **partagé potentiellement identique sur tous les conteneurs clients** (provisionné par `scripts/provisionner-client.sh` + `.env.example`, cf. AGENTS.md). Aujourd'hui le P1-1 bloque tout (401), donc le constat est **latent** : dès la correction du P1 (qui tranchera vraisemblablement « clé interne seule »), un conteneur compromis pourra **lister les clés des autres clients** (GET `?clientId=` d'autrui) et **créer des clés à leur place** (POST) — même famille que le conflit ouvert #395 (`cles-api/[id]` clientId auto-déclaré, `docs/conflits.md:406`) et #302 (`:313`). Correction : sur le registre, restreindre le `clientId` à la valeur annoncée par l'appelant (binding fiable, ex. signature du corps par la clé interne dédiée par client) ou table de correspondance clé→client.

## P3

1. **`catch` silencieux sans journalisation** : `route.ts:55-60` (GET) et `:125-130` (POST) avalent l'exception et renvoient le **même** message générique « Erreur lors de l'opération » (500) — aucun `console.error`, aucune trace : une panne DB est indiagnosticable côté serveur (grep `console.` dans le fichier → 0). Convention ailleurs : journaliser avant le 500 générique.
2. **Commentaire en contradiction avec le code** : `route.ts:17-22` affirme « pas de session, le registre fait confiance au réseau interne » et cite `/api/sav` comme précédent d'exemption proxy — or (a) la route exige immédiatement une session (`route.ts:27,69`), c'est exactement le P1-1 ; (b) `/api/sav` est **absent** de `CHEMINS_PUBLICS` (`proxy.ts:8-63`), la citation est fausse (déjà souligné dans `docs/coord-20261229-153000-q7z2-report.md:40`). Le commentaire doit suivre l'arbitrage du P1-1.
3. **Rotation de secret absente** : aucun endpoint de rotation (remplacement du secret d'une clé existante) — seule la révocation irréversible `PATCH [id]` (`[id]/route.ts:44`) + création d'une nouvelle clé. Accepté par conception (`route.ts:63-64`, `[id]:16-17` : le secret n'est affichable qu'une fois), mais une clé compromise impose de révoquer et redistribuer ; et la révocation est connue **inopérante sur les jetons déjà émis jusqu'à 1 h** (T-023, `docs/coord-audit-api-publique-20261230.md:64` — hors cible, déjà ouvert).
4. **GET sans 404 ni borne** : `clientId` inexistant → `200 []` (`route.ts:42-54`) au lieu d'un 404 (masque une faute de saisie côté appelant), et liste sans pagination (table faiblement peuplée, risque marginal — la route filtre par `clientId`).

## Info / points conformes (vérifiés)

- **Divulgation `secretHash`/secret** : le `select` GET n'expose que `id, nom, scopes, derniereUtilisation, revoqueeLe, createdAt` (`route.ts:43-50`) — **`secretHash` jamais sélectionné** ; le `returning()` POST non plus (`:116-121`). Le secret n'apparaît qu'en clair dans le 201 (`:124`), une seule fois, par conception ✔.
- **Taille du secret** : `randomBytes(32).toString("base64url")` = **256 bits** (`route.ts:105`) ≥ 128 bits exigés (conflit #161 `docs/conflits.md:172` → **satisfait**) ; hachage `hasherMotDePasse` (scrypt, `schema.ts:225,240`) ✔.
- **Validation zod + `request.json()` gardé** : GET valide `clientId` en uuid (`route.ts:13-15,30-39`, 400 sinon) ; POST enveloppe `await request.json()` dans `try/catch` → **400 « Corps JSON invalide »** (`route.ts:72-81`) — ce fichier est lui-même le **modèle cité** par 6+ audits (cotisations, dons, docs, echeances…) ✔. `cleApiCreationSchema` borne `nom` (trim, 1-200) et `scopes` (≥1, `validation.ts:420-424`) ; scopes re-vérifiés contre la liste fermée `scopeValide` → 400 (`route.ts:83-89`) ✔.
- **Erreurs 400/404/500** : validations → 400, client inexistant → 404 (`:98-103`), DB → 500 standard — hormis le catch silencieux (P3-1), conforme à la convention `{ error }` ✔.
- **Garde clé interne (1ʳᵉ)** : comparaison **timing-safe** réelle — longueur égale + `timingSafeEqual` (`cle-interne.ts:21-29`), **503 fail-closed** si `CLES_API_CLE_INTERNE` absente (`:13-19`) ✔.
- **MATRICE `clesApi`** : présente et deny-by-default — `administrateur` seul (`autorisation.ts:209-211`), `estAutorise` renvoie `false` pour toute entrée absente (`:277-279`) ✔.
- **Injection** : `clientId` validé uuid avant usage, requêtes Drizzle entièrement paramétrées (`.where(eq(...))`, `.values(...)`), aucun SQL/chaîne concaténé, `scopes` sur liste fermée ✔.
- **Proxy** : `/api/cles-api` exemptée de session (`proxy.ts:58`) — c'est le point de tension central du P1-1, pas une faille d'exposition par elle-même (la route re-garde elle-même) ✔.

## Divergence avec le briefing connu

| Attendu (P1 connu) | Constaté |
|---|---|
| P1 : **double garde inopérante = endpoint inutilisable** | **Confirmé à l'identique** (P1-1) — S2S sans cookie → 401 au 2ᵉ garde (`autorisation.ts:291-295`), navigateur sans clé → 401 au 1ᵉʳ (`cle-interne.ts:28`), aucun appelant ne satisfait la conjonction |
| nb P1 d'origine (coord-log : « 1 constat(s) P1 », 16:19:39) | **1 P1** — identique ✔ |

**Aucune divergence** : le constat connu est répliqué, aucun P1 nouveau. Écarts ajoutés vs la version perdue : 3 P2 (tests qui mockent les gardes — connu ff3b ; journal d'audit absent ; clientId auto-déclaré latent) et 4 P3. Fichier **non modifié** (lecture seule) ; seuls `docs/coord-3ouu-redo-audit-10-cles-api.md` et `docs/coord-log.md` ont été écrits.
