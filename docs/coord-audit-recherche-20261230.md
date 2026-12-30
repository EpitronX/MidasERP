# Audit P1 lecture seule — Famille « recherche » sous `src/app/api/` (2026-12-30)

- **Périmètre assigné** : `src/app/api/recherche/**` (« dernière famille libérée par l'annulation T-005 »).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-recherche-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre

**Le répertoire littéral `src/app/api/recherche/` n'existe pas** (glob `src/app/api/recherche/**` → 0 fichier ; `Get-ChildItem -Directory src\app\api` : aucun dossier `recherche`). La famille « recherche » du lot30 correspond en réalité à la seule route :

```
src/app/api/
└── recherche-entreprises/
    └── route.ts                      GET (L9-27) — 27 lignes, seule méthode exportée
```

Recherches complémentaires : glob `src/app/**/recherche*/**` → 1 fichier (celui-ci) ; grep `recherche-entreprises|rechercherEntreprises` dans `src/` → 18 occurrences, toutes sur ce périmètre (route, lib, test, 2 consommateurs UI). **Arbre retenu : 1 route / 1 fichier, 0 exclu.** L'écart de nom (`recherche/` vs `recherche-entreprises/`) est noté : la route existante est bien celle visée par « recherche » dans T-005 (« prospection/support/vitrine/**recherche** lot30 », `docs/coord-tasks.md:19`).

### Contrôle des locks (32 fichiers `docs/lock-*.md` au moment du scan)

- **Grep du périmètre** : `recherche` (insensible à la casse) sur `docs/lock-*.md` → **0 occurrence** ; idem `recherche-entreprises|api/recherche` → **0 occurrence**. Aucun lock — actif ou libéré — ne cite la route.
- **Locks actifs (statut locké) : 14** — `lock-audit-hdz4-echeances-financements-id`, `lock-audit-hdz4-questionnaires-id`, `lock-audit-hdz4-support-tickets-id`, `lock-audit-hdz4-webhooks-abonnements-id`, `lock-audit-v0hf-store-route`, `lock-t023`, `lock-t024`, `lock-t025`, `lock-t026`, `lock-t027`, `lock-t030`, `lock-t031`, `lock-t032`, `lock-t033` — **tous hors périmètre** (cibles : echeances/financements/questionnaires/support/webhooks/store/registre/limiteur/migration/clean-locks/registry/Brevo/modules/erreurs ; la cible `support/tickets/[id]` du lock hdz4 est la famille déjà auditéepar `coord-audit-support-20261230.md`, pas la mienne).
- **Locks libérés : 18** (`t004`, `t007`, `t010` ×2, `t022`, `t028`, `t029`, `t034`, `audit-4035-stripe-webhook`, `audit-e9ad-echanges-id-route`, `audit-efje-donnees-demo`, `audit-k9t4-webhooks-lib`, `audit-lib-api-publique-v1`, `audit-modules-client-postfix`, `audit-public-docs`, `audit-registre-cache-postfix`, `audit-store-activer-executer-postfix`, `audit-store-modules-commandes`).
- **T-005** : `docs/coord-tasks.md:19` → statut **ANNULE** (« Lot30 batch abandonné — lock lot30 libéré, routes disponibles pour audits individuels ») ; le fichier `lock-lot30-prospection-support-webhooks-vitrine-recherche.md` **n'existe plus** (nettoyage T-026) → l'ancienne zone interdite « recherche » n'est plus verrouillée.

**Résultat : 0 route exclue, aucun conflit de lock, périmètre intégralement auditable (1/1 route).**

---

## Méthode

- **Fichiers lus (intégral)** : la route `src/app/api/recherche-entreprises/route.ts` (27 l.) ; `src/lib/recherche-entreprises.ts` (60 l.) ; `src/lib/recherche-entreprises.test.ts` (75 l.) ; en contexte : `src/lib/autorisation.ts` (MATRICE `contacts` L44-47, `estAutorise` L277-279, `verifierDroit` L286-302), `src/proxy.ts` (L70-106), `src/lib/rbac-middleware.ts` (L17-46, L92-113), `src/lib/validation.ts` (`contactSchema.nom` L87), consommateurs UI `src/app/contacts/nouveau/page.tsx` (L21-42) et `src/app/contacts/[id]/contact-form.tsx` (L31-50), `src/lib/limiteur.ts` (appelants : `auth/login/route.ts:10`, `brevo/reserver-envoi/route.ts:5`).
- **Grille** : 1) auth/RBAC, 2) validation des paramètres de recherche (zod/tri, caractères, injection SQL/URL/SSRF), 3) limites (pagination, top-N, coût requête, temps de réponse), 4) exposition (fuite d'infos, méthodes HTTP, erreurs JSON `{ error }`).
- **Légende** : **P1** = exploitable sans condition rare (isolation/accès) · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention·sécurité défensive · **INFO** = documentation/comportement assumé.

---

## Route A — `GET /api/recherche-entreprises`

`src/app/api/recherche-entreprises/route.ts` (27 lignes) · dépendance : `src/lib/recherche-entreprises.ts` (60 lignes) · appelants UI : `contacts/nouveau/page.tsx:27-29`, `contacts/[id]/contact-form.tsx:37`.

### Points solides (non retenus comme constat)

- **Double auth en amont** : le proxy global exige une session valide avant même la route (`src/proxy.ts:81-87` → 401 JSON `{error:"Non authentifié"}` ; chemin absent de `CHEMINS_PUBLICS` `proxy.ts:8-63`), puis `verifierDroit(request, "contacts", "ecriture")` est la **première instruction** du handler (`route.ts:10-11`) → 401/403 JSON (`autorisation.ts:294,298`), deny-by-default (`estAutorise` `autorisation.ts:277-279`), MATRICE `contacts` : seuls `administrateur`/`gestionnaire` (`autorisation.ts:44-47`).
- **Validation du paramètre de recherche** : `q` requis, `trim()` non vide → 400 `{error:"Paramètre q requis"}` (`route.ts:13-16`) ; re-trimé côté lib (`recherche-entreprises.ts:39-40`).
- **Aucune injection** : **zéro accès DB** dans la famille (pas de SQL, donc pas de `sql` brut interpolé — grille « injection SQL » non applicable) ; `q` encodée via `encodeURIComponent` dans l'URL sortante (`recherche-entreprises.ts:42`) **et** côté client (`contacts/nouveau/page.tsx:28`, `contact-form.tsx:37`) ; `BASE_URL` hardcodée (`recherche-entreprises.ts:11`) → **SSRF non applicable** (aucun host contrôlé par l'utilisateur).
- **Top-N borné** : `limite = 5` par défaut, `page=1` fixe (`recherche-entreprises.ts:37,42`) ; la route n'expose que `q` (`route.ts:19` appelle `rechercherEntreprises(q)` sans 2ᵉ argument) → pas de `per_page` pilotable par le client, pas de pagination à maîtriser, **aucune table donc aucun index concerné**.
- **Exposition maîtrisée** : le résultat est un tableau de 5 champs publics dérivés de l'API gouv (`siren/nom/siret/adresse/tvaIntracommunautaire`, `recherche-entreprises.ts:53-59`) — **aucun champ interne** (pas de `clientId`, session, contact, montant) ; les erreurs sont JSON `{error}` (400 `route.ts:15`, 502 `route.ts:22-25`) avec message générique sans détail technique (le `catch` avala le status réel, `route.ts:21`).
- **Tests** : 3 tests unitaires stub `fetch` sur la lib (`recherche-entreprises.test.ts:9` vide sans appel réseau, `:19` mapping des candidats, `:67` erreur 503 propagée) — conforme au pattern « logique pure + stubs » d'AGENTS.md.

### Constats

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| A1 | **P2** | `route.ts:9-20` → `recherche-entreprises.ts:43` | **Aucun rate-limit ni quota sur un endpoint déclencheur d'un appel HTTP externe** : le handler appelle `fetch` vers `recherche-entreprises.api.gouv.fr` à chaque requête sans compteur, délai, cache ni contrôle (`grep "limiter\|limiteur\|quota\|rate"` dans la route → 0 résultat ; le seul commentaire sur le débit est une note, `recherche-entreprises.ts:32-34`). Un compte `administrateur`/`gestionnaire` (ou une session volée) peut spammer l'endpoint → volume de requêtes sortantes déclenché par le serveur, risque de throttling/bannissement de l'IP partagée du conteneur par le service gouv (dégradation pour tous les users de l'instance), et saturation des connexions sortantes. Condition : session valide sur un seul rôle ayant `contacts:ecriture` — d'où P2 et non P1. | Brancher `limiteur` (pattern `auth/login/route.ts:10`, `brevo/reserver-envoi/route.ts:5`) avec une clé par session, ou mieux : cache mémoire court (60 s) sur `q` normalisée (double bénéfice avec A8). |
| A2 | P3 | `route.ts:13-16` → `recherche-entreprises.ts:39-42` | **Aucune longueur maximale sur `q`** : seul un `trim()` + test de vide ; un `q` de plusieurs Mo (corpus arbitraire) est intégralement `encodeURIComponent`-isé (×3) dans une URL → mémoire/bande passante inutiles, rejet probable 414/400 par l'API gouv qui redescend en 502 chez nous. Le formulaire client n'impose pas non plus de `maxLength` visible sur l'input `nom`. | Valider `q` avec un zod `z.string().trim().min(1).max(200)` en tête de handler (aligné sur `contactSchema.nom` max 200, `validation.ts:87`) → 400 `{error}`. |
| A3 | P3 | `recherche-entreprises.ts:43` | **`fetch` sans timeout** : `await fetch(url)` n'a ni `AbortSignal.timeout` ni signal → si l'API gouv pend, la route pend aussi (worker Node occupé, aucune borne applicable côté appelant UI) ; en cascade, le 502 de `route.ts:21-25` n'arrive jamais. Pattern déjà maîtrisé ailleurs : `AbortSignal.timeout(5000)` (`src/lib/sav-registre.ts:44-52`). | `fetch(url, { signal: AbortSignal.timeout(5000) })` ; le timeout est alors attrapé par le `catch` existant → 502 inchangé. |
| A4 | P3 | `src/lib/rbac-middleware.ts:17-46` vs `route.ts:10` (consommé par `src/proxy.ts:96-98`) | **Couche RBAC unique** : `/api/recherche-entreprises` est absent de `PREFIXES_RBAC` → le filet centralisé (`verifierRbacCentralise`) saute (`regles.length === 0 → null`, `rbac-middleware.ts:97-98`) et **la route porte seule** le contrôle rôle/table. Le design annoncé est « les deux contrôles sont indépendants et redondants par construction » (`rbac-middleware.ts:4-8`) — ici la redondance est absente : toute régression future sur `verifierDroit` (retrait, mauvais paramétrage, refactor) ouvrirait l'endpoint sans aucun garde-fou. | Ajouter `{ prefix: "/api/recherche-entreprises", table: "contacts" }` à `PREFIXES_RBAC` (la méthode GET mappe → `lecture`, `rbac-middleware.ts:77-80` ; `gestionnaire`/`administrateur` ont les deux droits sur `contacts` → aucun impact de comportement, uniquement la couche de sécurité en plus). |
| A5 | P3 | `route.ts:21` | **`catch` silencieux sans trace** : `catch {` ne logge ni le status réel de l'API gouv (`recherche-entreprises.ts:46-48` construit une erreur porteuse de `response.status`, aussitôt perdue), ni un éventuel timeout (A3) → impossible de distinguer en monitoring « service gouv down », « throttling » et « bug applicatif » ; diagnostic support impossible. | `catch (e) { console.error("recherche-entreprises:", e); … }` (le 502 utilisateur reste identique). |
| A6 | INFO | `route.ts:10` + `autorisation.ts:44-47` + commentaire `route.ts:5-8` | **Droit `ecriture` exigé pour une opération de lecture** (« nom trompeur ») : la route ne fait que consulter un référentiel public mais demande `contacts:ecriture`, justifié par le commentaire (préremplissure du formulaire de création de tiers). Impact **nul aujourd'hui** : la MATRICE `contacts` n'accorde `lecture` à aucun rôle qui n'ait aussi `ecriture` (seuls `administrateur` et `gestionnaire`, qui ont les deux) — échec fermé, pas de sur-restriction réelle. | Laisser tel quel (délibéré et plus restrictif) ; si un rôle lecture-seule `contacts` est créé un jour, prévoir un droit dédié ou assouplir. |
| A7 | INFO | `route.ts:9` | **GET seule** : toute autre méthode (POST/PUT/DELETE) reçoit le 405 texte/HTML natif de Next.js, pas un JSON `{error}` — écart mineur à la convention « erreurs JSON » (même constat T6 du rapport support). | Optionnel : wrapper 405 JSON global (transverse). |
| A8 | INFO | `route.ts:18-20` + `recherche-entreprises.ts:43` | **Aucun cache** : chaque clic « Rechercher » = 1 appel externe frais, même `q` identique (l'UI ne déclenche qu'au clic explicite, `recherche-entreprises.ts:32-34` — comportement maîtrisé) ; combiné à l'absence de limite (A1), aucun amortissement du coût sortant. | Cache mémoire TTL court sur `q` (60 s), ce qui résout aussi une partie de A1. |
| A9 | INFO | `src/**/*.test.ts` (glob) | **Zéro test sur la route** : `grep "recherche-entreprises" src/**/*.test.ts` → uniquement `src/lib/recherche-entreprises.test.ts` (la lib). Le handler (validation `q` → 400, `refus` retourné tel quel, mapping 502) n'est couvert nulle part — les 3 points solides de comportement ne sont pas non plus non-régressionnés côté route. | Extraire la logique handler (validation + orchestration) dans une fonction pure testable, ou accepter l'écart au vu de la taille (27 l.) et le noter. |

**Route A : 0 P1 / 1 P2 / 4 P3 / 4 INFO.**

---

## Constats transverses (hors route, impactent le périmètre)

| # | Sév. | Localisation | Constat + preuve | Recommandation |
|---|------|--------------|------------------|----------------|
| T1 | INFO | `docs/` (étape 0) | **Écart de nom de périmètre** : le chemin assigné `src/app/api/recherche/**` n'existe pas ; la famille réelle libérée par T-005 est `src/app/api/recherche-entreprises/` (1 route). Aucun lock ne la couvre (0 occurrence grep), T-005 = ANNULE → auditable sans ambiguïté. | Aligner la nomenclature des prochaines assignations sur les chemins réels du dépôt. |
| T2 | INFO | `route.ts:13-19`, `recherche-entreprises.ts:37` | **Pagination non pertinente** : réponse bornée à 5 éléments (`per_page=5`, `page=1`), aucune table ni index concerné, aucun `offset/limit` utilisateur → les risques « coût de requête DB » et « top-N non borné » de la grille sont structurellement absents ici. | — |
| T3 | INFO | `contacts/nouveau/page.tsx:27-42`, `contact-form.tsx:37-49` | **Gestion d'erreur UI opaque** : toute réponse non-2xx (400/502) affiche le même texte « Recherche indisponible, saisissez les informations manuellement. » (`:33`, `:41`) — bon repli UX (D13-like) mais masque un 401 de session expirée (redirection login non déclenchée sur `/api/*`, `proxy.ts:85-87`). | Si `response.status === 401`, rediriger vers `/login`. |
| T4 | INFO | périmètre | **`supprimerParId` non pertinent** : aucune route écriture/DELETE dans la famille (GET uniquement) — rien à vérifier sur 404/409 ici. **Dates `AAAA-MM-JJ` non pertinentes** : aucun champ date dans les paramètres ni la réponse. | — |

---

## Bilan global

| Sévérité | Nb |
|----------|----|
| **P1** | **0** |
| **P2** | **1** |
| **P3** | **4** |
| **INFO** | **8** |
| **Total** | **13** |

**0 P1 / 1 P2 / 4 P3 / 8 INFO** — répartition : Route A `recherche-entreprises` = 0/1/4/4 (A1 / A2-A5 / A6-A9) ; transverse = 0/0/0/4 (T1-T4) ; points solides non retenus : 7 groupes (double auth, validation `q`, injection/SSRF, top-N borné, exposition, erreurs JSON, tests lib).

**1 route sur 1 auditable, 0 exclue pour lock.**

### Le P2 à corriger en priorité (aucun GO demandé, audit lecture seule)

1. **A1 — aucun rate-limit/cache sur un endpoint déclencheur d'appel externe** (`route.ts:9-20`, `recherche-entreprises.ts:43`) : spam possible par session valide → throttling/bannissement IP du conteneur sur l'API gouv. Fix : `limiteur` par session ou cache 60 s sur `q` (corrige aussi A8) ; coupler à A3 (`AbortSignal.timeout(5000)`) et A2 (`q` ≤ 200 car).

### Interdictions respectées

- Aucun fichier hors `docs/coord-audit-recherche-20261230.md` créé/édité ; aucun fichier `src/` modifié ; aucun lock posé ni libéré ; aucun commit ; aucune commande npm (uniquement `git branch --show-current`, `git status`, lectures/greps) ; **aucune question posée à l'utilisateur**.
