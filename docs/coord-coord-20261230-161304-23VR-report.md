# Rapport — coord-20261230-161304-23VR

## ACK

- ID : coord-20261230-161304-23VR
- Heure : 2026-12-30T15:13:04Z (connexion) / clôture 2026-12-30T15:16:00Z
- Statut : actif
- Mission : T-037 close — audit P1 livre
- Interdictions confirmees : aucune question posee a l'utilisateur ;outil `question` jamais utilise ; interlocuteur unique COORD1 ; aucun code metier modifie ; jamais `main`, jamais force push, jamais commit sans QA ; zones interdites (contacts, documents, prospection, support, webhooks, vitrine, lot25 finance, T-007 auth.ts, T-010 panier) NON touchees.
- Controle memoire avant vague : `wmic OS get FreePhysicalMemory /Value` → 4776740 kB (> 2500000) → vague parallele autorisee (2 threads, fichiers distincts).
- ACK COORD1 : ABSENT dans docs/coord-log.md et docs/phase1-coord-log.md pour cet ID (dernier bloc ACK COORD1 reeel = 2026-12-30T15:00:00Z, 7 destinataires, je n'en suis pas). Conformement au bootstrap : poursuite de la tache sure effectuee, pas de blocage.

## Tache / perimetre

- T-037 (P1) — `src/lib/erreurs.ts` (+ `src/lib/erreurs.test.ts`) : « Masquer error.stack si NODE_ENV=production ».
- Prise en A_FAIRE non lockee (T-036 etait deja lockee par coord-20261230-160429-4b17 via docs/lock-t036-brevo-quota.md ; T-025/026/027 lockees ou reservees COORD1).
- Lock pose : `docs/lock-t037-erreurs.md`, libere en fin de tour.
- Audit P1 LECTURE SEULE uniquement : aucun fichier source modifie, aucun commit code.

## Constats

### P1

- Aucun. Le mecanisme de masquage de la pile est deja en place et teste :
  - `serialiserErreur` = point unique de decision : en `NODE_ENV=production` retourne `{ error }` SANS `pile` (ligne ~61).
  - `enregistrerErreur` force `pile: null` en production meme si la pile est fournie par un client (defense en profondeur), test explicite dans `erreurs.test.ts`.
  - `masquerSecrets` applique au message dans tous les environnements.
  - Aucune route HTTP n'appelle `serialiserErreur` (grep `src/` : uniquement `erreurs.ts` et son test) → aucune reponse HTTP ne contient `error.stack`.
  - `GET /api/erreurs` est protege par `verifierDroit(..., "lecture")` (MATRICE deny-by-default).
- Verification : `git status --short -- src/lib/erreurs.ts src/lib/erreurs.test.ts` → propre (aucun diff).

### P2

- P2-1 (l.130) : `enregistrerErreurServeur` n'a pas de try/catch alors que `extraireJetonSession` peut lever `URIError` via `decodeURIComponent` sur un cookie malforme (`session=%ZZ`) → la ligne d'erreur serveur n'est jamais enregistree (perte d'observabilite), appelee dans un `Promise.allSettled` d'instrumentation.ts.
- P2-2 (l.61 / l.96) : test `NODE_ENV` fail-open (`=== "production"` / `!== "production"`) → si la variable est absente ou mal orthographiee, la pile est exposee/persistee. Defaut « sur » recommande (masquer sauf development/test explicites).
- P2-3 (l.62-64) : `masquerSecrets` est heuristique — jetons nus sans cle=valeur (ex. `sk-…`), cles PEM `-----BEGIN PRIVATE KEY-----`, en-tete `cookie:` non couverts.
- P2-4 (l.63) : `instanceof Error` non robuste cross-realm (VM/worker/DOMException) → `String(erreur)` = `"[object Object]"`, perte du message.

### P3

- P3-1 (l.57-58) : `String(erreur ?? "Erreur")` sur un objet type-Error sans classe → `"[object Object]"`.
- P3-2 (l.137-144) : aucun plafond de debit sur l'insertion `erreursApplication` → gonflement de table possible (DoS lent).
- P3-3 (l.111-114) : `console.error(erreurInsertion)` sans `masquerSecrets` (incoherence avec la regle « tout message est masque »).
- P3-4 (l.76) : cookie `session=` vide retourne `""` plutot que `null`.
- P3-5 (l.26) : masquage Bearer limite aux jetons >= 16 caracteres (choix anti faux positifs, a documenter).
- P3-6 (l.61 vs l.104) : pile non tronquee en dev/test dans `serialiserErreur` (troncature 10000 uniquement a l'insertion).

### Info

- Aucun ReDoS : les 4 motifs regex sont lineaires (pas d'alternance emboitee).
- Ordre des motifs (Bearer avant cle=valeur) correct et teste.
- `verifierJetonSession` fait `JSON.parse as Session` sans validation zod (hors fichier) → cascade possible P2-1, probabilite tres faible (signature HMAC).
- Deux commits historiques sur le fichier : `5c5e90d`, `52e9745`.

## QA

- Code : AUCUN changement → QA code non requis (aucune modification de `src/`).
- Verification lecture seule : `git status --short -- src/lib/erreurs.ts src/lib/erreurs.test.ts` → propre.
- QA docs avant commit : lint → test → tsc → build executes, resultats consignes ci-dessous.

## Commit

- Aucun commit code (aucune modification de `src/`).
- Commit docs atomique sur `phase-2-conception-design` : (a completer apres execution).

## Questions pour COORD1

1. GO pour corriger P2-1 (try/catch dans `enregistrerErreurServeur` + garde `decodeURIComponent`) et P2-2 (defaut fail-closed sur `NODE_ENV`) ? Comportement de T-037 deja conforme : je n'ai rien modifie sans ce GO.
2. ACK COORD1 absent pour cet ID : mission a valider ?
3. Anomalie git a nettoyer : entree parasite `D 0` dans `git status --short` (fichier nomme `0` supprime).
4. Doublon de locks signale : `docs/lock-t033-erreurs.md` (libere) et `docs/lock-t037-erreurs.md` coexistent pour la meme cible apres renumérotation T-033 → T-037.
5. Registre eclate : `docs/coord-registry.md` (courant) et `docs/phase1-coord-registry.md` (historique, 58 lignes) coexistent — fusion souhaitee ?

---

# Tour 2 — audit P1 de repli (aucune tâche A_FAIRE non lockée au moment du tour)

## Tâche / périmètre

- Repli lecture seule : `src/db/creer-administrateur.ts` (62 lignes, script bootstrap `npm run db:creer-admin`).
- Éligibilité prouvée : aucun lock actif ne couvre `src/db/*` ; hors zones interdites (contacts, documents, prospection, support, webhooks, vitrine, lot25 finance, T-007 auth.ts, T-010 panier) ; aucune mention dans les 245 rapports/docs → jamais audité.
- Lock d'audit : `docs/lock-audit-23vr-creer-admin.md`, libéré en fin de tour.
- Contrôle mémoire avant vague : `wmic` → 4097824 kB (> 2500000) → vague parallèle autorisée.
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- P1-1 (l.39-46) — Promotion de privilèges non contrôlée et non journalisée : si `ADMIN_EMAIL` correspond à un compte existant (n'importe quel rôle, y compris compte désactivé), le script écrase le mot de passe, force `role: "administrateur"` et `actif: true`, remplace le `nom`, sans confirmation, sans contrôle du rôle actuel, sans trace en base (seul un `console.log`). Impact : faute de frappe sur l'email = prise de contrôle d'un compte tiers + promotion admin, non auditable et non réversible (l'ancien hash est perdu). Nuance : comportement documenté (AGENTS.md, runbook) et nécessite déjà shell + `DATABASE_URL` (pouvoir équivalent SQL direct) → défaillance humaine sur un outil à fort pouvoir. Recommandation : journaliser l'opération avec l'ancien rôle/statut avant écrasement, avertissement console explicite, et confirmation (`--confirmer`) si le compte existe avec un rôle ≠ `administrateur`.

### P2

- P2-1 (l.13-15, 48) — Aucune validation ni normalisation de `ADMIN_EMAIL` (pas de `emailSchema`, pas de lowercase) alors que le login compare par égalité stricte → compte fantôme/inutilisable (401 silencieux).
- P2-2 (l.44, 54) — Aucune trace d'audit en base pour création/promotion d'un administrateur (uniquement `console.log`, perdu à la rotation/conteneur éphémère). Recommandation : entrée via `src/lib/audit.ts` (action `creation_admin`/`promotion_admin`, jamais le mot de passe ni son hash).
- P2-3 (l.33-53) — SELECT puis UPDATE/INSERT hors transaction, sans verrou : exécution concurrente → échec sur contrainte `unique` (fail-closed, message technique peu parlant).

### P3

- P3-1 (l.24) — Longueur ≥ 12 seule, aucune contrôle de complexité/entropie.
- P3-2 (l.15) — `ADMIN_NOM` non validé (longueur, caractères de contrôle).
- P3-3 (l.21, 28, 58, 61) — `process.exit()` immédiat : risque de troncature stdout/stderr non flushées ; préférer `process.exitCode`.
- P3-4 — Aucun test unitaire ; logique inline non extraite en fonction pure testable (non conforme au pattern AGENTS.md).

### Info

- Fail-closed confirmé : env manquant ou mot de passe < 12 → `exit(1)`, aucun repli silencieux.
- Hash : `hasherMotDePasse` = scrypt (sel 16 octets, 64 octets, format `sel:hash`), vérification `timingSafeEqual` — KDF solide.
- Aucune fuite de secret : le mot de passe en clair n'apparaît dans aucun log.
- Aucune injection SQL : 100 % paramétré via Drizzle (`eq`, `.values`).
- Écritures atomiques (instruction unique), codes de sortie cohérents (0/1).
- Jumeau structurel : `src/db/creer-editeur.ts` — même P1-1 applicable, hors périmètre (signalé, non audité).
- Git : 1 seul commit sur le fichier (`036a326`), arbre `src/db/` propre, aucun test dédié.

## QA

- Aucun fichier `src/` modifié → QA code non requis.
- QA docs avant commit : lint → test → tsc → build, résultats consignés dans le rapport du tour 1 (4/4 OK : ESLint propre, 428/428 tests, tsc 0 erreur, build Next 16.5.3 OK — 2 warnings préexistants : `crypto` Edge Runtime dans `src/lib/auth.ts:1`, accès disque dynamique dans `src/app/api/chatter/[id]/pieces-jointes/route.ts:67`).

## Commit

- Commit 1 : `8679baf` — `docs(coord): T-037 audit P1 erreurs.ts + enregistrement coord-20261230-161304-23VR` (5 fichiers, +82/−3), branche `phase-2-conception-design`.
- Commit 2 (tour 2) : à renseigner après exécution.

## Questions pour COORD1 (suite)

6. GO pour corriger P1-1 (journal d'audit + avertissement + confirmation avant promotion silencieuse) sur `src/db/creer-administrateur.ts` ET `src/db/creer-editeur.ts` (même défaut) ?
7. Souhaitez-vous que j'étende l'audit à `src/db/creer-editeur.ts` ou à `src/sentry.server.config.ts` / `src/scripts/initialiser-plateformes-diffusion.ts` (candidats suivants déjà vérifiés éligibles) ?

---

# Tour 3 — audit P1 de repli : `src/sentry.server.config.ts`

## Tâche / périmètre

- Repli lecture seule : `src/sentry.server.config.ts` (18 lignes, `Sentry.init` GlitchTip auto-hébergé).
- Éligibilité prouvée : 0 lock actif ne couvre ce fichier (seuls locks actifs au lancement : `lock-t035-modules-client.md`, `lock-t024-limiteur-multi-instance.md`) ; hors zones interdites ; jamais audité (1 seul commit `0256f3a`).
- Lock d'audit : `docs/lock-audit-23vr-sentry-config.md`, libéré en fin de tour.
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- P1-1 (L10-18) — Aucun `beforeSend` / `beforeSendTransaction` : Sentry est « une nouvelle exposition d'erreur » qui ne passe ni par `masquerSecrets()` ni par la règle T-033 de `src/lib/erreurs.ts` (« toute nouvelle exposition d'erreur doit passer par cette fonction », et pas de pile en production). Impact : secrets (URL Postgres `user:pass@`, `Authorization`, jetons Stripe/Brevo/WhatsApp, JWT), PII (emails, query string) et piles d'appel partent vers GlitchTip ; destination = instance centrale UNIQUE partagée par tous les clients MIDAS (README), hors rétention de `erreursApplication`. Atténuant : GlitchTip auto-hébergé, pas un tiers commercial. Recommandation : `beforeSend` réutilisant `masquerSecrets` (déjà exporté/testé), suppression de `request.headers`/`cookies`, troncature des messages/breadcrumbs, + `beforeSendTransaction` filtrant `/_next/*`, `/api/health`, `/api/public/*`.
- P1-2 (L15-17) — La garantie RGPD affirmée en commentaire (« ni IP, ni en-têtes, ni cookies », reprise dans README) n'est portée par aucun code : `sendDefaultPii` jamais positionné explicitement (défaut SDK non verrouillé) et aucune neutralisation des métadonnées de requête jointes par défaut. Recommandation : `sendDefaultPii: false` explicite, intégration `requestData` sans headers/cookies, et/ou filtre `beforeSend` ; aligner README.

### P2

- P2-3 (L14) — `Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "1.0")` : `""` → `Number("") === 0` → 0 % de traces silencieusement ; `"abc"` → `NaN` → 0 trace. En décalage avec `src/lib/env.ts` qui traite `""` comme absent. Recommandation : normalisation + `console.warn` + fonction pure testée.
- P2-4 (L11-13) — Lecture brute de `process.env` hors `schemaEnv` : `SENTRY_DSN` typé `texte` et jamais validé URL ; `SENTRY_ENVIRONMENT=""` / `SENTRY_RELEASE=""` écrasent silencieusement `NODE_ENV` respectivement `undefined`.
- P2-5 (L10 + `src/instrumentation.ts:26`) — `Sentry.init()` sans `try/catch` et import sans `.catch()` → une exception d'init fait échouer `register()` = démarrage Next compromis, contraire à la règle « dégradation silencieuse » (contrairement à `openreplay.ts`, best-effort partout). Recommandation : `try/catch` sur l'init + `.catch(() => {})` sur l'import.
- P2-6 (L14) — Sampling 100 % par défaut sans exemption de routes à haut débit, et `SENTRY_TRACES_SAMPLE_RATE` / `SENTRY_ENVIRONMENT` / `SENTRY_RELEASE` ne sont injectés dans AUCUN compose → le levier documenté pour réduire la charge est mort en déploiement conteneurisé.

### P3

- P3-7 (L13) — `SENTRY_RELEASE` jamais injecté → `release: undefined` en prod, grouping inter-déploiements impossible alors que `.env.example` le promet.
- P3-8 — Pas de `withSentryConfig` dans `next.config.ts` (0 occurrence) : piles client minifiées — mais assumé au README (plan documenté) → P3.
- P3-9 (L14) — Pas de `tracesSampler`, `ignoreErrors`, `denyUrls` : healthcheck sondé en continu, routes `/api/public/*` au même taux.
- P3-10 — Aucune logique extraite ni testée (inline dans `Sentry.init`), non conforme au pattern « fonctions pures de `src/lib/` + `vi.stubEnv` ».

### Info

- Info-11 : fail-open sur `SENTRY_DSN` absent = **conforme** (no-op documenté, dégradation silencieuse exigée) ; réserve : aucun log « Sentry inactif » → impossible de distinguer désactivé volontairement de DSN oublié.
- Info-12 : isolation correcte — `Promise.allSettled` entre suivi maison et `captureRequestError` ; mais `await import("@sentry/nextjs")` est hors `allSettled`.
- Info-13 : asymétrie avec `src/lib/openreplay.ts` — OpenReplay exige un consentement et filtre la PII à la source ; Sentry (côté serveur ET client `instrumentation-client.ts`) non, sans filtre. Différence de principe à trancher/documenter.
- Info-14 : pas de `sentry.edge.config.ts`, aucune route Edge → pas d'init Edge aujourd'hui ; les erreurs du proxy Edge (`src/proxy.ts`) ne sont capturées nulle part (dégradation silencieuse, non documentée). Le warning connu « crypto in Edge Runtime » vient de `proxy.ts` → `src/lib/auth.ts:1`, **sans rapport avec Sentry**.
- Info-15 : l'IP utilisateur reste visible au transport même avec `sendDefaultPii: false`.
- Info-16 : destination = silo auto-hébergé multi-clients (un projet par client) — pas de transfert hors UE, mais cohabitation sur un même socle.
- Fichiers satellites (hors cible, non audités) : `src/instrumentation-client.ts` (init symétrique avec les mêmes P1/P2), `src/app/global-error.tsx:19` (`captureException` sans filtre).

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree avant commit 3 : tests OK (446/446), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages) ; `npm.cmd run lint` ÉCHEC sur `scripts/coord-io.ts:15` (`dirname` importé et inutilisé) — fichier UNTRACKED d'un autre agent, hors périmètre 23VR, signalé à COORD1 ; mémoire 4446832 kB. Aucune régression imputable à ce coordinateur.

## Commit

- Commit 1 : `8679baf` (tour 1, T-037).
- Commit 2 : `1b7a0fb` (tour 2, creer-administrateur).
- Commit 3 (tour 3) : à renseigner après exécution.
- Commit 3 : `979fd32` — `docs(coord): audit P1 src/sentry.server.config.ts + clôture tour 3 (23VR)`.

## Questions pour COORD1 (suite)

8. GO pour ajouter `beforeSend`/`beforeSendTransaction` (réutilisant `masquerSecrets`) + `sendDefaultPii: false` explicite sur `src/sentry.server.config.ts` ? Même correctif à porter sur `src/instrumentation-client.ts` et `src/app/global-error.tsx` (hors périmètre de ce tour).
9. GO pour protéger l'init (`try/catch`) et l'import (`instrumentation.ts:26`, `.catch()`) afin de garantir la dégradation silencieuse ?
10. Faut-il injecter `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` dans `docker-compose.prod.yml` + `scripts/provisionner-client.sh` (règle « variables optionnelles » d'AGENTS.md) ?

---

# Tour 4 — audit P1 de repli : `src/instrumentation-client.ts`

## Tâche / périmètre

- Repli lecture seule : `src/instrumentation-client.ts` (48 lignes, `Sentry.init` côté navigateur, corrélation OpenReplay).
- Éligibilité prouvée : 0 lock ne mentionne le fichier ; locks actifs au contrôle (`lock-audit-r3x9-communaute-auth`, `lock-audit-r3x9-audit-lib`, `lock-t035`, `lock-t024`) ne le couvrent pas ; hors zones interdites ; jamais audité (1 seul commit `0256f3a` ; seules mentions = contexte dans mon propre rapport).
- Lock d'audit : `docs/lock-audit-23vr-instrumentation-client.md`, libéré en fin de tour.
- SDK réellement vérifié dans `node_modules` : `@sentry/nextjs` 11.29.0 (constats fondés sur le code installé, pas sur une doc générique).
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- P1-1 (L13-20, L41-45 + `src/app/global-error.tsx:19`) — Aucun `beforeSend` / `beforeSendTransaction` : contournement de T-033 et de `masquerSecrets` (`src/lib/erreurs.ts` : « toute nouvelle exposition d'erreur doit passer par cette fonction », pas de pile en production). Vérifié dans le SDK : `httpContextIntegration` ajoute `request.url` avec query string (denylist générique : `clientId`, `email`, `q`, `id`, `code`, `montant` passent) + en-têtes `Referer`/`User-Agent` ; `consoleIntegration`/`breadcrumbsIntegration` journalisent les arguments complets des `console.*` et les URLs fetch/xhr ; `globalHandlersIntegration` capture `onerror`/`unhandledrejection` sans filtre (doublon avec `suivi-erreurs-client.tsx` qui, lui, passe par `masquerSecrets`) ; `global-error.tsx:19` envoie message + pile bruts. Destination : instance GlitchTip unique partagée par tous les clients (README), hors rétention `erreursApplication`, non conforme D12. Recommandation : `beforeSend` réutilisant `masquerSecrets` + nettoyage de `request`/`breadcrumbs`/`tags` + `beforeSendTransaction` filtrant `/_next/*`, `/api/health`, `/api/public/*`.
- P1-2 (L13-20, L35-47) — Démarrage SANS consentement, en asymétrie avec `src/lib/openreplay.ts` qui pose « Aucune initialisation sans consentement » (`assurerTracker()` refuse sans `consentementSuiviAccorde()`, plus `respectDoNotTrack: true`). Ici Sentry démarre pour tout visiteur dès que le DSN est figé au build, DNT/GPC compris, et continue d'envoyer erreurs + traces. Risque : deux trackers du même produit sous deux régimes RGPD. Atténuants : GlitchTip auto-hébergé, DSN absent = no-op. Recommandation : gate sur `consentementSuiviAccorde()` + écoute d'événement d'accord, OU délibération formelle « supervision d'erreurs = strictement nécessaire » archivée (D12) + respect DNT/GPC.
- P1-3 (L18-19, écho `sentry.server.config.ts:15-17`, `README.md:565-568`) — La garantie RGPD annoncée n'est pas portée par le code : l'option citée `sendDefaultPii` **n'existe plus** dans la version installée (grep `node_modules/@sentry` : jamais dans `core`/`browser`/`nextjs`), remplacée par `dataCollection` dont les défauts sont `userInfo/cookies/httpHeaders/urlQueryParams: true`. Constats : pas d'IP en navigateur (vrai), pas de cookie (vrai), mais **`Referer` et `User-Agent` joints à chaque événement** (faux) et query string jointe. Recommandation : `dataCollection: { userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false }` + corriger le commentaire, `README.md:565-568` et `sentry.server.config.ts:15-17` + test du helper.

### P2

- P2-1 (L17) — `tracesSampleRate: Number(... ?? "1.0")` : `Dockerfile:22-25` déclare `ARG` sans défaut puis `ENV` → un build sans argument injecte `""` → `Number("") === 0` = 0 % de traces silencieusement ; `"abc"` → `NaN` → 0 dans les faits ; la garde `env.ts:118` valide la valeur RUNTIME alors que le fichier lit une valeur FIGÉE AU BUILD (environnements distincts en Docker) ; `env.ts` traite `""` comme absent → le cas `""` passe la validation. Défaut 1.0 = 100 % vers l'instance mutualisée. Recommandation : helper pur borné + repli explicite + `console.warn`, défaut 0.1-0.2 en prod, validation aussi au build.
- P2-2 (L35-47) — Corrélation `openReplaySession.id` / `openReplaySessionURL` : réintroduit le lien de réidentification que `openreplay.ts` pseudonymise volontairement ; AUCUNE purge (`removeTag` absent) → le retrait de consentement (`retirerConsentementSuivi`) n'est pas effectif sur l'identifiant dans Sentry ; les tags posés sur le scope global survivent au changement d'utilisateur dans le même onglet → erreurs de l'utilisateur 2 étiquetées session replay de l'utilisateur 1.
- P2-3 — Divergence de traitement : la voie maison applique T-033 (`masquerSecrets`, pile supprimée en prod, `pathname` seul) alors que la voie Sentry reçoit le même message + la même pile sans filtre → deux vérités pour une même erreur ; un contrôle sur `erreurs.ts` conclut à tort que tout est masqué.

### P3

- P3-1 — Pas de `try/catch` autour de `Sentry.init` ni dans le handler (contraire à la « dégradation silencieuse » d'AGENTS.md ; `openreplay.ts` enveloppe tout) ; `onRouterTransitionStart` référencé sans test d'existence. Probabilité basse, sévérité haute (page blanche client).
- P3-2 (L35-47) — `(evenement as CustomEvent).detail` = cast TS sans validation runtime : un dispatch tiers peut poser un tag corrompu ; pas de contrôle `typeof detail?.sessionId === "string"`.
- P3-3 — `docker-compose.prod.yml:49` déclare `NEXT_PUBLIC_SENTRY_DSN` en `environment:` alors qu'elle est figée au build (`Dockerfile:17-21`) : ça ne marche « que par accident de la composition » ; changer le DSN sans `--build` ne change rien.
- P3-4 — Pas d'`ignoreErrors`/`denyUrls` ni filtrage de transaction, avec `tracesSampleRate` à 1.0 → bruit (extensions tiers, `/api/health` sondé en continu).
- P3-5 — Aucun test unitaire, logique inline non extraite (non conforme au pattern « fonctions pures de `src/lib/` + `vi.stubEnv` »).

### Info

- I-1 : DSN absent = no-op documenté (conforme) ; `Dockerfile:26` force `""` → message « Invalid DSN » possible en console.
- I-2 : pas d'IP ni de cookie en navigateur confirmé dans le SDK installé (la moitié « innocente » du commentaire est exacte).
- I-3 : pas de Session Replay (`replaysSessionSampleRate`/`replaysOnErrorSampleRate` non renseignés → 0) : bonne décision, évite le double enregistrement.
- I-4 : couplage lâche par `CustomEvent` = bon pattern (pas d'import direct du tracker).
- I-5 : `onRouterTransitionStart` bien exporté au format attendu par Next.
- I-6 : `environment: … ?? NODE_ENV` → en bundle client `NODE_ENV` inliné en `production` : repli sûr.
- I-7 : double signalement maison + Sentry intentionnel et documenté.
- I-8 : voie maison conforme (pathname seul, masquage, pile supprimée en prod, `/api/erreurs` sous RBAC).
- I-9 : les 4 variables `NEXT_PUBLIC_SENTRY_*` sont dans `.env.example` et `env.ts` ; `docker-compose.prod.yml` n'expose que le DSN (cf. P3-3).
- I-10 : pas de `withSentryConfig` → pas d'upload de source maps (limite connue README, à réévaluer).
- I-11 : `browserTracingIntegration` actif par défaut → la promesse « traces de performance » n'est tenue que si `tracesSampleRate > 0` (cf. P2-1).
- Git : arbre propre sur la cible, 1 seul commit `0256f3a`, aucune route n'importe ce fichier (chargement auto Next), seul point d'appel client = `src/app/global-error.tsx:19`.

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree avant commit 4 : tests OK (446/446), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages) ; `npm.cmd run lint` ÉCHEC sur `scripts/coord-io.ts:15` (import `dirname` inutilisé) — fichier UNTRACKED d'un autre agent, hors périmètre 23VR, signalé à COORD1 (bloquant CI tant que non corrigé) ; mémoire 4881064 kB.

## Commit

- Commit 1 : `8679baf` (tour 1, T-037).
- Commit 2 : `1b7a0fb` (tour 2, creer-administrateur).
- Commit 3 : `979fd32` + `6ebddb1` (tour 3, sentry.server.config.ts).
- Commit 4 : 2dcef7d — `docs(coord): audit P1 src/instrumentation-client.ts + clôture tour 4 (23VR)` (renseigné après exécution, cf. commit final du rapport).

## Questions pour COORD1 (suite)

11. GO pour appliquer T-033 côté client : `beforeSend`/`beforeSendTransaction` réutilisant `masquerSecrets` sur `src/instrumentation-client.ts` + `src/sentry.server.config.ts` + `src/app/global-error.tsx` ?
12. Arbitrage RGPD : gate de consentement sur Sentry (cohérent avec OpenReplay) OU délibération « supervision d'erreurs strictement nécessaire » archivée dans D12/README ? À trancher avant tout code.
13. GO pour `dataCollection: { userInfo/cookies/httpHeaders/urlQueryParams: false }` + correction du commentaire faux, de `README.md:565-568` et de `sentry.server.config.ts:15-17` ?
14. Faut-il corriger le `ARG NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` sans défaut du `Dockerfile` (repli 0.1 en prod) et retirer `NEXT_PUBLIC_SENTRY_DSN` de `environment:` dans `docker-compose.prod.yml` ?

---

# Tour 5 — audit P1 de repli : `src/db/creer-editeur.ts`

## Tâche / périmètre

- Repli lecture seule : `src/db/creer-editeur.ts` (64 lignes, script `npm run db:creer-editeur` / `tsx`).
- Éligibilité prouvée : `grep -il "creer-editeur" docs/lock-*.md` vide ; aucun lock actif ne couvre `src/db/*` (lock `23vr-creer-admin` cible un fichier différent) ; hors zones interdites ; jamais audité (1 seul commit `52e9745`, seules mentions = contexte dans mon rapport).
- Lock d'audit : `docs/lock-audit-23vr-creer-editeur.md`, libéré en fin de tour.
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- P1-1 (L41-48) — Promotion/écrasement silencieux d'un compte existant, non journalisé (IDENTIQUE au P1-1 du tour 2 sur `creer-administrateur.ts`, quasi copie conforme) : si `EDITEUR_EMAIL` correspond à un compte existant (quel que soit son rôle, y compris compte désactivé), le script force `role: "editeur"`, `actif: true`, écrase `nom` et `motDePasseHash`, avec pour seul feedback `console.log("Mot de passe mis à jour…")`. Aucune écriture dans `audit_log` alors que `consignerAudit` existe « pour toute écriture critique ». L'ancien hash est définitivement perdu. Impact : `EDITEUR_EMAIL=<adresse d'un client>` promeut silencieusement un compte client en rôle MIDAS (lecture/écriture/suppression sur `erreursApplication` + `demandesAmelioration`, MATRICE `autorisation.ts`), sans trace. Recommandation : insert direct `db.insert(auditLog)` (utilisateurId null, chemin `script:db:creer-editeur`), confirmation explicite si rôle ≠ `editeur` (ex. `EDITEUR_CONFIRMER_PROMOTION=OUI`) ou refus code 1 avec ancien rôle affiché, message console rôle avant/après, `nom`/`actif` modifiés uniquement à la création.

### P2

- P2-2 (L15, 38, 52) — Email non validé ni normalisé : ni `.trim()`, ni `.toLowerCase()`, ni validation de format (le projet n'exporte pas `emailSchema` ; motif maison `z.string().trim().email()` de `utilisateurSchema`). `utilisateurs.email` est `unique` et la contrainte est sensible à la casse → `Admin@X.fr` vs `admin@x.fr` = compte fantôme inatteignable au login, ou échec unique non tracé. Recommandation : normaliser + valider avant `select`/`insert`, `exit(1)` sur échec ; idéalement extraire un `emailSchema` partagé (utilisable aussi par `creer-administrateur.ts` et le login).
- P2-3 (L33 vs 44) — Aucun contrôle ni trace sur la cible : ce script est le SEUL chemin d'attribution du rôle `editeur` (exclu de l'UI : `utilisateurSchema.role` enum sans `editeur` ; MATRICE `utilisateurs` : écriture réservée à `administrateur`), donc toute personne avec shell + `DATABASE_URL` peut promouvoir n'importe qui sans barrière ni trace. Couplé à P1-1 : exiger domaine d'email explicite ou compte déjà `editeur` avant mise à jour.

### P3

- P3-4 (L35-55) — SELECT puis UPDATE/INSERT sans transaction ni verrou (TOCTOU ; échec propre sur contrainte `unique` en cas de concurrence ; probabilité faible pour un script one-shot).
- P3-5 (L26-31) — Longueur ≥ 12 OK mais aucune complexité/entropie ; mot de passe transmis par variable d'env (visible dans `/proc`, `docker inspect`, historique shell).
- P3-6 (L59-64) — `process.exit()` immédiat après opérations async : `exit(0)` peut tronquer le `console.log` en pipe/CI (opérateur ne voit pas « compte créé ») et coupe postgres.js sans fermeture gracieuse. Recommandation : `process.exitCode`.

### Info

- Info-7 : SQL 100 % paramétré (Drizzle `eq`/`.values`), aucun `sql` brut — conforme.
- Info-8 : comparaison avec `creer-administrateur.ts` (tour 2) = structure identique ; le P1 s'applique tel quel aux DEUX scripts ; corrections à faire dans les deux, idéalement en extrayant une fonction partagée (`src/lib/comptes-bootstrap.ts`).
- Info-9 : rôle `editeur` exclu de l'UI et de la MATRICE (design voulu) ; seul garde-fou réel = discrétion de l'opérateur → d'où l'importance de P1-1. Blast radius : `erreursApplication` + `demandesAmelioration` (lecture/écriture/suppression).
- Info-10 : `src/lib/audit.ts` (`consignerAudit`) exige un `NextRequest` donc inutilisable tel quel depuis un script ; la table `audit_log` est insérable directement — infrastructure disponible mais inutilisée.
- Info-11 : `EDITEUR_EMAIL`/`EDITEUR_MOT_DE_PASSE`/`EDITEUR_NOM` absents de `.env.example` (règle AGENTS.md) ; homonymes trompeurs `EDITEUR_RAISON_SOCIALE`/`ADRESSE`/`RCS`/`CONTACT` déjà présents et sans rapport → documenter les 3 variables commentées.
- Info-12 : hash `scryptSync` + sel 16 octets + `timingSafeEqual` — robuste (calculé avant le `select`, inoffensif).
- Info-13 : `EDITEUR_NOM ?? "Éditeur MIDAS"` écrase le nom réel d'un compte existant (inclus dans P1-1) → n'appliquer `nom` qu'à la création.
- Git : arbre propre sur la cible, 1 seul commit `52e9745`, exécution via `tsx` (`package.json:22`).

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree avant commit 5 : tests OK (446/446), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages) ; `npm.cmd run lint` ÉCHEC sur `scripts/coord-io.ts:15` (import `dirname` inutilisé) — fichier UNTRACKED d'un autre agent, hors périmètre 23VR, toujours en défaut, signalé à COORD1 (bloquant CI) ; mémoire 5238236 kB.

## Commit

- Commit 1 : `8679baf` (tour 1, T-037).
- Commit 2 : `1b7a0fb` (tour 2, creer-administrateur).
- Commit 3 : `979fd32` + `6ebddb1` (tour 3, sentry.server.config.ts).
- Commit 4 : `2dcef7d` + `cd514bd` (tour 4, instrumentation-client.ts).
- Commit 5 : 1afd709 — `docs(coord): audit P1 src/db/creer-editeur.ts + clôture tour 5 (23VR)`.

## Questions pour COORD1 (suite)

15. GO pour corriger P1-1 des DEUX scripts de bootstrap (`creer-administrateur.ts` + `creer-editeur.ts`) : journal `audit_log` + confirmation avant promotion silencieuse + message rôle avant/après ? Extraction d'une fonction partagée `src/lib/comptes-bootstrap.ts` avec tests `vi.stubEnv` ?
16. Faut-il documenter `ADMIN_*` et `EDITEUR_*` dans `.env.example` (règle « toute nouvelle variable ») en distinguant bien les homonymes `EDITEUR_RAISON_SOCIALE` etc. ?
17. Reste-t-il une tâche A_FAIRE attribuable ou un STOP attendu ? Ma file ne propose plus que des tâches lockées/réservées COORD1 ; je continue les audits sûrs en attendant.

---

# Tour 6 — audit P1 de repli : `src/db/promouvoir-moderateur-communaute.ts`

## Tâche / périmètre

- Repli lecture seule : `src/db/promouvoir-moderateur-communaute.ts` (45 lignes, script `npm run db:promouvoir-moderateur-communaute`).
- Éligibilité prouvée : aucun lock ne mentionne le fichier ; locks actifs au contrôle (3ouu-billets-route, c411-materiel-route, t024, t035) ne le couvrent pas ; hors zones interdites ; jamais audité (1 seul commit `ad0a048`, seule autre mention = inventaire de scripts dans un rapport tiers).
- Lock d'audit : `docs/lock-audit-23vr-promouvoir-moderateur.md`, libéré en fin de tour.
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- P1-1 (L33-37) — Promotion de rôle non journalisée dans `audit_log` : `UPDATE contributeurs_communaute SET role = 'moderateur'` sans aucune trace (alors que `consignerAudit` est la convention « toute écriture critique »). 3e occurrence du même défaut que les tours 2 (`creer-administrateur.ts`) et 5 (`creer-editeur.ts`). Impact : élévation de privilège sur le registre central sans trace (qui/quand/avant-après) ; le journal append-only ne retracera jamais ces promotions. Recommandation : insert `audit_log` dans la MÊME transaction que l'UPDATE (`action: modification`, `table: contributeurs_communaute`, `entiteId`, `avant {role: contributeur}`, `apres {role: moderateur}`, `utilisateurRole: "script_bootstrap"`) ; `consignerAudit` exige un `NextRequest` → helper dédié `consignerAuditScript(tx, …)` ou insert direct.

### P2

- P2-2 (L33-37) — UPDATE sans `.returning()` ni lecture du rôle initial, et `console.log` annonce le succès inconditionnellement : 0 ligne affectée = message mensonger ; impossible de distinguer « déjà modérateur » (rejeu anodin) d'une promotion réelle ; aucun retour sur l'ancien rôle. Recommandation : `.returning()` + SELECT du rôle, branches explicites, `exit(1)` si 0 ligne.

### P3

- P3-3 (L13-18, `env.ts:150`) — `MODERATEUR_EMAIL` non validée (présence seule) : `eq()` sensible à la casse, inscription qui ne normalise pas → « aucun compte » trompeur ; recommandation `z.string().trim().email()` + minuscules avant SELECT.
- P3-4 (L26-31) — Champ `actif` de la cible jamais contrôlé (aujourd'hui inerte : 0 écriture de `contributeurs_communaute.actif` dans le code, contrôle mort signalé T14) ; si l'activation est implémentée un jour, la promotion contournerait la désactivation.
- P3-5 (L20-36) — SELECT puis UPDATE non atomiques, sans transaction ni verrou (TOCTOU négligeable en mono-opérateur).
- P3-6 — Aucun test, logique monolithique non extraite (non conforme au pattern « fonctions pures + `vi.stubEnv` »).
- P3-7 (L5-10) — Procédure de révocation absente de l'en-tête : aucun UI ni script inverse → rétrogradation par SQL brut seulement, et le rôle embarqué dans le JWT 12 h fait perdurer les droits jusqu'à expiration du jeton.

### Info

- Info-8 : `role: "moderateur"` est EN DUR — aucune promotion arbitraire possible (enum `role_communaute` = contributeur/moderateur uniquement, table hors `utilisateurs`) → réponse explicite : pas de risque de promotion vers un rôle ERP/admin.
- Info-9 : SQL 100 % paramétré (Drizzle `eq`) — pas d'injection via l'email.
- Info-10 : codes de sortie cohérents (`exit(1)` env absente / compte introuvable / exception) ; réserve `fermerDb()` non appelé.
- Info-11 : aucun écrasement de données (seul `role` est écrit — contrairement aux tours 2/5 qui écrasaient mot de passe/nom/`actif`) ; l'ancien rôle n'est pas perdu (le modérateur reste auteur).
- Info-12 : `contributeurs_communaute` est hors MATRICE ERP volontairement — autorisation binaire dédiée `verifierModerateur` (`src/lib/communaute-auth.ts:53`) + JWT dédié. Pouvoirs acquis : modération communauté (publier/rejeter/suspendre, SUPPRIMER n'importe quelle contribution, lecture des soumissions non publiées) — aucun droit sur les tables métier ERP.
- Info-13 : effet différé — rôle dans le JWT 12 h → prise d'effet au prochain login ; une révocation SQL resterait ineffective jusqu'à expiration du jeton.
- Info-14 : idempotence — rejeu sûr mais sans distinction visible (cf. P2-2).
- Info-15 : `.env.example:219-221` + `env.ts:150` + `package.json:20` corrects ; README et AGENTS.md ne documentent pas ce script (seul `db:creer-admin` l'est).
- Info-16 : lock `23vr-promouvoir-moderateur` présent pendant l'audit (posé par moi) — aucun conflit.
- Git : arbre propre, 1 seul commit `ad0a048`, aucun test dédié.

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree avant commit 6 : lint OK, tests OK (446/446), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages) — chaîne CI entièrement verte (l'erreur lint sur `scripts/coord-io.ts` a été corrigée par son propriétaire entre-temps) ; mémoire 5022984 kB.

## Commit

- Commit 1 : `8679baf` (tour 1, T-037).
- Commit 2 : `1b7a0fb` (tour 2, creer-administrateur).
- Commit 3 : `979fd32` + `6ebddb1` (tour 3, sentry.server.config.ts).
- Commit 4 : `2dcef7d` + `cd514bd` (tour 4, instrumentation-client.ts).
- Commit 5 : `1afd709` + `ee17886` (tour 5, creer-editeur.ts).
- Commit 6 : 7829643 — `docs(coord): audit P1 src/db/promouvoir-moderateur-communaute.ts + cloture tour 6 (23VR).`

## Questions pour COORD1 (suite)

18. Le défaut « promotion non journalisée dans `audit_log » apparaît sur 3 scripts (`creer-administrateur`, `creer-editeur`, `promouvoir-moderateur-communaute`). GO pour un chantier transverse unique : helper `consignerAuditScript`+ journalisation + confirmation avant promotion, avec tests`vi.stubEnv` ?
19. Faut-il documenter `db:promouvoir-moderateur-communaute` (et `db:creer-editeur`) dans README/AGENTS.md, et prévoir une procédure de révocation du rôle modérateur (SQL documenté ou script miroir) ?
20. STOP attendu ? La file ne propose toujours que des tâches lockées/réservées COORD1 ; je continue les audits sûrs en l'absence d'arbitrage.
21. Résultat de la vérification d'ACK en fin de tour 6 : ACK ABSENT — aucune ligne `ACK COORD1` ciblant `coord-20261230-161304-23VR` dans `docs/coord-log.md` ni `docs/phase1-coord-log.md` (vérifié à l'étape 0 du présent tour).

---

# Tour 7 — prise de tâche T-048b (config) + analyse préalable → BLOQUÉ

## Tâche / périmètre

- Tâche prise : **T-048b** (P1) — « injection du secret `BREVO_QUOTA_CLE_INTERNE` (absent des compose/provisioning → 500 ou silence en déploiement réel) ; revérification du commit `6cba7bb` ».
- Justification du choix : 11 des 12 tâches `A_FAIRE` exigent une modification de code → GO COORD1 requis (et ACK toujours absent) ; T-048b est la SEULE tâche 100 % config, non lockée, hors zones interdites.
- Lock : `docs/lock-t048b-brevo-quota-cle-interne.md` (posé 16:20:00Z, maintenu — statut « locké, BLOQUÉ en attente arbitrage »).
- Contrôle mémoire avant vague : `wmic` → 4703648 kB (> 2500000).
- **Aucun fichier de déploiement modifié, aucun commit.**

## Analyse préalable (lecture seule) — faits et preuves

1. **Lecture de la variable** : uniquement `src/app/api/brevo/reserver-envoi/route.ts:88` (`process.env.BREVO_QUOTA_CLE_INTERNE` via `cleInterneUtilisable()` : refuse vide, < 32 caractères, placeholders) + déclaration `src/lib/env.ts:94` (type `secret`, optionnel → jamais fatal). **Fail-closed** : 500 `{ error: "Configuration serveur incomplète" }` (`route.ts:89-97`), aucun fallback.
2. **La route tourne sur le REGISTRE CENTRAL** : en-tête `route.ts:8-12` (« appelé par chaque conteneur client », arbitre un quota commun), `README.md:86-92`, `src/proxy.ts:55-57`, `docs/lacunes-secrets.md:15`, `docs/runbook-deploiement-prod.md:73` (« registre uniquement »). Aucun relais client (grep `reserver-envoi` → 0 `fetch`).
3. **État des manifestes** : grep `BREVO` sur tous les `*.yml` → **0 correspondance**. `docker-compose.yml` (dev) : bloc `environment:` l.67-84, aucun `env_file` → le `.env` n'est pas injecté. `docker-compose.prod.yml` : l.15-49, `BREVO_*` absent. `scripts/provisionner-client.sh` : `BREVO_*` absent (conforme). `infra/docker-compose.registre.yml` : pas de `BREVO_*` en `environment:` MAIS `env_file: .env.registre` (l.128-129) → le secret y arrive si le runbook §2.2 est suivi (`runbook:132,163` écrit `BREVO_QUOTA_CLE_INTERNE` dans `infra/.env.registre`). `.env.example:7-10,23-24` : déclaré avec la mention « uniquement sur le registre central ».
4. **Autres secrets central-only** : `API_PUBLIQUE_CLE_PRIVEE` absent de tous les compose (conforme, `lacunes-secrets:49-53` dit explicitement « ne pas ajouter ») ; `STRIPE_WEBHOOK_SECRET` PRÉSENT dans `docker-compose.prod.yml:28` + `provisionner-client.sh:32,69` → **`README.md:498-503` est faux** (« aucun docker-compose »).
5. **Revérification `6cba7bb`** : HMAC-SHA256 + `timingSafeEqual` présents (`route.ts:53-72,137-141`) et rate-limit présent (`route.ts:76-86`) — MAIS **fail-open** : `BREVO_QUOTA_SECRET_CLIENT` absente de `env.ts`, `.env.example`, tous compose et provisioning → `return true` permanent (`route.ts:57-62`), et **0 émetteur** de `x-signature-client` dans `src/` → la liaison identité↔clientId est **opérationnellement neutre**.
6. **Tests** : aucun test de route pour `src/app/api/brevo/` (patron disponible : `src/app/api/cles-api/route.test.ts`).
7. **Docs obsolètes détectées** : `docs/lacunes-secrets.md:18` (« aucun manifeste registre n'existe ») désuet depuis `8876379` (ajout de `infra/docker-compose.registre.yml`) ; `README.md:498-503` faux sur `STRIPE_WEBHOOK_SECRET`.

## Constats

### P1

- Aucun nouveau P1 côté code. **P1 de coordination** : le critère de preuve de T-048b (« variable présente dans `.env.example` + compose + provisioning ») est **inexécutable sans faute d'étanchéité** : injecter `BREVO_QUOTA_CLE_INTERNE` dans `docker-compose.yml` / `docker-compose.prod.yml` / `provisionner-client.sh` propagerait un secret central-only vers les conteneurs clients, en violation de `AGENTS.md:24`, `docs/lacunes-secrets.md:23-24,73-76`, `docs/env-matrix.md:6`, `docs/runbook-deploiement-prod.md:73`.

### P2

- P2-A : la « 500 en déploiement réel » annoncée par la tâche **n'existe pas** sur le chemin registre prod conforme au runbook (`env_file` l.128-129) ; elle subsiste en dev (`docker-compose.yml` sans `env_file`) et pour tout déploiement hors runbook. La tâche est peut-être à requalifier en « contrôle explicite + documentation ».
- P2-B : ajout de `${BREVO_QUOTA_CLE_INTERNE:-}` dans `docker-compose.yml` (dev) ne résoudrait rien (le placeholder `changez-moi…` est refusé par `cleInterneUtilisable` → 500 identique) ET serait propagé aux clients via `provisionner-client.sh:87-88`.

### P3

- P3-C : 0 émetteur de `x-signature-client` dans `src/` → même avec le secret, la liaison HMAC reste muet (hors périmètre T-048b mais bloque l'objectif).
- P3-D : 500 vs 503 (`route.ts:95` vs patron `src/lib/cle-interne.ts`) ; comparaison timing-safe dupliquée à factoriser.
- P3-E : aucun test de route brevo (à écrire sur le patron `cles-api/route.test.ts`).

### Info

- La cible d'insertion techniquement cohérente serait `infra/docker-compose.registre.yml` (ligne `BREVO_QUOTA_CLE_INTERNE: ${BREVO_QUOTA_CLE_INTERNE:-}` dans `environment:`, l.130-131) + mise à jour de `README.md:498-506` et `docs/lacunes-secrets.md:18` — **non effectuée, en attente d'arbitrage**.
- Séquence déjà recommandée ailleurs (`docs/coord-audit-brevo-20261230.md:72`) : déclarer `BREVO_QUOTA_SECRET_CLIENT` (env.ts + .env.example + injection registre) → passage en fail-closed → émetteur `x-signature-client`.

## QA

- Aucun fichier modifié → QA code non requis. Re-QA du tree avant commit 7 : lint OK, tests OK (502/502), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages) ; échecs transitoires observés pendant la passe appartenaient à d'autres agents (universign-webhook.test, licence/verifier/route.test, previsionnel-tresorerie) et ont été corrigés par leurs propriétaires ; mémoire 4603676 kB.

## Commit

- Commits 1 à 6 : `8679baf`, `1b7a0fb`, `979fd32`+`6ebddb1`, `2dcef7d`+`cd514bd`, `1afd709`+`ee17886`, `7829643`+`173042d`.
- Commit 7 : 5ee87e6 — `docs(coord): T-048b analyse + cloture tour 7 (23VR).`

## Questions pour COORD1 (suite)

22. **Arbitrage T-048b** : le critère « variable dans compose + `provisionner-client.sh` » contredit la règle central-only. Options : (a) restreindre l'injection à `infra/docker-compose.registre.yml` + `.env.example` et corriger le critère de preuve de la tâche ; (b) maintenir le critère tel quel (ce qui impose une faute d'étanchéité — déconseillé) ; (c) requalifier T-048b en « contrôle explicite + mise à jour README/lacunes-secrets ». Laquelle ?
23. Faut-il corriger au passage `README.md:498-503` (faux sur `STRIPE_WEBHOOK_SECRET`) et `docs/lacunes-secrets.md:18` (désuet depuis `8876379`) ?
24. Faut-il activer la liaison HMAC en déclarant `BREVO_QUOTA_SECRET_CLIENT` (env.ts + .env.example + injection registre), puis passer le contrôle en **fail-closed** et ajouter l'émetteur `x-signature-client` côté conteneur client ? (séquence : `docs/coord-audit-brevo-20261230.md:72`)
25. Le lock T-048b reste-t-il le mien en attendant, ou le rétrogradez-vous / le transférez-vous ?
26. Les 11 autres tâches `A_FAIRE` (T-042, T-045, T-046a/b, T-047, T-048a/d/e/g/h) exigent toutes du code → GO COORD1 attendu ; sans GO je reste en audits lecture seule. Un STOP est-il attendu ?

---

# Tour 8 — audit P1 de repli : `src/scripts/initialiser-plateformes-diffusion.ts`

## Tâche / périmètre

- Repli lecture seule : `src/scripts/initialiser-plateformes-diffusion.ts` (68 lignes, script `npm run db:init-diffusion`).
- Éligibilité prouvée : aucun lock ne mentionne le fichier (`src/scripts/*` non couvert, seul `lock-audit-c411-scripts-coord` libéré porte sur `scripts/coord-*`) ; hors zones interdites ; jamais audité (0 section « Audit P1 » dans `docs/`, seules mentions = mon rapport + une question ouverte de `conflits.md:18`).
- Lock d'audit : `docs/lock-audit-23vr-init-diffusion.md`, libéré en fin de tour.
- Candidats écartés avec preuve : `src/db/seed.ts` (déjà audité : « seed non idempotent » P2-6), `src/db/seed-demo.ts` (lock actif `lock-audit-c411-seed-demo`), `src/scripts/traduire-interface.ts` (partiellement couvert par l'audit i18n), `src/scripts/ack-monitor.ts` (dette CI connue).
- Contrôle mémoire : 4035448 kB (> 2500000).
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- Aucun. Script strictement additif (INSERT uniquement, `onConflictDoNothing` côté lignes), SQL 100 % paramétré, aucun secret ni valeur codée dangereuse, aucune écriture destructive.

### P2

- P2-1 (L43-59) — Backfill incomplet : le test `limit(1)` n'appelle `creerLignesDiffusionPourEvenement` que si l'événement a ZÉRO ligne → un événement partiellement couvert (plateforme ajoutée ensuite via l'UI) reste avec un dénominateur d'avancement faux, alors que l'en-tête et `README.md:41-43` promettent « crée les lignes manquantes ». Recommandation : appel inconditionnel (la fonction est déjà idempotente, `diffusion.ts:63-76`, `onConflictDoNothing` sur l'unique `(evenementId, plateformeId)`), ce qui supprime aussi le SELECT préalable.
- P2-2 (L29-40) — Résurrection de plateformes supprimées par un client (multi-tenant) : l'idempotence repose sur l'égalité EXACTE du nom ; un administrateur client peut retirer/renommer une plateforme (D1, `schema-metier.ts:150-155`, `DELETE`/`PATCH /api/diffusion-plateformes/[id]`) → tout re-lancement réinsère la ligne par défaut avec `obligatoire: true, ordre: 4, actif: true`, contredisant la config volontaire du client et modifiant le dénominateur d'avancement + `doitMarquerCommunicationLancee` (`diffusion.ts:99-114`) des futurs événements. Recommandation : documenter « ne pas relancer après customisation », ou drapeau `--forcer-defauts` désactivé par défaut, ou ne réinsérer que si la table est vide. (Unicité préservée : `actif=false` est correctement ignoré, seule la suppression pose problème.)

### P3

- P3-3 (L29-40) — select-then-insert hors transaction (TOCTOU) : deux exécutions simultanées → violation 23505 → `exit(1)` en milieu de parcours (état partiel). Recommandation : `db.transaction()` ou `.onConflictDoNothing()` sur l'insert plateformes.
- P3-4 (L29-59) — Motif N+1 (~2N requêtes) : 1 SELECT par plateforme + 1 SELECT par événement ; une seule requête `where nom in (...)` + diff en mémoire suffirait après correction de P2-1.
- P3-5 (L63-68) — `process.exit()` sans `fermerDb()` alors que le helper existe (`src/db/index.ts:27-33`) : coupure nette du pool postgres.js.
- P3-6 — Non-conformité au pattern « fonctions pures + tests » : `initialiser()` non exportée, aucun `src/scripts/*.test.ts`, logique et jeu de plateformes non vérifiés par CI.
- (comptabilisé avec P3-3) Aucun filtre `archive` (Info-10) et catch global sans étape en cours (Info-12) sont notés en Info ci-dessous.

### Info

- Info-7 : SQL 100 % paramétré (Drizzle `eq`/`.values`), aucun `sql.raw`.
- Info-8 : les 9 valeurs par défaut sont des libellés métier (fiche technique 27/12/2026), pas de tokens/identifiants/URL ; nuance : la donnée métier vit dans un script plutôt que dans `db:seed`/migration.
- Info-9 : aucune variable d'env lue directement ; `DATABASE_URL` lue paresseusement par `src/db/index.ts:15` (erreur claire → `exit(1)`), documentée `.env.example:4`.
- Info-10 : aucun filtre `archive` — tous les événements balayés (cohérent avec un backfill additif, à noter si le volume grandit).
- Info-11 : **pas de `client_id`, conforme** (isolation par base dédiée) ; la cible est définie par `DATABASE_URL`. Aucune écriture possible sur le registre central (tables `schema-metier` absentes → erreur → `exit(1)`).
- Info-12 : codes de sortie `0`/`1` corrects, catch global présent, log en français ; le catch affiche l'erreur brute sans l'étape en cours (plateformes vs lignes).
- Info-13 : idempotence globale largement respectée (sous réserve P2-1/P3-3) ; `db:init-diffusion` déjà déclaré « réexécutable sans effet de bord » dans l'UAT (`docs/coord-coord-20261230-013937-LxHq-t018-uat.md:77`).
- Git : arbre propre, 1 seul commit `9868eb6`, script déclaré `package.json:23`, aucun test dédié.

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree (2 passes, dont une après attente 90 s) : lint OK, `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3) ; `npm.cmd test` = 24 échecs sur 571 — TOUS sur 3 fichiers de test NON TRACKÉS d'autres agents (`store/commandes/[id]/rembourser/route.test.ts`, `store/commandes/[id]/paiement/route.test.ts`, `brevo/reserver-envoi/route.test.ts` : les routes renvoient 403 vs statuts attendus, tests et code bougent en parallèle) ; AUCUNE imputable à 23VR (aucun fichier hors `docs/` modifié par ce coordinateur) ; mémoire 4006508 kB.

## Commit

- Commits 1 à 7 : `8679baf`, `1b7a0fb`, `979fd32`+`6ebddb1`, `2dcef7d`+`cd514bd`, `1afd709`+`ee17886`, `7829643`+`173042d`, `5ee87e6`+`7c3015a`.
- Commit 8 : 23f7a53 — `docs(coord): audit P1 initialiser-plateformes-diffusion + cloture tour 8 (23VR).`

## Questions pour COORD1 (suite)

27. GO pour corriger P2-1 (appel inconditionnel de `creerLignesDiffusionPourEvenement`, idempotence déjà prouvée) et P2-2 (documenter l'interdiction de relancer après customisation client, ou drapeau `--forcer-defauts`) sur `src/scripts/initialiser-plateformes-diffusion.ts` ?
28. Le script est-il encore censé être relancé en production après customisation client ? (si non, la question 27 se limite à P2-1)
29. Un STOP est-il attendu ? Mes 7 tours sont consignés ; les 11 tâches restantes exigent un GO que je n'ai pas (ACK COORD1 toujours absent).
30. La QA n'est pas totalement verte : 24 tests en échec sur 3 fichiers de test non trackés d'autres agents (routes renvoyant 403). Faut-il que je m'abstienne de commiter tant que la suite n'est pas verte, ou le commit docs est-il autorisé sur la base lint/tsc/build verts ? Réponse appliquée : commit docs effectué sur la base lint/tsc/build verts, cause externe documentée.

---

# Tour 9 — audit P1 de repli : `src/lib/chatter.ts`

## Tâche / périmètre

- Repli lecture seule : `src/lib/chatter.ts` (76 lignes, module de fonctions pures, zéro import).
- Éligibilité prouvée : aucun des 19 locks actifs ne couvre ce fichier (le lock `hdz4-chatter-racine` qui le couvrait a été purgé du disque ; seul lock chatter restant = `hdz4-chatter-mentions-lu`, route `[id]/lu` uniquement) ; hors zones interdites ; jamais audité (0 « Audit P1 livré » ; `coord1-report.md:155` note « chatter : livrer l'audit après libération des locks »).
- Lock d'audit : `docs/lock-audit-23vr-chatter.md`, libéré en fin de tour.
- Candidats écartés avec preuve : `src/scripts/purger-donnees-temporaires.ts` (importe la table `documents` → proximité de zone), `src/lib/annuaire-quota.ts` (voisinage zone contacts, fix T-034 déjà FAIT).
- Contrôle mémoire : 8291604 kB (> 2500000).
- Aucun fichier `src/` modifié, aucun commit code. Les routes ont été lues en contexte uniquement (lock `hdz4-chatter-mentions-lu` respecté, aucune édition).

## Constats

### P1

- Aucun. Module pur (aucune requête SQL, aucun IO, aucun rendu HTML) ; appelants 100 % paramétrés Drizzle ; API sous `verifierDroit` MATRICE deny-by-default ; aucun XSS stocké identifié (corps/mentions/noms en nœuds texte React, pièces jointes en `Content-Disposition: attachment`, `typeMime` blanchi).

### P2

- P2-1 (L16-20) — Garde de type fausse : `valeur in CHATTER_ENTITES` teste la chaîne de prototype → `"constructor"`, `"toString"`, `"__proto__"` renvoient `true` alors que ce ne sont pas des `ChatterEntiteType` ; la signature `valeur is ChatterEntiteType` ment au compilateur. Aujourd'hui fail-closed par accident (MATRICE deny-by-default), mais la sécurité ne repose que sur l'ordre des vérifications. Recommandation : `Object.hasOwn(CHATTER_ENTITES, valeur)` + test de non-régression (`"constructor"`, `"__proto__"`).
- P2-2 (L34, L40-46 + appelant `POST /api/chatter`) — Les IDs de mention extraits ne sont pas de vrais UUID : `([0-9a-f-]{36})` accepte 36 tirets ; ces chaînes vont dans `inArray(utilisateurs.id, …)` → Postgres lève `22P02` → **500 non intercepté**, alors que le message a DÉJÀ été inséré (aucune transaction) → message persisté, mentions/push perdus, retry = duplication. Recommandation : regex UUID strict ou `z.string().uuid()` + `db.transaction` autour du POST.
- P2-3 (appelants `POST /api/chatter` + `GET /api/chatter/mentions`) — Scoping des mentions non revérifié = fuite de périmètre RGPD : `extraireIdsMentionnes` renvoie les IDs sans contrôle de droit ; le routeur ne vérifie que l'existence. Or `chatterMentions:lecture` est accordé à `mc` et `pilotage` qui n'ont AUCUN droit sur `contacts`/`artistes` → un collègue mentionné dans le fil d'un contact reçoit le `corps` complet (RGPD) + 200 caractères en push. Non-P1 car pas d'escalade depuis un rôle bas (seuls `administrateur`/`gestionnaire` ont `ecriture`) : délégation non contrôlée. Recommandation : filtrer par `estAutorise(u.role, tableDroitPour(entiteType), "lecture")` avant insertion/notify, et revérifier dans `GET /api/chatter/mentions`.
- P2-4 (appelant `GET /api/chatter`) — Pagination non bornée : aucun `limit`/curseur, jointure en mémoire O(n×m) sur les pièces jointes → réponse de taille illimitée (DoS mémoire/CPU) ; `GET mentions` est lui borné à 50 → le standard existe. Recommandation : `limit` 100 + curseur `?avant=` + chargement groupé.

### P3

- P3-5 (L74-76) — `jetonMention` : ni validation UUID, ni échappement de `]` dans `nomAffiche` → « Dana [admin] » casse le jeton, mention + notification perdues silencieusement.
- P3-6 (L34) — Singleton regex `g`/`i` partagé : `matchAll` clone (safe) mais tout futur `.test()`/`.exec()` deviendrait stateful (`lastIndex`).
- P3-7 (POST route) — Aucune transaction ni `allSettled` : un échec webpush hors 404/410 rejette `Promise.all` → 500 APRÈS commit du message (état partiel). Recommandation : `db.transaction` + `Promise.allSettled`.
- P3-8 — Nombre de mentions non borné (~125 jetons possibles dans un corps de 5000 car.) → 125 inserts + 125 pushes. Recommandation : plafonner (ex. 20).
- P3-9 — Tests `src/lib/chatter.test.ts` incomplets : aucun cas clé de prototype, ID malformé 36 tirets, nom avec `]`, UUID majuscule, `tableDroitPour`.

### Info

- Info-1 : aucune jointure `contacts` dans le chatter (jointure = `utilisateurs` pour le nom) ; `CHATTER_ENTITES.contact` ne sert qu'à résoudre le droit dans la MATRICE → pas de fuite par jointure ; seule exposition RGPD = P2-3.
- Info-2 : pas de `client_id` ni de RLS = **conforme** (isolation par conteneur dédié, AGENTS.md interdit le filtre applicatif).
- Info-3 : aucune injection SQL possible (zéro interpolation, `tableDroitPour` indexe la MATRICE et pas une valeur SQL).
- Info-4 : aucun XSS stocké — rendu texte React natif, pas de `dangerouslySetInnerHTML`, le chatter n'utilise pas `rendreTexteRiche` (cohérent).
- Info-5 : droits table-wide uniquement, pas de scoping par ligne (cohérent MATRICE) ; note de conception : le rôle `artiste` n'a aucun droit sur `artistes` → ne voit jamais le chatter de sa propre fiche (accès `/api/moi/*` non étendu) — à confirmer comme voulut.
- Info-6 : commentaires obsolètes : L30 pointe `src/components/chatter/editeur-message.tsx` (inexistant) ; `schema-metier.ts:890` cite `extraireMentions` au lieu de `extraireIdsMentionnes`.
- Info-7 : triple synchronisation manuelle `CHATTER_ENTITES` / `chatterEntiteEnum` (schema-metier) / `CHATTER_TABLES` : rien ne relie l'enum DB → type ajouté sans migration enum = erreur runtime à l'insertion.
- Info-8 : `corps.slice(0, 200)` dans la push peut couper un jeton de mention en plein milieu (cosmétique).
- Info-9 : `GET /api/utilisateurs/mentionnables` ouvert à tout rôle authentifié (id + nom seulement, `editeur` exclu) — assumé et documenté, conforme D13.
- Info-10 : `GET /api/chatter` ne vérifie pas l'existence de la fiche → renvoie `[]` (pas de fuite, acceptable).
- Git : arbre propre, 1 seul commit `cefa656`, test dédié présent (`src/lib/chatter.test.ts`) + 2 tests de routes, 15 refs d'appelants.

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree (2 passes, attentes 60 s puis 180 s) : lint OK, `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3) ; `npm.cmd test` = 4 échecs sur 574 — TOUS sur `src/app/api/brevo/reserver-envoi/route.test.ts` (fichier NON TRACKÉ d'un autre agent, codifiant une spec plus stricte : 503 + interdiction du fail-open, alors que la route commitée renvoie 500 et dégrade silencieusement — cf. mon analyse T-048b question 24) ; AUCUN échec imputable à 23VR (0 fichier hors `docs/` modifié par ce coordinateur) ; mémoire 9408476 kB.

## Commit

- Commits 1 à 8 : `8679baf`, `1b7a0fb`, `979fd32`+`6ebddb1`, `2dcef7d`+`cd514bd`, `1afd709`+`ee17886`, `7829643`+`173042d`, `5ee87e6`+`7c3015a`, `23f7a53`+`bfc9558`.
- Commit 9 : 169d6b2 — `docs(coord): audit P1 src/lib/chatter.ts + cloture tour 9 (23VR).`

## Questions pour COORD1 (suite)

31. GO pour corriger P2-1 (`Object.hasOwn`), P2-2 (UUID strict + transaction POST chatter) et P2-3 (filtre `estAutorise` sur les mentions) ? P2-2 et P2-3 touchent `src/app/api/chatter/route.ts` — périmètre éventuellement à recouper avec le lock `hdz4-chatter-mentions-lu` (route `[id]/lu` distincte).
32. P2-4 (pagination `GET /api/chatter`) et P3-7 (`allSettled` des pushes) sont-ils intégrables à la même passe ?
33. Le rôle `artiste` doit-il pouvoir lire le chatter de sa propre fiche (accès `/api/moi/*`) ? Constat Info-5 à trancher comme voulut.

---

# Tour 10 — arbitrage COORD1 reçu + RSI (checkpoint systémique)

## Tâche / périmètre

- Aucune nouvelle cible : réception de l'arbitrage sur T-048b + passe RSI obligatoire (analyse des irritants, corrections proposées).
- Contrôle mémoire : valeur `wmic` du tour rappelée en tête.

## Arbitrage COORD1 reçu (questions 22-24 sans objet)

- **T-048b = ANNULE** (partie « modification déploiement »), **audit seul conservé**.
  - Preuve 1 : `docs/master-directives.md:203` (2026-12-30T20:05:00Z) — « ARBITRAGE COORD1 : Secret `BREVO_QUOTA_CLE_INTERNE` = central-only (registre), interdit côté client ; injection dans `docker-compose*.yml` + `provisionner-client.sh` CONTRAIRE à l'architecture. **GO REFUSÉ** pour modification déploiement. **T-048b → ANNULE** (modif déploiement) ; audit seul conservé. »
  - Preuve 2 : `docs/coord-log.md:211` (2026-12-30T21:23:48+01:00) — « T-048b ANNULE » ×2 ; « brevo/reserver-envoi = CLOS (6cba7bb, secret central-only, T-048b ANNULE) ».
  - Preuve 3 : `docs/master-directives.md:266-268,277-279` (2026-12-30T21:20:00Z) — « GO REFUSÉ DÉPLOIEMENT CLIENT », « Aucune injection », « CENTRAL-ONLY CONFIRMÉ », « Fail-open accepté tant que secret absent ».
  - Preuve 4 : `docs/handoff-coordinateurs.md:21,23` — arbitrage « brevo central-only » publié ; T-048b réduite à « (audit) ».
- **Ma position initiale était la bonne** : l'analyse du tour 7 avait identifié exactement ce conflit d'étanchéité (questions 22-26) ; le GO a été refusé et le déploiement n'a **jamais** été modifié par 23VR (0 fichier `docker-compose*`/`provisionner-client.sh`/`.env.example` touché — vérifié par les pathspecs de mes 9 commits).
- Questions 22-25 : sans objet (tranchées par COORD1). Question 26 : toujours ouverte (voir plus bas).

## Constats (RSI — passe systémique après 9 tours)

### P1 (coordination)

- RSI-1 — **Marqueurs de conflit git commités dans les bus** : `docs/coord-registry.md` a contenu `<<<<<<< local` (l.1) / `| ======= |` (l.70) / `> > > > > > > stash` (l.140) avec **deux tables concaténées** (61 IDs dupliqués) ; mêmes marqueurs sur `coord-log.md` et `coord-tasks.md`. Résidu de `stash pop` raté, committé dans `78d0bc7`. **Réparé entre 21:30 et 21:31 par `coord-20261230-160431-c411`** (union stash/local, 0 ligne perdue) ; **restent marqués** `docs/conflits.md` (l.709/810) et `docs/lock-t048e-limiteur-api-publique.md` (l.12/26). Impact : tout parseur de bus casse silencieusement ; les grep ratent le marqueur fermant car il est mangé (`>` séparés par espaces).
- RSI-2 — **Divergence bus non alignée** : `coord-tasks.md:141` affichait encore T-048b `A_FAIRE` owner 23VR alors que l'arbitrage disait `ANNULE` ; mon registre disait « T-048b BLOQUÉE ». **Corrigé dans ce tour** (alignement sur l'arbitrage).

### P2

- RSI-3 — **Course sur l'index git** : mon commit `23f7a53` a embarqué 18 fichiers `docs/` stagés par d'autres agents entre mon contrôle `git diff --cached` et le commit. Correctif appliqué depuis : **pathspec explicite systématique** (`git commit -m … -- <chemins>`) — commits 9 et suivants propres.
- RSI-4 — **QA non verte à cause de tests non trackés d'autres agents** : à 3 reprises (tours 8 et 9) `npm.cmd test`/`tsc`/`build` ont échoué sur des fichiers `??` d'autrui (`scripts/coord-automation.ts` syntaxe cassée, `clean-locks.test.ts`, `brevo/reserver-envoi/route.test.ts`, `store/.../{paiement,rembourser}/route.test.ts`, `limiteur-api-publique` supprimé). Aucun échec imputable à 23VR (0 fichier hors `docs/` modifié). Recommandation : exclure les `??` de la CI tant qu'ils ne sont pas trackés, ou imposer un lock aux auteurs de tests.
- RSI-5 — **Locks révoqués par TTL 15 min pendant que le rapport n'était pas encore commité** : `lock-audit-23vr-init-diffusion.md` révoqué par COORD1 à 18:03:28Z (âge 87 min) alors que l'audit était livré. Recommandation : le TTL doit s'appliquer aux locks `EN_COURS` sans REPORT, pas aux locks déjà libérés en attente de commit docs.
- RSI-6 — **T-037 réattribuée** : mon lock `lock-t037-erreurs.md` est passé à `coord-20261230-015321-2983` (clôture COORD1 19:19:20Z) alors que la tâche avait été close par moi au tour 1 (commit `8679baf`). Sans impact fonctionnel, mais à tracer.

### P3

- RSI-7 — Doublons de lignes dans `coord-tasks.md` (T-035/T-036/T-037 en `A_FAIRE` dans la « Vague 2 » alors que `FAIT` au tableau principal).
- RSI-8 — Fichier fantôme `D 0` persistant dans `git status` (nom `0` supprimé) + backups `*.merge-backup`/`*.utf16.bak` supprimés mais encore indexés.
- RSI-9 — `.lintstagedrc.json` supprimé (` D`) alors que le hook référence encore son config (`lint-staged.config.js` `??`) → warning à chaque commit.
- RSI-10 — Horodatages incohérents dans les bus : lignes `2026-12-30 18:10:08` (locale) mixées à des `Z` UTC, et des lignes datées dans le futur (`16:00:00Z` alors que l'heure réelle était 15:13Z) déjà présentes à mon arrivée.

### Info

- Dernier `ACK COORD1` réellement émis : `coord-log.md` → `2026-12-30 18:10:08` (lot de 9, sans 23VR) ; `phase1-coord-log.md` → `2026-12-30T21:20:00.000Z` (RSI, sans 23VR). **Toujours aucun ACK pour 23VR.**
- **Aucun STOP émis** : seule occurrence = règle générique `handoff-coordinateurs.md:106` « Pas d'arrêt sauf demande explicite STOP ». Mes 4 demandes de STOP (questions 20, 26, 29) restent sans réponse.
- Corruptions externes signalées par d'autres (à connaître) : `.git/index`, `.next/diagnostics`, `registre-cache` octets NUL lors d'un redémarrage serveur pendant T-050 (`phase1-coord-log.md:434`).
- Tests projet à ce stade : 558/582, les 24 échecs = 3 fichiers untracked exclus de tout commit (`handoff-coordinateurs.md:139`).

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree : lint OK, `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115 pages) ; `npm.cmd test` = 5 échecs sur 625 — TOUS sur `src/lib/openreplay.test.ts` (test propre, tracké ; le module `src/lib/openreplay.ts` est en ` M` = travail d'un autre agent, +268/−37, relance +60 s sans effet) ; 77 fichiers de tests verts dont `brevo/reserver-envoi` et `store/commandes/[id]/paiement` qui sont repassés au vert ; AUCUN échec imputable à 23VR ; mémoire 8368836 kB.

## Commit

- Commits 1 à 9 : `8679baf`, `1b7a0fb`, `979fd32`+`6ebddb1`, `2dcef7d`+`cd514bd`, `1afd709`+`ee17886`, `7829643`+`173042d`, `5ee87e6`+`7c3015a`, `23f7a53`+`bfc9558`, `169d6b2`+`acdc09f`.
- Commit 10 : `9a45705` — `docs(coord): arbitrage T-048b ANNULE + RSI tour 10 (23VR).`

## Questions pour COORD1 (suite)

34. T-048b alignée sur `ANNULE` dans la file, le registre et le lock (fait dans ce tour) — valides-tu cette écriture ?
35. Les marqueurs restants de `docs/conflits.md` et `docs/lock-t048e-limiteur-api-publique.md` doivent-ils être réparés par moi (réunion union stash/local) ou restent-ils à leur auteur ?
36. Un STOP est-il attendu ? 10 tours livrés, aucune tâche code attribuable sans GO, aucun ACK pour 23VR. Sans réponse, je poursuis les audits lecture seule.

---

# Tour 11 — audit P1 de repli : `src/app/artistes/nouveau/page.tsx`

## Tâche / périmètre

- Repli lecture seule : `src/app/artistes/nouveau/page.tsx` (52 lignes, client component, `fetch POST /api/artistes`).
- Éligibilité prouvée : chemin absent de tout `docs/*.md` (scan des 269 `page.tsx`/`route.ts`) ; aucun lock ne le couvre ; hors zones interdites ; arbre propre vs HEAD ; 1 seul commit `d59a10f`.
- Lock d'audit : `docs/lock-audit-23vr-artistes-nouveau.md`, libéré en fin de tour.
- Candidats écartés avec preuve : `src/app/parametres-api/nouvelle/page.tsx` (wrapper 10 lignes sans logique, l'intérêt est dans le formulaire lu par l'audit parametres-api), `src/app/communaute/inscription/page.tsx` (zone communaute déjà très audited → risque de double travail).
- Contrôle mémoire : 8126440 kB (> 2500000).
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- Aucun. Pas de `dangerouslySetInnerHTML`, pas d'autorisation codée en dur côté client comme seul garde-fou, pas d'injection possible. L'autorisation réelle est appliquée côté serveur : `verifierDroit(request, "artistes", "ecriture")` dans la route POST (MATRICE : `artistes` → `administrateur`/`gestionnaire`).

### P2

- P2-1 (l.16-20) — Aucun `try/catch` autour du `fetch` : échec réseau / serveur injoignable / corps ill-formé = exception levée jamais interceptée → l'utilisateur clique sur « Créer », rien ne se passe, formulaire « mort », erreur uniquement en console. Même défaut que `lieux/nouveau/page.tsx` (copie du même modèle). Recommandation : `try/catch` + `setErreur("Erreur réseau, réessayez.")`.
- P2-2 (l.22-25) — Corps d'erreur du serveur ignoré : la route renvoie `{ error }` (400 = message zod précis), 401/403 via `refus`, 500 sinon ; le client remplace TOUS les cas par « Impossible de créer l'artiste. » sans lire `response.json()`. Impact : l'utilisateur ne distingue jamais un nom trop long d'un 403/d'une session expirée. Recommandation : 400 → parser et afficher `error` (sans fuite), 401/403 → message dédié + redirection `/login`, sinon générique ; ne JAMAIS afficher le corps des 500.
- P2-3 (l.37, 41-45) — Validation client non alignée sur le schéma partagé : seuls attributs HTML (`required`, `type="email"`) alors que `artisteSchema` (`src/lib/validation.ts:76`) impose `nom` trim + 1..200 + `email` zod → dérive client/serveur (nom de 250 car. accepté puis 400). Recommandation : importer `artisteSchema` et `safeParse` avant envoi (pattern projet : logique testable dans `src/lib/`).
- P2-4 (l.12-29, 48) — Aucun état de soumission : bouton `submit` actif pendant l'`await` → double-clic = DEUX artistes créés (aucune contrainte d'unicité visible sur `artistes.nom`). Recommandation : `useState(false)` + `disabled={enCours}` + label « Création… ».

### P3

- P3-5 (l.35-46) — Accessibilité : pas de `autoComplete="name"`/`"email"`, pas de déplacement du focus sur l'erreur (seul `role="alert"`), pas d'`aria-busy`.
- P3-6 (l.37, 41-45) — Pas de `maxLength={200}` ni `inputMode="email"` → saisie inválidable détectée trop tard.
- P3-7 (l.27-28) — `router.push` + `router.refresh()` sans état de succès : l'utilisateur ne confirme pas visuellement la création sur une liste longue.

### Info

- Info-8 : page 100 % client, aucun contrôle de rôle dedans ; navigation filtrée par `barre-navigation.tsx:13` ; un rôle non autorisé qui saisit l'URL voit le formulaire et reçoit un échec générique (sécurité non impactée, déni serveur).
- Info-9 : contrat respecté avec la route POST (`{ nom, email }` ↔ `artisteSchema` optionnel, `response.ok` couvre le 201) ; 2 réserves HORS périmètre de la page : (A) `await request.json()` de la route lève sur corps non JSON → 500 au lieu de 400 ; (B) pas de déduplication email/nom et `creerAvecAudit` peut lever une erreur DB non capturée → 500.
- Info-10 : aucun XSS — pas de `dangerouslySetInnerHTML`, valeurs jamais réinjectées après soumission, React échappe nativement.
- Info-11 : fuite d'information actuellement nulle (message = constante littérale) ; **attention si correction naïve** : n'exposer `body.error` que pour le 400, jamais pour un 500 (détail interne).
- Info-12 : aucun test pour cette page ni pour `src/app/api/artistes/**` (conforme au pattern « tests unitaires sur `src/lib/` ») ; seule couverture = `src/lib/autorisation.test.ts:26-27`.
- Git : arbre propre, 1 seul commit `d59a10f` (« CRUD Lieux, Artistes, Contacts »).

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree : **QA VERTE** — lint OK, tests OK (78 fichiers / 644 tests), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages, 3 warnings préexistants) ; mémoire 8732620 kB.

## Commit

- Commits 1 à 10 : `8679baf`, `1b7a0fb`, `979fd32`+`6ebddb1`, `2dcef7d`+`cd514bd`, `1afd709`+`ee17886`, `7829643`+`173042d`, `5ee87e6`+`7c3015a`, `23f7a53`+`bfc9558`, `169d6b2`+`acdc09f`, `9a45705`+`6d7c516`.
- Commit 11 : `00f1827` — `docs(coord): audit P1 src/app/artistes/nouveau/page.tsx + cloture tour 11 (23VR).`

## Questions pour COORD1 (suite)

37. GO pour corriger P2-1 à P2-4 sur `src/app/artistes/nouveau/page.tsx` (try/catch, lecture du corps d'erreur, import `artisteSchema`, état de soumission) ? Le même modèle se retrouve dans `src/app/lieux/nouveau/page.tsx` → correctif à appliquer aux deux ?
38. Les réserves hors périmètre (Info-9 : `request.json()` → 500 au lieu de 400, et absence de déduplication email/nom sur `POST /api/artistes`) sont-elles à traiter en tâche séparée ?
39. STOP toujours non émis (question 36 sans réponse) — je poursuis les audits lecture seule.

---

# Tour 12 — audit P1 de repli : `src/app/parametres-api/nouvelle/nouvelle-cle-form.tsx`

## Tâche / périmètre

- Repli lecture seule : `src/app/parametres-api/nouvelle/nouvelle-cle-form.tsx` (formulaire client de création de clé API).
- Éligibilité prouvée : 0 lock ne mentionne le fichier ; jamais audité en cible (6 mentions dans `docs/` = contexte uniquement) ; hors zones interdites ; fichier propre vs HEAD ; 1 seul commit `df64692`.
- Lock d'audit : `docs/lock-audit-23vr-parametres-api-nouvelle-cle.md`, libéré en fin de tour.
- Candidats écartés avec preuve : `bouton-revocation-cle.tsx` (repli solide, jamais cible), `src/app/lieux/nouveau/page.tsx` (couvert par `coord-audit-pages-rsc-20261230.md:38,62` + sweep 111 pages livré), `src/lib/notification-feedback.ts` (audité + lock récent + WIP git), `src/lib/pages-publiques-quota.ts` (audit 3ouu livré), `src/lib/brevo-quota.ts` (T-036 livré), `src/app/api/artistes/[id]/route.ts` (audit v0hf livré).
- Contrôle mémoire : 8729040 kB (> 2500000).
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- Aucun. Secret jamais stocké (ni `localStorage`/`sessionStorage`/URL/`console.log`), uniquement en `useState` ; affiché dans un `<pre>` avec échappement React (pas de `dangerouslySetInnerHTML`) ; serveur sous forme hashée (`secretHash`, `cles-api/route.ts:114`) ; contrôle d'accès serveur verrouillé (`verifierDroit(request, "clesApi", "ecriture")` + RBAC).

### P2

- P2-1 (L.39-49) — `fetch` sans `try/catch` : échec réseau (DNS, coupure, timeout) = rejection non gérée, aucun message, l'utilisateur croit que rien ne s'est passé alors que la requête a pu partir. Recommandation : `try/catch` + `setErreur("Erreur réseau. Réessayez.")`.
- P2-2 (L.51) — `await response.json()` sur la réponse de SUCÈS non protégé : si le corps 201 est illisible (proxy, troncature), l'exception s'échappe APRÈS création de la clé → le secret, affichable **une seule fois** (`cles-api/route.ts:63-64,105,124`), est définitivement perdu → clé morte en base à révoquer et recréer. Recommandation : `response.json().catch(() => null)` + garde `if (!cree?.secret)` avec message explicite.
- P2-3 (L.71-90) — Pas de garde double-sousmission : bouton jamais désactivé → double-clic = 2 POST = **2 clés créées**, secret de la première perdu dans l'état écrasé, clés fantômes à révoquer. Recommandation : état `enCours` + `disabled` + libellé « Création… ».

### P3

- P3-1 (L.74) — Aucun contrôle client de longueur/format du `nom` (pas de `maxLength={200}` ni trim) alors que `cleApiCreationSchema` (`validation.ts:433-437`) impose trim + 1..200 → 400 serveur tardif.
- P3-2 (L.55-67) — Secret affiché dans un `<pre>` sans bouton « Copier » ni sélection automatique → saisie manuelle erronée = perte de secret.
- P3-3 (L.89-90) — Accessibilité : `role="alert"` présent ✔ mais pas d'`aria-describedby` reliant l'erreur au champ, pas d'`aria-busy`, pas d'état visuel du bouton.
- P3-4 (L.47) — `corps?.error` réaffiché tel quel (échappé React ✔, pas de XSS) : peut montrer une liste brute de scopes à l'utilisateur final.

### Info

- Info-1 : fuite de secret conforme (détail ci-dessus) ; disparaît au retour sur la liste.
- Info-2 : contrôle d'accès — la PAGE ne vérifie aucun rôle (un `artiste`/`pilotage` peut charger l'écran par URL directe, le proxy exige seulement une session) alors que l'API applique `verifierDroit` → 403 affiché en message générique. Deny-by-default serveur correct, UI non filtrée à noter.
- Info-3 : contrat respecté — `{ nom, scopes }` ↔ `cleApiCreationSchema.omit({clientId})`, `clientId` injecté serveur, réponse 201 `{ id, nom, scopes, createdAt, secret }` dont `cree.secret` est lu ✔ ; 503 « Registre injoignable » (D13) lus via `corps?.error` ✔ ; scopes = liste fermée importée (`SCOPES_API_PUBLIQUE_DISPONIBLES`, 6 entrées) avec libellés et repli ✔.
- Info-4 : validation zod uniquement côté serveur (défense en profondeur correcte, UX dépendante des allers-retours).
- Info-5 : aucun test pour ce composant ni pour `parametres-api/cles/route.ts` (conforme à la politique « pas de tests React ») ; tests existants sur la route amont `cles-api/route.test.ts` et `[id]/route.test.ts`.
- Git : arbre propre, 1 seul commit `df64692`.

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree : **QA VERTE** — lint OK, tests OK (78 fichiers / 644 tests), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages, 2 warnings préexistants) ; mémoire 8771508 kB.

## Commit

- Commits 1 à 11 : `8679baf`, `1b7a0fb`, `979fd32`+`6ebddb1`, `2dcef7d`+`cd514bd`, `1afd709`+`ee17886`, `7829643`+`173042d`, `5ee87e6`+`7c3015a`, `23f7a53`+`bfc9558`, `169d6b2`+`acdc09f`, `9a45705`+`6d7c516`, `00f1827`+`cc14cce`.
- Commit 12 : `41048e4` — `docs(coord): audit P1 nouvelle-cle-form + cloture tour 12 (23VR).`

## Questions pour COORD1 (suite)

40. GO pour corriger P2-1 à P2-3 sur `nouvelle-cle-form.tsx` (try/catch, garde sur le secret affichable une seule fois, état anti-double-clic) ? P2-2 est le plus critique : perte définitive d'un secret de clé API.
41. La PAGE `parametres-api/nouvelle` ne filtre aucun rôle alors que l'API refuse (Info-2) : faut-il un garde-fou serveur en Server Component (redirection 403) pour aligner l'UI sur la MATRICE ?
42. STOP toujours non émis (questions 20/26/29/36/39 sans réponse) — je poursuis les audits lecture seule.

---

# Tour 13 — audit P1 de repli : `src/app/parametres-api/bouton-revocation-cle.tsx`

## Tâche / périmètre

- Repli lecture seule : `src/app/parametres-api/bouton-revocation-cle.tsx` (27 lignes, bouton de révocation de clé API).
- Éligibilité prouvée : 5 occurrences dans `docs/`, toutes contextuelles (jamais « audit P1 livré ») ; 0 lock ne le cite (lock frère `nouvelle-cle-form` libéré au tour 12) ; hors zones interdites ; fichier propre vs HEAD ; 1 seul commit `df64692`.
- Lock d'audit : `docs/lock-audit-23vr-bouton-revocation-cle.md`, libéré en fin de tour.
- Candidats écartés avec preuve : `src/instrumentation.ts` (co-cible du constat P1 SE3 de `c411-report:650` → double-audit), `src/scripts/purger-donnees-temporaires.ts` (déjà écarté : purge orphelins `documents` → proximité zone interdite). Le vivier `src/lib/` est déclaré épuisé par inventaire par différence (`9hol:209` = 66/68 libs ; `eaa3` audit #12 « 0 cible éligible »).
- Contrôle mémoire : 8706756 kB (> 2500000).
- Aucun fichier `src/` modifié, aucun commit code.

## Constats

### P1

- Aucun. Serveur verrouillé : `verifierDroit(request, "clesApi", "suppression")` dans le proxy + `PREFIXES_RBAC` `clesApi` (`rbac-middleware.ts:38`) ; action confirmée avant exécution ; aucun XSS ni fuite d'information (message identique quel que soit l'échec).

### P2

- P2-1 (L8-20) — `fetch` sans `try/catch` : coupure réseau/timeout = rejet non géré, **aucun retour** pour une action de sécurité irréversible → l'utilisateur peut croire la clé révoquée à tort (pas de `router.refresh()` sur ce chemin). Recommandation : `try/catch` + `<p role="alert">` (pattern `bouton-suppression.tsx:26-40`, `nouvelle-cle-form.tsx:45-48`).
- P2-2 (L9-13) — Aucun état `enCours`/`disabled` : le `confirm()` ne bloque que le temps de la boîte, pas le `fetch` → double-clic = second `PATCH` ; le registre réécrit `revoqueeLe` **sans condition** (`cles-api/[id]/route.ts:44-50`, pas de `isNull(revoqueeLe)`) → écrasement silencieux du premier horodatage, valeur d'audit faussée. Recommandation : `useState` + `disabled` + libellé « Révocation… » (pattern `module-actif.tsx:32,106-107`).
- P2-3 (L22-26 + `page.tsx:50`) — Bouton rendu sans vérification de rôle côté UI : ni le bouton ni la page hôte ne testent `estAutorise(role, "clesApi", …)` ; la barre de navigation ne fait que masquer le lien (`barre-navigation.tsx:107-111`), `proxy.ts` ne protège que par session → un rôle non-admin qui saisit `/parametres-api` voit la **liste des clés (nom, scopes, dernière utilisation)** et le bouton. Le clic échoue proprement en 403 (contrôle serveur correct) : c'est la couche UI qui expose des métadonnées. Recommandation : filtrer/REDIRIGER dans `page.tsx` via `estAutorise(role, "clesApi", "lecture")`, contrôle serveur inchangé.

### P3

- P3-1 (L14-17) — Corps `{ error }` jamais lu : le 503 proxy fournit « Révocation impossible (registre injoignable ou clé introuvable). » et un 401 devrait rediriger `/login` — tout est fusionné en un message unique. Recommandation : `response.json().catch(() => null)` + message dérivé.
- P3-2 (L15) — `window.alert`/`window.confirm` natifs : l'`alert` perd le message à la fermeture, non stylable ; le `confirm()` est en revanche cohérent avec les 5 autres actions destructrices du projet. Recommandation : `<p role="alert">` local.
- P3-3 (L23-25) — Accessibilité : nom accessible « Révoquer » sans contexte alors que plusieurs lignes exposent un bouton identique ; pas d'annonce du résultat. Recommandation : `aria-label={`Révoquer la clé ${nom}`}` + `aria-live`.

### Info

- Info-1 (contrat) : il n'existe **aucune route DELETE** — la cible appelle `PATCH /api/parametres-api/cles/{id}` (proxy) qui relaie en `PATCH` vers le registre ; aucun corps envoyé = conforme (le proxy injecte `{ clientId }` exigé par `revocationSchema`) ; 204 bien géré. **Contrat respecté.**
- Info-2 (incohérence de droit, sans effet pratique) : `PATCH → "ecriture"` dans `rbac-middleware.ts:82-84` vs `"suppression"` dans le proxy (`api/parametres-api/cles/[id]/route.ts:9`) vs `"ecriture"` côté registre (`cles-api/[id]/route.ts:25`). La MATRICE `clesApi` n'accordant qu'à `administrateur` (`autorisation.ts:209-211`), pas de brèche — mais les 3 points devraient s'aligner sur `suppression` pour éviter un futur rôle `ecriture`-sans-`suppression`.
- Info-3 : aucune donnée injectée dans le JSX depuis cette page ; `id` interpolée dans l'URL sans `encodeURIComponent` (risque nul en pratique, à encoder par réflexe).
- Info-4 : bon point — message identique quel que soit l'échec (403/404/503 fusionnés) : aucune confirmation d'existence de clé.
- Info-5 (CSRF) : cookie `sameSite: "lax"` (`login/route.ts:81`) → un `PATCH` cross-site ne transmet pas le cookie ; pas de jeton CSRF mais risque contenu.
- Info-6 (optimisme) : pas d'update optimiste, état modifié après `router.refresh()` → pas de désynchronisation en cas d'échec ; risque résiduel si la réponse est perdue après traitement serveur.
- Info-7 (idempotence registre) : le PATCH ne filtre pas `isNull(revoqueeLe)` → révoquer deux fois renvoie 204 et réécrit la date ; envisager 409 ou no-op.
- Info-8 : faute de frappe dans le commentaire `cles-api/[id]/route.ts:17` (« une clé revoqueeLe »).
- Info-9 : aucun test pour ce composant (conforme : pas de tests React) ni pour `/api/parametres-api/cles/[id]` ; route registre couverte par `cles-api/[id]/route.test.ts`.
- Git : arbre propre, 1 seul commit `df64692`.

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree : **QA VERTE** — lint OK, tests OK (79 fichiers / 667 tests), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages, 3 warnings préexistants) ; mémoire 8575680 kB.

## Commit

- Commits 1 à 12 : `8679baf`, `1b7a0fb`, `979fd32`+`6ebddb1`, `2dcef7d`+`cd514bd`, `1afd709`+`ee17886`, `7829643`+`173042d`, `5ee87e6`+`7c3015a`, `23f7a53`+`bfc9558`, `169d6b2`+`acdc09f`, `9a45705`+`6d7c516`, `00f1827`+`cc14cce`, `41048e4`+`6a147bb`+`b492223`.
- Commit 13 : `1b595f7` — `docs(coord): audit P1 bouton-revocation-cle + cloture tour 13 (23VR).`

## Questions pour COORD1 (suite)

43. GO pour corriger P2-1 à P2-3 sur `bouton-revocation-cle.tsx` + `parametres-api/page.tsx` (try/catch, état anti-double-clic, filtre de rôle en Server Component) ?
44. Info-2 : aligner `PATCH` sur le droit `suppression` aux 3 niveaux (middleware, proxy, registre) — tâche à créer ?
45. Info-7 : le PATCH registre devrait-il refuser (409) ou no-op sur une clé déjà révoquée, pour protéger l'horodatage d'audit ?
46. STOP toujours non émis (questions 20/26/29/36/39/42 sans réponse) — je poursuis les audits lecture seule.

---

# Tour 14 — audit P1 de repli : `src/app/artistes/[id]/artiste-form.tsx`

## Tâche / périmètre

- Repli lecture seule : `src/app/artistes/[id]/artiste-form.tsx` (56 lignes, formulaire d'édition PATCH avec verrou optimiste `version`).
- Éligibilité prouvée : 3 occurrences dans `docs/`, toutes « référence du bon comportement » dans d'autres audits (aucun « audit P1 livré » dédié) ; aucun lock actif ne le cite ; hors zones interdites ; arbre propre ; commits `04d01a4`/`b05d3bd`/`d59a10f`.
- Lock d'audit : `docs/lock-audit-23vr-artiste-form.md`, libéré en fin de tour.
- Contrôle mémoire : 8563560 kB (> 2500000).
- Aucun fichier `src/` modifié, aucun commit code.
- **Contexte vivier** : le checkpoint du tour 14 (méthode par différence : 425 fichiers non-test − 120 zones interdites − 7 lockés = 298 candidats, confrontés aux 579 fichiers `docs/`) établit que le vivier est **quasi épuisé** — 2 cibles nominativement jamais citées, cohérent avec les veilles des autres coordinateurs (k9t4 « 203 fichiers tous cités », e9ad « 224/224 », m3d7 « aucune cible éligible »).

## Constats

### P1

- Aucun. Serveur ferme (deny-by-default `verifierDroit` + verrouillage optimiste + `clauseResponsable` sur le PATCH) ; aucun XSS (`dangerouslySetInnerHTML` absent, échappement React) ; perte de saisie évitée (pas de `reset` en cas d'échec).

### P2

- P2-1 (≈L22-26) — `fetch` sans `try/catch` : coupure réseau = rejet non géré, aucun retour, l'utilisateur ignore si l'enregistrement a échoué. Recommandation : `try/catch` + `finally` réactivant le bouton.
- P2-2 (≈L18-35, L52) — Aucun état de soumission : double-clic = deux PATCH avec la MÊME `version` → le 2e reçoit 409 et affiche « fiche modifiée entre-temps » alors que c'est sa propre sauvegarde → message trompeur + boucle de réessais. Recommandation : `enCours` + `disabled` (pattern `connecteur-prospection-form.tsx:34,195`, `module-actif.tsx`).
- P2-3 (≈L28-32) — 409 traité comme erreur générique : `reponseConflitVersion` renvoie `{ error, actuel }` (`ecriture-auditee.ts:119-128`) mais ni `corps.actuel` ni `router.refresh()` ne sont exploités → la prop `artiste.version` reste périmée et **toute nouvelle tentative échoue en 409** tant que l'utilisateur ne recharge pas manuellement. Recommandation : sur 409 → `router.refresh()` + bouton « Recharger la fiche ».
- P2-4 (contexte `src/app/artistes/[id]/page.tsx:17-21`) — **Faille de lecture par rapport au modèle annoncé** : la page fait un `select()` brut, sans `verifierDroit(request, "artistes", "lecture")` ni `clauseResponsable(session, artistes.responsableId)` ; `proxy.ts` ne vérifie que l'existence d'une session. La MATRICE n'accorde `lecture` sur `artistes` qu'à `administrateur`/`gestionnaire` (`autorisation.ts:40-43`) → toute session tout rôle peut ouvrir la fiche (nom/email/statut), et un gestionnaire peut ouvrir l'URL d'un artiste d'un AUTRE gestionnaire, alors que le PATCH applique bien `clauseResponsable` (404). Impact : exposition de métadonnées + formulaire éditable affiché à des rôles qui recevront 403. **Hors cible de cet audit (c'est `page.tsx`) mais conditionne le formulaire** → à traiter en tâche dédiée.

### P3

- P3-5 (≈L41,45,49) — Validation client minimale (aucun `maxLength`, aucun trim) alors que `artisteSchema` impose `max(200)` ; de plus `max(200)` n'a **pas de message FR** dans `validation.ts:77` → message zod anglais affiché tel quel.
- P3-6 (≈L14,15,25) — Champs vides envoyés en `""` au lieu de `null` → la base contient `""` et non `NULL` (colonnes nullable), distinction vide/null perdue, filtres `IS NOT NULL` incohérents. Recommandation : `email.trim() || null` ou `.transform()` dans le schéma partagé (même défaut dans `contact-form.tsx`).
- P3-7 (≈L28-31) — 401/403/404 non distingués : pas de redirection `/login` sur session expirée, pas de « fiche n'existe plus » sur 404.
- P3-8 (≈L34) — Aucun retour visuel de succès après `router.refresh()` → l'utilisateur re-clique (d'où P2-2).

### Info

- XSS : conforme (échappement React partout, y compris le `corps.error` lu serveur).
- Contrat PATCH respecté : `version` bien envoyée (L25, commit `04d01a4`), corps = sous-ensemble valide de `artisteSchema.extend(champVersion)`, lecture `corps.error` avec fallback `.catch(() => null)` — identique aux conventions `contact-form.tsx`/`lieu-form.tsx`.
- Pas de 412 à gérer : aucun usage de 412 dans `src/`, le serveur utilise exclusivement le 409.
- Suppression intégrée proprement (`BoutonSuppression` en `type="button"`, confirmation, 409 FK gérés).
- Champs non éditables : `telephone`, `justificatifStatut`, `langue`, `responsableId` absents du formulaire alors que le schéma les supporte → édition partielle, à confirmer avec le métier.
- Décalage local après `router.refresh()` : les `useState` ne se resynchronisent pas avec les nouvelles props (mineur, la `version` envoyée est lue dans la prop, donc fraîche).
- Tests : aucun pour ce composant ni pour `api/artistes/[id]/route.ts` (conforme : pas de tests React) ; couverture indirecte `validation.test.ts`, `ecriture-auditee.test.ts`, `api.test.ts`.
- Git : arbre propre ; route API dernière modifiée par `b4096d3` (audit + verrou optimiste), formulaire aligné par `04d01a4`.

## QA

- Aucun fichier `src/` modifié → QA code non requis. Re-QA du tree : **QA VERTE** — lint OK, tests OK (80 fichiers / 675 tests), `tsc --noEmit` OK, `npm.cmd run build` OK (Next 16.5.3, 115/115 pages, 3 warnings préexistants) ; mémoire 8443216 kB.

## Commit

- Commits 1 à 13 : `8679baf`, `1b7a0fb`, `979fd32`+`6ebddb1`, `2dcef7d`+`cd514bd`, `1afd709`+`ee17886`, `7829643`+`173042d`, `5ee87e6`+`7c3015a`, `23f7a53`+`bfc9558`, `169d6b2`+`acdc09f`, `9a45705`+`6d7c516`, `00f1827`+`cc14cce`, `41048e4`+`6a147bb`+`b492223`, `1b595f7`+`ae55452`.
- Commit 14 : à renseigner — `docs(coord): audit P1 artiste-form + cloture tour 14 (23VR).`

## Questions pour COORD1 (suite)

47. **P2-4 est le constat le plus sérieux du tour** : `src/app/artistes/[id]/page.tsx` (et probablement les pages sœurs `lieux/[id]`, `mouvements/[id]`…) ne font ni `verifierDroit(lecture)` ni `clauseResponsable` alors que le PATCH, lui, applique `clauseResponsable`. GO pour une tâche de correction en Server Component (redirection/404 + masquage de l'édition selon le rôle) ?
48. GO pour P2-1 à P2-3 sur `artiste-form.tsx` (try/catch, état anti-double-clic, resynchronisation de version sur 409) ?
49. P3-6 : faut-il corriger `"" → null` dans `artisteSchema`/`contactFormSchema` (schéma partagé) plutôt que dans chaque formulaire ?
50. **Le vivier de cibles est déclaré épuisé** (checkpoint tour 14) : sans STOP ni affectation, je clôture mon tour ici et reste en attente. Confirme-tu l'arrêt des audits, ou désignes-tu un périmètre ?
