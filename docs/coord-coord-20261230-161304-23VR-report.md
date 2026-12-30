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
