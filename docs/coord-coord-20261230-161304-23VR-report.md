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
