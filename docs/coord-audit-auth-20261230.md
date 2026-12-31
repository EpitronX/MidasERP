# Audit P1 lecture seule — Famille `src/app/api/auth/**` (2026-12-30) — **RAPPORT FUSIONNÉ**

> **Réconciliation (COORD1)** : ce fichier a fait l'objet d'une collision d'écriture entre **deux agents**. Le présent rapport fusionne en un seul :
> - **Version A** (agent audit dédié `auth`, plus ancienne) : **17 constats = 1 P1 / 7 P2 / 3 P3 / 6 INFO** — IDs `NA1-NA3`, `NB1-NB8`, `NI1-NI6`.
> - **Version B** (agent inventaire, plus récente, contenu du working tree avant réconciliation) : **11 constats = 0 P1 / 4 P2 / 4 P3 / 3 INFO** — IDs `T1-T8`, `L1-L2`, `O1`.
> - **Version A retrouvée intégralement** dans `.next/standalone/docs/coord-audit-auth-20261230.md` (copie du build `standalone`, 17 483 o) : aucun constat perdu, **pas de reconstruction nécessaire**. Version B était le contenu du working tree (fichier `??` untracked, aucun commit, aucun stash la contenant).
> - **6 doublons fusionnés** (sévérité la plus haute retenue) : `NB1/O1` (logout), `NA1/T7` (tests), `NB3/T5` (corps non borné), `NB4/T1` (plafond IP/compte), `NB5/T3` (Map limiteur), `NA2/T4` (journal absent).
> - **Chiffres fusionnés : 1 P1 / 8 P2 / 5 P3 / 8 INFO = 22 constats** (28 bruts − 6 doublons).

- **Périmètre assigné** : les 2 routes de la famille `auth` (`login`, `logout`), grille du modèle `docs/coord-audit-api-publique-20261230.md` (auth/RBAC, validation zod, idempotence/édition, exposition) + vérification de non-régression des fixes **T-009** et **T-001**.
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, **aucun lock posé ni libéré**, aucun commit, aucune commande npm, aucune question à l'utilisateur. **Seul fichier édité : `docs/coord-audit-auth-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée par les deux versions : `git branch --show-current`).
- **Choix de cible (B)** : aucune famille restante n'avait de rapport `auth` ; `auth` n'est couverte par aucun lock (étape 0). Audits antérieurs hors série 20261230 et désynchronisés (cf. F22) : T-008 login, T-001 logout, T-007 `src/lib/auth.ts` (`coord-tasks.md:21` : 0 P1 / 3 P2 / 3 P3 / 3 INFO, correction code RESTE À FAIRE).
- **Convention de sévérité (commune)** : **P1** = exploitable sans condition rare / invariant de sécurité non tenu à l'entrée ; **P2** = faille réelle sous conditions précises ; **P3** = robustesse/convention/observabilité ; **INFO** = documentation/comportement assumé ou conforme.

---

## Étape 0 — Arbre, locks, antériorité, non-régression

### Arbre du périmètre (A + B concordants)

```
src/app/api/auth/                  glob → 2 fichiers, 2 handlers POST, 93 lignes, 0 test colocalisé
├── login/route.ts    POST (L31)   86 l.
└── logout/route.ts   POST (L3)     7 l.
```

- **2 routes / 2 handlers**, tous `POST` (GET/PUT/DELETE → 405 natif Next, hors JSON). Aucun `[id]`, aucune autre méthode, aucun `.test.ts`.
- **Répartition auth (B)** : `verifierDroit` **0** (délibéré : routes pré-auth, cf. F21) · limiteur `estLimite` **1** (login) · aucune auth **1** (logout, délibéré, cf. `proxy.ts:5-11`).

### Contrôle des locks

- **A** : 2 passages (environnement concurrent) — **67** puis **77** fichiers `docs/lock-*.md` (créations en direct), statut relu dans chaque fichier ; **~9 locks actifs** au passage 2 (`t024-limiteur`, `t025-migration-0022`, `t035-modules-client`, `23vr-instrumentation`, `r3x9-env`, `e9ad-anonymisation-contact`, `4b17-expiration-pages`, `efje-modeles-questionnaires`…).
- **B** : 69 fichiers au scan (trackés + untracked), motifs `src/app/api/auth`, `api/auth`, `login`, `logout`, `auth.ts`, `limiteur`, `session`.
- **Résultat commun : 0 occurrence de `api/auth|auth/login|auth/logout` dans aucun `lock-*.md` → 0 route exclue, 2/2 auditable, STOP non déclenché.** (`lock-t008-login-route.md` n'existe plus ; `lock-audit-r3x9-communaute-auth` couvre `src/lib/communaute-auth.ts` seulement — lib distincte, famille `communaute`, `locké` au passage 1 puis `libéré` au passage 2, non bloquant dans les deux cas.)
- **Chevauchements de lecture seule sur des libs du contexte (B)** : `lock-t024-limiteur-multi-instance` → **locké** (`limiteur.ts`, appelé par login L10) ; `lock-audit-r3x9-audit-lib` → **locké** (`audit.ts`, lu, jamais appelé par la famille) ; `lock-audit-hdz4-couverture-rbac` → **libéré**. **Aucune reco de ce rapport ne modifie ces fichiers sans passer par leur lock.**
- **Locks actifs couvrant d'autres familles (B)** : `t036-brevo-quota`, `t035-modules-client`, `t037-erreurs`, `4b17-diffusion-calcul`, `3ouu-configuration-initiale-taux-tva` (import/entités libérés), `r3x9-communaute-auth`, `efje-feature-flags`, `23vr-sentry-config`, `t024-limiteur`, `t025-migration-0022`, `r3x9-audit-lib`.
- **Corrections aux locks annoncés par COORD1 (B)** : `lock-audit-3ouu-stripe-webhook` = **libéré** (audit livré) et `lock-audit-4035-stripe-webhook`/`-stripe-lib` = **libérés** → famille `stripe` **plus** lockée ; `lock-audit-hdz4-echeances-financements-id` = **libéré** → `echeances`/`financements` non lockés ; `t035` couvre la **lib** `modules-client.ts` (pas une route `api/modules-actifs`). Familles restantes **sans aucun lock actif** : `adherents`, `artistes`, `auth` (audité ici), `budget`, `cles-api`, `connecteurs-prospection`, `consentements`, `contacts`, `diffusion-plateformes`, `docs`, `dons`, `echanges`, `export-fec`, `health`, `licence`, `materiel`, `mouvements`, `pages-publiques`, `parametres-financiers`, `push`, `recherche-entreprises`, `releves-bancaires`, `stripe`, `utilisateurs`, `whatsapp-groupes`.

### Antériorité (A — à ne pas redoubler)

| Source | Ce qu'elle couvre déjà | État |
|---|---|---|
| **T-001** (`coord-tasks.md:15`, audit logout FAIT) | POST seul, pas de check auth/CSRF, suppression cookie seule, pas d'invalidation serveur | Audit FAIT ; **correctif jamais appliqué** (confirmé → F1) |
| **T-008** (`coord-20261229-060500-a1b2-report.md:28-33`) | `request.json()` sans try/catch, XFF pris tel quel | Audit FAIT ; corrigé par T-009 — mais rapport **désynchronisé** aujourd'hui (→ F22) |
| **T-009** (`lock-t009-fix-auth-login.md`, commit `a987d38`) | try/catch JSON, IP fiable `ipCliente()`, validations zod | **Fix FAIT — vérifié présent (F15)** |
| **T-007** (`coord-tasks.md:21`) | `src/lib/auth.ts` : 0 P1 / 3 P2 / 3 P3 / 3 INFO | Audit livré, **correction code RESTE À FAIRE** (révocation → couple F1/F7) |
| `lcln-report.md:25` (route jumelle `communaute/auth/connexion`) | P1-2 email non normalisé, P2-1 corps non borné, P2-2 mdp sans `.max()`, P2-4 aucun audit_log, P2-5 0 test | Mêmes racines sur `auth/login` → F3/F4/F10/F2 |
| `r9en-report.md` (P1-06, P1-1, P1-3, P1-10, C3) | `cookies.delete` sans options, confiance XFF, Map non bornée, pas de fuite (HASH_FACTICE OK), pas de journalisation des refus | Confirmés → F8/F6/F9/F10 |
| `m7wq-report.md:55-56`, `9swh-report.md:584` | Clé `IP:email` : XFF spoofable, sans normalisation, pas de plafond IP/compte | Confirmés → F5/F3 |
| `ff3b-validation.ts.md` P3-3 + `h5v2-report.md:105` V1 (P1) | `identifiantsSchema.motDePasse` sans `.max()` — « DoS hash CPU » | Confirmé (F4) ; **gré CPU réfuté par mesure** (divergences) |
| `lcln` A1 (auth.ts + cookie) ; `jRke-2:246`, `coord--:362` ; `3ouu` P2-1 | Pas de révocation, rôle/actif figés | Confirmés → F1/F7 |

### Non-régression **T-009** (login) — A, confirmée par B

| Fix T-009 attendu | Présent ? | Preuve |
|---|---|---|
| try/catch sur `request.json()` → 400 JSON | **OUI** | `login/route.ts:32-37` → 400 `{ error: "Corps JSON invalide" }` |
| IP fiable (pas XFF brut) | **OUI** *(avec réserve → F9)* | `login/route.ts:22-29` `ipCliente()` : 1ʳᵉ valeur XFF trimée → repli `x-real-ip` → repli `"inconnue"` ; clé `:45` |
| Validations zod | **OUI** | `login/route.ts:39-42` `validerCorps(identifiantsSchema, …)` (`validation.ts:739-751`, schéma `:253-256`) |

**Verdict T-009 : 3/3 correctifs présents, non régressés** (derniers commits : `a987d38` T-009, `0b0723e`, `55ba07e` création).

### Non-régression **T-001** (logout) — A

| Fix T-001 attendu | Présent ? | Preuve |
|---|---|---|
| Invalidation de session côté serveur | **NON** | `logout/route.ts:1-7` : 7 lignes **inchangées depuis `55ba07e`** (`git log` = 1 commit d'origine) ; grep `src/` : ni table de révocation, ni compteur de génération, ni `jti` — `auth.ts:46-68` ne connaît que signature + `expiresAt` |

**Verdict T-001 : correctif ABSENT** → consigné en **F1 (P1)**, déjà signalé non corrigé par `jRke-2:246`, `coord--:362`, `lcln` A1 (gré P2).

---

## Constats — P1 (1)

| # | Sév. | Origine | Fichier:ligne | Constat + preuve | Recommandation |
|---|------|---------|---------------|------------------|----------------|
| **F1** | **P1** | **A+B** (`NB1`+`O1`) | `logout/route.ts:1-7` (surtout `:4-5`, suppression cookie **seule**) vs `auth.ts:35-44` (jeton HMAC stateless, sans `jti` ni révocation) | **Correctif T-001 absent — aucune invalidation serveur** : la déconnexion ne fait que supprimer le cookie côté client ; un jeton copié (vol, partage, XSS ailleurs) reste **valide jusqu'à 12 h** après la déconnexion, un changement de mot de passe ou une désactivation. Défaut **T-001 déjà ouvert** (`coord-tasks.md:15`, correctif non fait) et **répliqué** sur la session communauté (`do0t-report.md:271`) ; T-007 liste la « révocation session » RESTE À FAIRE. *(B notait P2, A P1 → retenu **P1**, cf. divergences.)* | Révocation serveur partagée (génération/`jti` stocké, vérifié par `verifierJetonSession` — modèle T-023 jetons API déjà en place) + bouton de déconnexion communauté. À traiter avec T-007. **GO COORD1 requis** (couple avec F7). |

## Constats — P2 (8)

| # | Sév. | Origine | Fichier:ligne | Constat + preuve | Recommandation |
|---|------|---------|---------------|------------------|----------------|
| **F2** | **P2** | **A+B** (`NA1`+`T7`) | glob `src/app/api/auth/**/route.test.ts` → **0 fichier** ; `src/lib/auth.test.ts` (tests lib seule), `src/lib/limiteur.test.ts` (4 tests lib) | **0 test de route sur login/logout** : aucun test ne régresse les contrats correctifs — 400 JSON invalide, 400 zod, 401 générique, 429, 200+cookie `httpOnly/12 h`, 405 GET, logout 200+suppression, appel de `enregistrerEchec` sur chaque branche d'échec, flags du cookie. Les fixes **T-009/T-001 sont non verrouillés en CI**. *(A = P2, B = INFO → retenu **P2**.)* | Extraire la logique testable (clé du limiteur, décision 401/429) ou `route.test.ts` avec stubs `db` (pattern AGENTS.md), min. 4 cas 400/401/429/200. |
| **F3** | **P2** | **A** (`NB2`) | `validation.ts:254` (trim, **pas** de `toLowerCase`) + `login/route.ts:45,57` + `schema-metier.ts:51` (`text().unique()` case-sensitive) | **Email non normalisé en casse** dans la clé du limiteur **et** dans le lookup DB : chaque variante de casse ouvre un compteur neuf (5×N tentatives supplémentaires) ; `Admin@x` ne matche jamais `admin@x` (échec silencieux si casse divergente à la création). *Détaillé P1 sur la jumelle `communaute/auth` par `l79q` P1-2, jamais énoncé sur `auth/login`.* | `email = email.toLowerCase()` avant clé ET lookup (une fois dans `identifiantsSchema`, profit à la jumelle aussi). |
| **F4** | **P2** | **A+B** (`NB3`+`T5`) | `login/route.ts:34` (`await request.json()` sans borne) **avant** `:47` (`estLimite`) ; `validation.ts:253-256` (`email`/`motDePasse` **sans `max`**) | **Corps entier bufferisé avant tout contrôle de débit, sans borne** : `request.json()` parse l'intégralité du corps avant toute borne (pas de limite native des route handlers App Router) et `identifiantsSchema` n'impose aucun `max` → un POST **non authentifié** (même déjà 429) fait payer parse + `safeParse` sur un corps aussi volumineux que la socket le permet (mesure A : zod 4.6.7 accepte un email de 50 kcar, un mdp de 5 Mo → **1 buffer par requête = risque mémoire** ; mesure de charge : `scryptSync` 32 car → 35 ms vs 5 M car → 43 ms → **« DoS CPU » de h5v2 P1 réfuté**). Constat **systémique** (~60 routes), ici le point d'entrée d'auth le plus exposé. *(A = P2, B = P3 → retenu **P2**.)* | Rejeter `content-length > 16 Ko` → 413 **avant** `request.json()` ; `.max(320)` sur `email`, `.max(200)` sur `motDePasse` (chantier transverse sous GO). |
| **F5** | **P2** | **A+B** (`NB4`+`T1`) | `login/route.ts:45-52` (clé `` `${ipCliente}:${email}` ``) vs `limiteur.ts:6-7` (`TENTATIVES_MAX=5`, `FENETRE_MS=15 min`) ; compteur déclenché uniquement sur échec (`enregistrerEchec` L66) | **Aucun plafond isolé par IP ni par compte** : la clé composite ne limite que les couples → (a) **credential stuffing multi-comptes depuis une IP unique** non plafonné : 5 essais × N comptes / 15 min (spray illimité sur une base d'e-mails) ; (b) brute-force distribué sur **un même compte** illimité (0 plafond « email seul »). Le limiteur ne limite que la force brute ciblée d'**un** couple. | Compteur secondaire **par IP** (ex. 30/15 min/IP → 429) + plafond par compte indépendant de l'IP — **reco F6/F7 déjà portée par T-024** : ⚠ `src/lib/limiteur.ts` est **locké (t024)** → implémenter dans le cadre t024 ou compteur local en attendant. |
| **F6** | **P2** | **A+B** (`NB5`+`T3`) | `limiteur.ts:11` (`const compteurs = new Map`), `:28-35` (entrée créée par clé inconnue), `:13-21`/`:16-18` (purge **uniquement** si la même clé est reconsultée après fenêtre) | **Map à croissance non bornée + purge lazy + reset au redémarrage** : chaque échec avec une clé unique (IP×e-mail aléatoires) ajoute une entrée **jamais balayée** (aucun sweep global) → un flux non authentifié de POST `login` à e-mails invalides fait croître la mémoire du process standalone indéfiniment (fuite + DoS mémoire) ; compteur perdu à chaque restart, incohérent multi-workers. | Balayage périodique (`setInterval` / nettoyage à l'insertion) ou Map à taille max + eviction LRU. ⚠ **Fichier locké t024** (remplacement Postgres prévu) : ne pas modifier ici, intégrer à t024. |
| **F7** | **P2** | **A** (`NB6`) | `auth.ts:35-44` (payload : `userId`/`role`/`expiresAt` seulement) + `proxy.ts:81-91` | **Rôle et `actif` jamais revalidés pendant 12 h** : un utilisateur désactivé ou rétrogradé garde ses droits jusqu'à expiration du jeton ; aucun lien entre logout et le jeton (couple avec F1). *`lcln` A1, `3ouu` P2-1, T-007 (audit fait, GO requis).* | Révocation serveur (même mécanique que F1) et/ou durée raccourcie + re-vérification `actif`/role sur les routes sensibles. |
| **F8** | **P2** | **A** (`NB7`) | `logout/route.ts:5` — `response.cookies.delete("session")` sans options vs `login/route.ts:78-84` (`path:"/"`) | **Suppression du cookie sans options explicites** (`path`/`sameSite`/`secure`) : le matching repose entièrement sur le comportement par défaut du helper Next (B a vérifié que le helper edge force `path: "/"` → apparié aujourd'hui, **mais par dépendance implicite** : toute évolution de Next ou cookie posé avec autre `path` casse silencieusement la déconnexion). *`r9en` P1-06(1).* | Passer les mêmes options qu'à la création (`path: "/"`, `sameSite`, `secure`) pour garantir le matching de façon explicite. |
| **F9** | **P2** | **B** (`T2`) | `login/route.ts:23-26` (`x-forwarded-for.split(",")[0]`) ; atténuations : `infra/docker-compose.yml:17-39` (Traefik **sans** `forwardedHeaders.trustedIPs`), `docker-compose.prod.yml:14` (`ports: !reset []`) ; exposition : `docker-compose.yml:65-66` (`ports: "3000:3000"`) | **Clé du limiteur fondée sur la 1ʳᵉ valeur de `X-Forwarded-For`, contrôlable par le client** dès que l'app est joignable sans Traefik : `X-Forwarded-For: <aléatoire>` par requête → clé unique par requête → **bypass total du rate-limit** (5 échecs puis 429 → 5 échecs ∞). **Prod atténuée par l'infra** (Traefik supprime les `X-Forwarded-*` des sources non fiables puis réécrit XFF avec le RemoteAddr réel ; port 3000 retiré) ; restent exposés le dev/compose dev (port 3000 publié) et tout déploiement sans reverse-proxy. **Dégradation silencieuse si la topologie change.** Même motif `src/lib/audit.ts:11-13` (colonne `adresseIp` falsifiable). *(Réserve sur le « fix IP fiable » T-009 : partiellement effectif.)* | (1) IP fournie **uniquement** par un proxy de confiance (ignorer XFF si `TRUST_PROXY` non défini, ou comparer la dernière valeur = saut direct) ; (2) documenter `TRUST_PROXY` dans `.env.example` ; (3) corriger `audit.ts:11-13` en même temps (⚠ lib `audit.ts` lockée r3x9 → remonter). |

## Constats — P3 (5)

| # | Sév. | Origine | Fichier:ligne | Constat + preuve | Recommandation |
|---|------|---------|---------------|------------------|----------------|
| **F10** | **P3** | **A+B** (`NA2`+`T4`) | `login/route.ts` (0 `consignerAudit`/logger sur 86 l., `:66` `enregistrerEchec`, `:73` `reinitialiser`) vs `audit.ts:17,24-48` ; `limiteur.ts:1-5` (mémoire, réinit au redémarrage) | **Aucune trace persistante des tentatives de connexion** (ni succès, ni échec, ni 429) : `consignerAudit` n'est pas appelé ici, aucun log structuré ; la seule mémoire est la Map du limiteur — **effacée au succès** (`reinitialiser`) et **perdue au redémarrage** → une campagne de brute-force/spray laisse **zéro indice** après coup (SOC, alerte, corrélation IP impossibles). Seule trace = événement client OpenReplay `connexion_echouee` (`login/page.tsx:32`), non exploitable côté serveur. *Jugé P2 sur la famille communaute par `l79q` P2-4 ; P3 ici (barème observabilité).* | Journaliser les 429 et N échecs consécutifs (IP, e-mail hashé, horodatage — jamais le mdp ni le hash) ; conserver le compteur d'échecs même après succès ; idéalement dans la foulée de t024. |
| **F11** | **P3** | **A** (`NA3`) | `login/route.ts:77` (`{ ok: true, role }`) vs `src/app/login/page.tsx:24-37` (unique consommateur), `:30-34` | **Réponse de login mal consommée** : (a) le champ `role` n'est **jamais lu** (la page pousse `/` sans lire le body) — projection inutile ; (b) la page traite tout `!response.ok` comme « Identifiants invalides. » → le message honnête du **429** (`route.ts:49`) n'est jamais affiché et l'événement `connexion_echouee` est émis sur 429/erreur réseau, faussant la télémétrie. UX : un utilisateur légitime bloqué 15 min croit son mot de passe faux. | Lire `response.status` (afficher le 429 tel quel) ; retirer `role` du body si aucun consommateur futur. |
| **F12** | **P3** | **A** (`NB8`) | `login/route.ts:54-63` (select + `verifierMotDePasse` sans `try`) ; `auth.ts:19-21` | **Exceptions non capturées → 500 digest non-JSON** au lieu du contrat `{ error }` : panne DB, hash stocké sans `:` (déstructure `undefined` → throw). *Motif systémique (lieux M4/A4) ; hash sans `:` déjà noté `lcln` P3.* | `try/catch` → 500 `{ error: "Erreur serveur" }` (helper partagé) ; défensif `if (!sel \|\| !hash) return false`. |
| **F13** | **P3** | **B** (`L1`) | `route.ts:39-42` (validation) **avant** `:47` (`estLimite`) | **La validation zod s'exécute avant le limiteur** : un corps au format invalide (mauvais e-mail, mdp vide) retourne 400 **sans jamais consommer de quota** → déni de service par flood de 400 sur l'entrée d'auth, hors de toute comptabilité du limiteur (le 429 ne vise que les mots de passe ratés). | Déplacer `estLimite(cle)` avant `validerCorps` (clé sur l'e-mail brut si valide, sinon IP seule), ou plafond par IP indépendant (F5). |
| **F14** | **P3** | **B** (`L2`) | `route.ts:28` (`return "inconnue"`), `:45` (clé `` `inconnue:${email}` ``) | **Clé de repli partagée** : toute requête sans `X-Forwarded-For` ni `X-Real-IP` converge sur l'IP factice `"inconnue"` → **tous les clients sans IP partagent la même clé** `inconnue:<email>` : un tiers peut faire monter le compteur d'un compte légitime et le mettre en 429 (déni de connexion ciblé), ou fusionner son propre quota. | Clé de repli incluant un identifiant de requête non réutilisable, ou refuser proprement (503) si l'IP est introuvable en production. |

## Constats — INFO (8)

| # | Origine | Fichier:ligne | Constat |
|---|---------|---------------|---------|
| **F15** | **A** (`NI1`) | `login/route.ts:32-37, 22-29, 39-42` ; commit `a987d38` | **Fix T-009 3/3 confirmés** (try/catch → 400, `ipCliente()`, `validerCorps`) — cf. tableau de non-régression. |
| **F16** | **A** (`NI2`) | `login/route.ts:16, 60-71, 73, 47 vs 54` | **Anti-oracle complet** : `HASH_FACTICE` calculé au chargement (coût scrypt égal, exécuté **toujours**, pas de raccourci `actif` qui court-circuite le scrypt) ; **401 unique** « Identifiants invalides » pour inexistant/inactif/mdp faux (`actif` bien vérifié `:65`) ; `enregistrerEchec` sur **toutes** les branches d'échec ; `reinitialiser` au succès ; `estLimite` **avant** la requête DB ; vérification mdp en constant-time (`auth.ts:19-27`) ; `SESSION_SECRET` absent → throw fail-closed (`auth.ts:5-11`). |
| **F17** | **A** (`NI3`) | `login/route.ts:78-84` ; `auth.ts:3, 46-68` | Cookie `httpOnly` + `secure` (prod) + `sameSite:"lax"` + `path:"/"` + `maxAge` 12 h **cohérent** avec `SESSION_DUREE_MS` ; jeton HMAC-SHA256, `timingSafeEqual` avec garde de longueur, expiration vérifiée **après** signature. |
| **F18** | **A** (`NI4`) | `logout/route.ts:3-6` ; `proxy.ts:5-11, 73-75` | Logout sur chemin public **voulu** (déconnexion même jeton périmé) ; réponse **idempotente** `{ ok: true }` même sans cookie, aucun oracle d'existence ; **POST seul exporté** → 405 framework sur GET/PUT/DELETE ; aucun corps lu → pas de risque JSON côté logout. |
| **F19** | **A** (`NI5`) | `login/route.ts` (0 `console.log`), Drizzle 100 % paramétré | **Aucune fuite** : pas de stack/secret/détail d'existence dans les réponses, messages en français, requêtes préparées uniquement. |
| **F20** | **A** (`NI6`) | `validation.ts:253-256` (importé par `login/route.ts:11` **et** `communaute/auth/connexion/route.ts:10`) | Schéma **partagé** : les correctifs F3/F4 posés ici profiteront automatiquement à la route communauté — un seul point de fix. |
| **F21** | **B** (`T6`) | `rbac-middleware.ts:17-46` (`PREFIXES_RBAC` sans `/api/auth`) + commentaire `:12-16` ; `proxy.ts:10-11, 73` (`CHEMINS_PUBLICS`, `startsWith`) ; `audit-synthese-2026-12-28.md:15` | **Absence volontaire de `verifierDroit`** : la session n'existe pas encore avant login, `/api/auth/*` sort du proxy avant session et n'est pas adossé à une table de la matrice → motif spécial documenté (comportement correct). Réserve : `startsWith("/api/auth/login")` rendrait aussi public tout chemin futur `/api/auth/loginX` (aucun aujourd'hui). |
| **F22** | **B** (`T8`) | `coord-20261229-060500-a1b2-report.md:28-33` (T-008) vs code actuel | **Rapport T-008 désynchronisé** : (a) `try/catch` absent sur `request.json()` → **présent** (`login/route.ts:32-37`) ; (b) `verifierDroit(request, "utilisateurs", "lecture")` en tête du login → **aucun** `verifierDroit` dans la route. Les conclusions « points d'attention P2 » de T-008 sont **périmées** → ne pas s'y appuyer, ce rapport fait foi. |

---

## Bilan chiffré (fusionné)

| Sév. | Origine A | Origine B | Ajustement des doublons | **Total fusionné** |
|------|-----------|-----------|-------------------------|--------------------|
| **P1** | 1 (NB1) | 0 (`O1` = doublon de NB1) | `O1`+`NB1` fusionnés → **1** | **1** |
| **P2** | 7 (NA1, NB2-NB7) | 4 (T1, T2, T3, O1) | 11 bruts − 3 : `O1`→P1, `T1`=NB4, `T3`=NB5 (`T7`=NA1 et `T5`=NB3 étaient INFO/P3) | **8** |
| **P3** | 3 (NA2, NA3, NB8) | 4 (T4, T5, L1, L2) | 7 bruts − 2 : `T5`→P2 (avec NB3), `T4`=NA2 | **5** |
| **INFO** | 6 (NI1-NI6) | 3 (T6, T7, T8) | 9 bruts − 1 : `T7`→P2 (avec NA1) | **8** |
| **Total** | **17** | **11** | −6 doublons | **22** |

**Chiffres exacts : 1 P1 / 8 P2 / 5 P3 / 8 INFO = 22 constats** (28 bruts − 6 doublons). Origine par constat : **A seul = 11** (F3, F7, F8, F11, F12, F15, F16, F17, F18, F19, F20) · **B seul = 5** (F9, F13, F14, F21, F22) · **A+B fusionnés = 6** (F1, F2, F4, F5, F6, F10) → 11 + 5 + 6 = 22.

### Les 8 P2 à traiter en priorité (aucun GO demandé, audit lecture seule)

1. **F1 (P1) d'abord** — déconnexion sans révocation serveur (`logout:4-5`) : jeton copié valide 12 h ; T-001/T-007 ouverts, répliqué côté communauté. Fix : révocation type T-023.
2. **F5 — spray/stuffing non plafonné** (`login:45-52`) : 5 essais × N comptes/IP/15 min + 0 plafond « email seul ». Fix : compteur par IP + par compte, **dans le cadre t024** (limiteur locké).
3. **F9 — clé de limiteur fondée sur un XFF client-spoofable** (`login:23-26`, `audit.ts:11-13`) : bypass total hors reverse-proxy. Fix : flag `TRUST_PROXY` + doc `.env.example`.
4. **F6 — Map du limiteur non balayée** (`limiteur.ts:11, 28-35`) : croissance mémoire non bornée → DoS. Fix : balayage/LRU **à intégrer à t024**.
5. **F3 — email non normalisé en casse** (`validation.ts:254`, `login:45,57`) : compteurs × N + échec silencieux. Fix : `toLowerCase()` (profit à la jumelle communauté, F20).
6. **F4 — corps non borné avant le limiteur** (`login:34`, zod sans `max`) : risque mémoire, chemin anonyme. Fix : `content-length` 16 Ko → 413 + `.max()` zod.
7. **F7 — rôle/actif figés 12 h** (`auth.ts:35-44`) : couple avec F1 (même mécanique de révocation).
8. **F2 — 0 test de route** : fixes T-009/T-001 non régressés en CI. Fix : `route.test.ts` stubs.
9. **F8 — cookie delete sans options** (`logout:5`) + **F9** en appui : expliciter `path:"/"` (et options) à la suppression.

---

## Points solides (non retenus comme constat — A + B fusionnés)

- `request.json()` **canné** → 400 `{ error: "Corps JSON invalide" }` (`login:32-37`, fix T-009, motif absent de ~60 routes ailleurs) ; `validerCorps` → 400 `{ error }` sur 1/1 POST.
- **Timing uniforme anti-énumération** : `HASH_FACTICE` au chargement (`login:16`) + `verifierMotDePasse` **toujours** exécuté sur le hash réel ou le factice (`:60-63`) → pas de raccourci `actif` court-circuitant le scrypt.
- Refus **401 unique** « Identifiants invalides » pour les 3 motifs d'échec (pas d'énumération par le code HTTP ni par le message) ; `enregistrerEchec` sur **toutes** les branches d'échec (`:66`) ; `estLimite` **avant** DB (`:47` vs `:54`) ; reset du compteur au succès (`:73`).
- Cookie login complet : `httpOnly` + `secure` prod + `sameSite: lax` + `path: "/"` + `maxAge` 12 h cohérent avec `SESSION_DUREE_MS` ; jeton HMAC + `timingSafeEqual` (garde de longueur) + expiration après signature ; `SESSION_SECRET` absent → fail-closed.
- Logout **idempotent** (200 `{ ok: true }` même sans cookie), joignable sans session (délibéré documenté `proxy:5-11`), 405 natif sur GET, aucun corps lu ; suppression du cookie **appariée** aujourd'hui (helper Next force `path: "/"` — dépendance implicite, cf. F8).
- Aucune écriture DB sur les 2 routes → axes idempotence/édition (comptage lignes → 404, verrou `version`) **non applicables**.
- Aucune fuite d'info : messages FR, Drizzle 100 % paramétré, pas de stack dans les réponses (F19).
- Absence de `verifierDroit` **délibérée et documentée** (F21) — pas un trou de RBAC.

---

## Divergences de sévérité (arbitrage : plus haute retenue)

| Constat fusionné | Version A | Version B | **Retenu** | Justification / note |
|---|---|---|---|---|
| **F1** logout sans révocation (`NB1`/`O1`) | **P1** (constat d'origine T-001) | **P2** | **P1** | Invariant « déconnexion = fin de session » non tenu, aucune mécanique de révocation existante ; `lcln` A1 = P2 signalé, `jRke`/`coord--` = P1. |
| **F2** 0 test de route (`NA1`/`T7`) | **P2** | **INFO** | **P2** | Modèle lieux T2 = P2 ; fixes T-009/T-001 non régressés en CI. |
| **F4** corps non borné (`NB3`/`T5`) | **P2** | **P3** | **P2** | Volet mémoire réel (parse **avant** `estLimite`, chemin anonyme) ; gré CPU **réfuté par mesure** (h5v2 V1 = P1 surestimé, ff3b P3-3 = P3 → P2 conservé). |
| **F8** cookie delete sans options (`NB7`) | **P2** | **non-constaté** : B vérifie que le helper Next force `path: "/"` → apparié, listé en « points solides » | **P2** (avec réserve) | Bug de matching **absent aujourd'hui**, mais reposant sur une dépendance implicite au comportement par défaut de Next ; A maintient P2 (défense explicite), B note l'atténuation. Conserver en P2, reco inchangée (options explicites). |
| **F10** journal absent (`NA2`/`T4`) | **P3** | **P3** | **P3** | Pas de divergence A/B ; `l79q` P2-4 (famille communaute) = P2 noté, barème « observabilité = P3 » appliqué ici. |
| **F5** plafond IP/compte (`NB4`/`T1`) | **P2** | **P2** | **P2** | Convergents (formulations « stuffing multi-comptes » vs « spray » : même constat). |
| **F6** Map limiteur (`NB5`/`T3`) | **P2** | **P2** | **P2** | Convergents. |
| **F7** rôle/actif 12 h (`NB6`) | **P2** | non couvert par B | **P2** | — |
| **F9** XFF spoofable (`T2`) | non dédié (évoqué en antériorité via m7q/9swh) | **P2** | **P2** | B apporte l'analyse infra (Traefik, ports) ; réserve sur le « fix IP fiable » T-009 (F15). |

---

## Méthode (fichiers lus — commune aux deux versions)

- **Intégralité des 2 routes** ; en contexte : `src/lib/auth.ts` (69 l., audit T-007), `src/lib/limiteur.ts` (39 l.), `src/lib/validation.ts` (`identifiantsSchema` L253-256, `validerCorps` L739-751), `src/proxy.ts` (CHEMINS_PUBLICS L8-63, `startsWith` L73), `src/lib/rbac-middleware.ts` (`PREFIXES_RBAC` L17-46), `src/lib/audit.ts` (49 l.), `src/app/login/page.tsx`, `docs/coord-tasks.md` (T-001/T-007/T-008/T-009), `docker-compose.yml` (L65-66), `docker-compose.prod.yml` (L14), `infra/docker-compose.yml` (Traefik L17-39).
- **Grille** : 1) auth/RBAC (`verifierDroit` + `PREFIXES_RBAC`) · 2) validation zod `validerCorps` + `request.json()` protégé · 3) idempotence/édition · 4) exposition (fuite d'info, méthodes, tests, non-régression T-009/T-001).
- **Sources d'antériorité croisées (A)** : ~10 (T-001/T-008/T-009/T-007, `lcln` #6, `r9en`, `m7q`, `9swh`, `l79q`, `ff3b`, `h5v2`, constats lots 7/16/17, `w4n7`).

---

## Interdictions respectées (réconciliation)

- **Seul fichier édité : `docs/coord-audit-auth-20261230.md`** ; aucun fichier `src/` modifié ; **aucun lock posé ni libéré** (tous les `docs/lock-*.md` n'ont été que lus) ; **aucun commit** ; aucune commande npm ; **aucune question posée à l'utilisateur**.
- Recherche de la version A : `git log --all` (0 commit pour ce chemin), `git status` (`??` untracked), `git stash` (2 stashes, ni l'un ni l'autre ne contient ce fichier), `git fsck --dangling` (blobs inspectés, aucun match `NB1|NI6`), grep repo (0 occurrence) → **A retrouvée dans `.next/standalone/docs/coord-audit-auth-20261230.md`** (copie du build). **Aucun constat perdu, rien à reconstruire.**
