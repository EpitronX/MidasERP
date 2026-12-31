# Audit VAGUE A — Vitrine / Portfolio (lecture seule)

- **Périmètre** : `src/lib/vitrine-portfolio.ts` (+ `.test.ts`), `src/scripts/traduire-vitrine.ts`, `src/app/vitrine/**` (4 pages), `src/app/api/vitrine-informations/route.ts`, `src/app/parametres-vitrine/**`, + dépendances directes : `src/lib/registre-cache.ts`, `src/lib/texte-riche.ts`, `src/lib/traduction.ts`, `src/lib/expiration-pages.ts`, `src/lib/validation.ts`, `src/lib/autorisation.ts` (MATRICE), `src/proxy.ts`.
- **Branche** : `phase-2-conception-design` — **HEAD `4b3fd4f`** (docs(coord): rapport k3m9…).
- **Mode** : AUDIT P1 LECTURE SEULE — **aucun fichier `src/**` modifié, AUCUN COMMIT**, seul ce rapport a été écrit.

---

## 0. GATES PRÉALABLES

| Gate           | Résultat                                                                       | Preuve                                  |
| -------------- | ------------------------------------------------------------------------------ | --------------------------------------- |
| R2 mémoire     | **GO** — `FreePhysicalMemory=7552996 KB` (> 1 300 000 KB)                      | `wmic OS get FreePhysicalMemory /Value` |
| Lock périmètre | **GO** — aucun `docs/lock-*.md` avec `statut=locké` couvrant vitrine/portfolio | voir détail ci-dessous                  |

**Détail lock** : 27 fichiers `lock-*.md` mentionnent « vitrine » — **tous en exclusion** (« zones interdites … vitrine ») ou en périmètre libéré :

- `docs/lock-t046b-audit-recon.md` (seul lock couvrant `/vitrine*`) : `statut: libéré — audit livré (2026-12-30T19:51:18Z / 20:51:18+01:00)`, owner recon-t046b, ligne 7.
- Locks encore `statut : locké` sur le repo : `lock-audit-4035-stripe-lib.md`, `lock-audit-v0hf-budget-id.md`, `lock-audit-hdz4-push.md`, `lock-t024-limiteur-multi-instance.md`, `lock-layout-conflit-r3x9.md`, `lock-t048d-paiement-preuve-e9ad.md` — **aucun ne couvre le périmètre vitrine/portfolio**.
- Aucun `lock-*-vitrine*`, `lock-*-portfolio*` n'existe (glob `docs/lock-*.md`).

---

## 1. FAITS (état du code, recoupés)

**F1 — Arbre de travail vs HEAD** : `git diff HEAD --name-only -- src/app/vitrine src/app/api/vitrine-informations src/lib/vitrine-portfolio.ts src/lib/texte-riche.ts src/app/parametres-vitrine` → **vide** : tout le périmètre vitrine est **identique à HEAD** (les preuves `git show HEAD:<fichier>` ci-dessous sont donc valables sur le code lu).

**F2 — Seule exception** : `src/lib/registre-cache.ts` est **modifié non commité** (` M`, +54/−10) : correctif T-030 « fail-closed borné » du repli manuel (`DUREE_REPLI_MANUEL_MS = 30 min`, `console.warn` unique d'expiration). Toute conclusion D13 est formulée sur **l'arbre de travail** (cf. Q3).

**F3 — Rendu public** : `src/proxy.ts:28-29` place `"/vitrine"` dans `CHEMINS_PUBLICS` (accès sans session, `pathname.startsWith`) ; `/parametres-vitrine` et `/api/vitrine-informations` **ne sont pas** dans la liste → session exigée (`src/proxy.ts:81-91` : redirect `/login` pour les pages, 401 pour les API) + `verifierRbacCentralise` (`src/proxy.ts:96-98`).

**F4 — Aucun `console.*`** dans le périmètre : `git grep -n "console\." -- src/app/vitrine src/app/api/vitrine-informations src/lib/vitrine-portfolio.ts src/lib/texte-riche.ts src/app/parametres-vitrine` → **exit 1 (0 occurrence)**. Seul `src/scripts/traduire-vitrine.ts` (cron, l.37/62/67/73/84) en contient — script externe, légitime.

**F5 — Tests présents** : `src/lib/vitrine-portfolio.test.ts` (stub `vi.stubEnv` REGISTRE_URL/CLIENT_ID, https refusé, repli) et `src/lib/texte-riche.test.ts` (« javascript:alert(1) » → `false`, traversal `../` → `false`).

---

## 2. CONSTATS

### P1 — **AUCUN**

**Contrôle 1 : public vs authentifié / fuite PII — conforme.**

- `src/app/vitrine/evenements/page.tsx:31-47` : `select` strictement limité à `evenements.nom/date` + `lieux.nom/ville`, avec filtre `archive = false` (l.42), `statut != "annule"` (l.43), `date >= aujourd'hui` (l.44). **Aucun budget, artiste, prix, montant, email** — conforme au commentaire l.14-15. _Preuve :_ `git show HEAD:src/app/vitrine/evenements/page.tsx` (identique au fichier lu, cf. F1) → `select({ id, nom, date, lieuNom, lieuVille })` uniquement.
- `src/app/vitrine/informations/page.tsx:53-58` expose `adresse/téléphone/email/horaires` : **volontairement public** — champs saisis explicitement comme « E-mail de contact » dans le formulaire d'administration (`src/app/parametres-vitrine/parametres-vitrine-form.tsx:56-62`), commentés « informations générales, publiques et sans connexion » (l.14-15). Aucune PII d'artiste, aucun montant interne.
- `src/app/vitrine/page.tsx:31` (`publie = true`) et `src/app/vitrine/[id]/page.tsx:27` (`publie = true`) + `estExpiree` (l.30) → brouillons/expirés jamais servis.
- `src/app/api/vitrine-informations/route.ts:12,20` : `verifierDroit(..., "lecture"/"ecriture")` présent sur les 2 méthodes ; MATRICE déclarée `administrateur/gestionnaire` (`src/lib/autorisation.ts:131-134`, recoupé `git show HEAD:src/lib/autorisation.ts`).

**Contrôle 2 : échappement (XSS stocké) — conforme.**

- Seuls 2 `dangerouslySetInnerHTML` dans `/vitrine` : `src/app/vitrine/informations/page.tsx:52` et `src/app/vitrine/[id]/page.tsx:64`, **tous deux enveloppent `rendreTexteRiche(...)`**.
- `src/lib/texte-riche.ts:7-14` échappe `& < > " '` **avant** toute transformation (`transformerLigne` l.17, `<p>/<ul>` l.34/37) → impossible d'injecter du HTML/JS. _Preuve :_ `git show HEAD:src/lib/texte-riche.ts` (identique, F1).
- Tout le reste du contenu est rendu en **enfants React** (échappement automatique) : `page.titre`, `titre`, `adresse`, `telephone`, `email`, `horaires`, `evenement.nom/lieuNom/lieuVille` (ex. `vitrine/page.tsx:71`, `informations/page.tsx:54-57`, `evenements/page.tsx:56-61`).
- `?lang=` : `langueValide` = **allowlist** sur `VITRINE_LANGUES_CIBLES` (`src/lib/traduction.ts:33-37`) → ni `javascript:` ni injection via `SelecteurLangue` (composant serveur, `src/components/selecteur-langue.tsx:19-26`).

**Contrôle 3 : frontière client/registre — conforme.**

- `REGISTRE_URL` / `CLIENT_ID` lus uniquement en **lib serveur** : `src/lib/registre-cache.ts:99-100` (importée par des Server Components). Aucun fichier du périmètre n'est `"use client"` et ne lit ces env (le seul `"use client"` du périmètre, `parametres-vitrine-form.tsx:1`, ne fait que `fetch("/api/vitrine-informations")` en relatif).
- Aucune fuite dans le HTML : grep `registreUrl|clientId=\{process` sur `src/` → **0 match** ; aucune variable `NEXT_PUBLIC_*` ; le seul autre lecteur, `src/components/barre-navigation.tsx:122`, est un composant **serveur** (pas de directive `"use client"` en tête, vérifié).

**Contrôle 4 : D13 dégradation silencieuse — conforme.**

- `creerVerificateurRegistre` **ne lève jamais** : `fetch` try/catch (`registre-cache.ts:119-126`), `response.json` try/catch (l.133-137), `extraire` try/catch (l.148-152), corps invalidé par zod avant exploitation (l.142-145) → retour `{type:"indisponible"}` → repli.
- **Timeout 3 s** (`AbortSignal.timeout(3000)`, l.122), **TTL borné** `DUREE_CACHE_MS_DEFAUT=5 min` / `MAX=30 min` (l.28-29), **grâce bornée** `DUREE_GRACE_MS=5 min` (l.33), **fail-closed** au-delà (l.216-244), **https only** (l.63-69, testé en env aussi).
- Côté vitrine : option inactive / registre absent → **`notFound()` = 404**, jamais 500 : `src/app/vitrine/evenements/page.tsx:22-23`, `src/app/vitrine/informations/page.tsx:21-23`. Aucun `throw` possible dans `portfolioActif` (`src/lib/vitrine-portfolio.ts:8-11`).

**Contrôle 5 : SSRRF — conforme.**

- **Aucun `fetch` côté serveur d'une URL issue d'un utilisateur** dans le périmètre (grep `fetch(` → 0 dans `src/app/vitrine`, `texte-riche.ts`, `api/vitrine-informations`).
- `photoUrls` : validées **à l'écriture** par `urlPhotoValide` (`src/lib/texte-riche.ts:46-56` : `/uploads/` étroit **ou** http/https, `javascript:`/`data:` refusés), appelées dans `src/app/api/pages-publiques/route.ts:50` et `src/app/api/pages-publiques/[id]/route.ts:31`, puis rendues en `<img src={url}>` (`vitrine/[id]/page.tsx:58-63`). **Aucune utilisation de `next/image`** dans le projet (grep → 0 match) → pas de vecteur SSRF via `/_next/image`. `photoUrls` et `urlPhotoValide` introduits dans **le même commit `d79a3ac`** (`git log -S`) → pas de lignes héritées non validées.
- `REGISTRE_URL` : env serveur only + garde https + chemin fixe `/api/licence/verifier` (`registre-cache.ts:63-69,120-122`) → pas de SSRF.

**Contrôle 6 : validation zod / erreurs JSON — globalement conforme.**

- `validerCorps(vitrineInformationsSchema, ...)` → 400 `{ error }` (`route.ts:30-33`), schéma typé avec `email`, `max(500/50/1000)` (`validation.ts:281-287`). Aucun champ `date` dans ce périmètre → critère `AAAA-MM-JP` sans objet ici (mais cf. P3-4 hors périmètre).
- Aucune fuite d'erreur : messages zod statiques, pas de `console.*`, pas de détail d'infra renvoyé (`route.ts:24-27` : message générique « Option … non activée »).

### P3 — 4 constats

**P3-1 — 500 public sur `/vitrine/[id]` si l'`id` n'est pas un UUID.**

- Ligne exacte : `src/app/vitrine/[id]/page.tsx:24-28` — `where(and(eq(pagesPubliques.id, id), eq(pagesPubliques.publie, true)))` avec `id` brut de l'URL (`params`, l.21).
- `pagesPubliques.id` est un **`uuid`** (`src/db/schema-metier.ts:455`) → une requête `/vitrine/nimportequoi` fait lever `invalid input syntax for type uuid` par Postgres, non catchée → **500** sur une route **publique non authentifiée** (au lieu d'un 404).
- _Preuve_ : `git show "HEAD:src/app/vitrine/[id]/page.tsx"` (fichier = HEAD, F1) ; colonne `id: uuid("id").primaryKey()` recoupée par `git show HEAD:src/db/schema-metier.ts`.
- **Non reproduit** (interdiction d'exécuter serveur/tests) : constat de code, logique certaine mais à confirmer par repro.
- Impact : bruit 500 sur route publique, pas de fuite de données (page d'erreur générique en prod). Correctif : `z.string().uuid()` sur `params.id` → `notFound()`.

**P3-2 — JSON invalide → 500 au lieu de 400 sur `PUT /api/vitrine-informations`.**

- Ligne exacte : `src/app/api/vitrine-informations/route.ts:30` — `validerCorps(vitrineInformationsSchema, await request.json())` : `await request.json()` est évalué **avant** `validerCorps` et hors `try` → `SyntaxError` non catchée → 500 ; aucun plafond de taille de corps non plus.
- _Preuve_ : `git show HEAD:src/app/api/vitrine-informations/route.ts | Select-String "request.json"` → `const validation = validerCorps(vitrineInformationsSchema, await request.json());` (identique au fichier lu).
- Correctif existant dans le code : `lireCorpsJson` (`src/lib/limiteur-api-publique.ts:283-296`) renvoie déjà `{ok:false, statut:400, message:"Corps JSON invalide"}` (+ 413 taille bornée). Auth requise → sévérité limitée.

**P3-3 — Champ `texte` sans longueur maximale.**

- Ligne exacte : `src/lib/validation.ts:282` — `texte: z.string().trim().optional()` alors que `adresse max(500)`, `telephone max(50)`, `horaires max(1000)` (l.283-286) et que `pagePubliqueSchema.contenu` impose `min(1)` sans max non plus (l.274).
- _Preuve_ : `git show HEAD:src/lib/validation.ts | Select-String "vitrineInformationsSchema"` → bloc identique.
- Impact : un administrateur/gestionnaire (authentifié) peut stocker un texte illimité en base, régénéré en HTML chaque nuit par DeepL + affiché publiquement. Correctif : `max(...)`.

**P3-4 (hors périmètre, signalé) — `date` non validée au format `AAAA-MM-JJ` sur les pages publiques qui alimentent la vitrine.**

- Ligne exacte : `src/lib/validation.ts:273` — `date: z.string().trim().nullable().optional().or(z.literal(""))` au lieu de `dateSchema` (`src/lib/validation.ts:7`), utilisé par `src/app/api/pages-publiques/route.ts:44` et `.../[id]/route.ts:25`.
- _Preuve_ : `git show HEAD:src/lib/validation.ts` → même ligne.
- Périmètre `/api/pages-publiques*` non mandaté ici (routes `/api/vitrine*` et `/vitrine*` seulement) → **INFO pour COORD1** : arbitrage ou tâche dédiée.

### INFO

- **I1** — `GET /api/vitrine-informations` (`route.ts:11-17`) n'appelle **pas** `portfolioActif()` alors que le `PUT` le fait (l.23) : cohérent pour la lecture de la config, mais la page publique renvoie 404 pendant que l'API renvoie 200. Aucun impact de sécurité (auth + droit exigés).
- **I2** — `console.warn` **serveur** dans `src/lib/registre-cache.ts:210` et `:238` : délibéré, émis **une seule fois** (l.95-96, 236-237), jamais dans les fichiers vitrine. **Ces lignes ne sont pas encore commitées** (cf. F2) : à ne pas confondre avec HEAD qui n'a que le `console.warn` « repli sur valeur cachée » (`git show HEAD:src/lib/registre-cache.ts`).
- **I3** — Latence publique : avec un registre injoignable, chaque expiration de TTL (5 min) coûte jusqu'à **3 s** sur `/vitrine*` (timeout `registre-cache.ts:122`). Jamais un 500 (D13 respecté).
- **I4** — Cron `src/scripts/traduire-vitrine.ts` : sortie silencieuse `exit 0` si `DEEPL_API_KEY`/`VITRINE_LANGUES_CIBLES` absents (l.66-75), `console.error` + `exit 1` en cas d'erreur (l.81-86) ; hôte DeepL fixe (l.41-46 de `traduction.ts`) → pas de SSRF, mais le **contenu des pages publiques est envoyé à DeepL** (fonctionnalité assumée, documentée l.10-16).
- **I5** — MATRICE : `pagesPubliques` (l.127-130) et `vitrineInformations` (l.131-134) bien déclarées (deny-by-default respecté), recoupé `git show HEAD:src/lib/autorisation.ts`.
- **I6** — Uploads photos : noms `randomUUID()` (`src/app/api/pages-publiques/upload/route.ts:54`), dossier `/uploads` public par design (`src/proxy.ts:30-32`) → non devinables.

---

## 3. AUCUN COMMIT

Aucune modification de `src/**`, aucun `git commit`, aucun lint/build/test exécuté, aucun bus (tasks/registry/log/locks) touché. Écriture : **uniquement** `docs/coord-audit-vitrine-portfolio.md`.

## 4. RISQUES

1. **P3-1 (500 public sur UUID invalide)** — le plus visible : sondeurs/scanners de bots génèrent des 500 sur une route publique ; pollue la supervision, pas de fuite.
2. **P3-2 / P3-3** — robustesse d'écriture côté admin : 500 sur corps non-JSON, charge illimitée en base. Nécessite une session admin/gestionnaire (MATRICE) → pas exploitable par un anonyme.
3. **P3-4** — incohérence du critère « dates AAAA-MM-JJ » sur la route qui alimente la vitrine (hors périmètre, à arbitrer).
4. **Risque de faux verdict D13** : `registre-cache.ts` est modifié non commité (T-030) ; si COORD1 juge sur HEAD, le constat « fail-closed borné » disparaît (HEAD renvoie `process.env[repliEnvVar] === "true"` en permanence → **droit réactivable à vie** après redémarrage, cf. commentaire du correctif l.35-40).

## 5. PROCHAINE ACTION

Proposer à COORD1, **après accord explicite** (audit en lecture seule) :

1. `src/app/vitrine/[id]/page.tsx` : guard `z.string().uuid()` sur `params.id` → `notFound()` (P3-1, 3 lignes).
2. `src/app/api/vitrine-informations/route.ts` : remplacer `await request.json()` par `lireCorpsJson(request)` → 400/413 (P3-2).
3. `src/lib/validation.ts` : `max()` sur `vitrineInformationsSchema.texte` et `pagePubliqueSchema.contenu` (P3-3).
4. QA ciblé en fin de vague : `npm run lint` → `npm test` → `npm run build` (interdit ici).

## 6. QUESTIONS POUR COORD1

- **Q1** : P3-1/P3-2/P3-3 — correctifs dans la VAGUE A courante, ou report en tâche séparée (audit = lecture seule) ?
- **Q2** : P3-4 (`pagePubliqueSchema.date` hors périmètre `/api/pages-publiques*`) — ouvrir une tâche dédiée ou l'ignorer ?
- **Q3** : le constat D13 (fail-closed borné de `registre-cache.ts`) repose sur l'**arbre de travail non commité** (F2). Dois-je le juger sur HEAD (`4b3fd4f`) ou sur l'état actuel ? Sur HEAD, le repli manuel reste ouvert indéfiniment → **régression P1 potentielle** si le correctif T-030 n'est jamais commité.
- **Q4** : faut-il étendre l'audit à `/api/pages-publiques*` et `/uploads` (alimentent directement la vitrine, hors périmètre mandaté) ?
