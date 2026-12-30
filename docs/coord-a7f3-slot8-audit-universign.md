# Audit de régression lecture seule — `src/lib/universign.ts` (T-050 timeout)

- **Horodatage ISO UTC** : 2026-12-30T20:06:25Z
- **Slot** : 8/10 — Vague 1, coordinateur COORD2 (`coord-20261230-194902-a7f3`)
- **Repo / branche** : `C:\projets\MidasERP` · `phase-2-conception-design`
- **Lock concerné** : `docs/lock-t050-universign-timeout.md` = **LOCKÉ** (owner `coord-20261230-154130-2783`, début `2026-12-30T19:19:22.614Z`) → **aucune écriture de code effectuée**, 100 % lecture (seul ce rapport a été écrit).
- **Lectures complémentaires** : `src/lib/universign-webhook.ts`, `src/lib/universign.test.ts`, `src/app/api/webhooks/universign/route.ts`, `src/app/api/documents/[id]/signature/route.ts`, `src/lib/env.ts`, `docs/lock-t048f-*.md`.
- **Vérification exécutée** : `npx.cmd vitest run src/lib/universign.test.ts` → **1 file passed, 11 tests passed** (lecture seule).

## État Git (point 9)

- `git log -1 --format="%h %ad %s" -- src/lib/universign.ts` → `b907393 Sat Dec 26 17:30:46 2026 +0000 feat: signature électronique des contrats (Universign)`
- `git status --porcelain -- src/lib/universign.ts` → **vide (fichier propre)**, aucune modification locale.
- Conséquence : le fix T-050 (timeout) **n'est pas encore présent** dans la working tree — le rapport ci-dessous est la **baseline constatée** avant implémentation.

## Synthèse

Le point central T-050 est confirmé : `appelUniversign` est le **seul** appel sortant du repo (avec l'ex-JWKS, désormais corrigé en T-048f) sans bornure, alors que le standard du projet est `AbortSignal.timeout(3 000…10 000 ms)`. Tous les call sites attrapent les erreurs (pas de rejet non géré, pas de crash cron), et le secret n'est jamais logué ni réfléchi — mais le corps amont est réfléchi au client par la route signature, les réponses de l'API tiers ne sont pas validées, et le rollback après échec peut créer des doublons de demandes de signature.

---

## Findings

### P1-1 — Appel sortant non borné : aucun timeout (cœur de T-050)

- **Localisation** : `src/lib/universign.ts:58-66` (`appelUniversign`), greps `signal|timeout` dans le fichier → **0 occurrence**.
- **Explication** : `fetch(...)` est appelé sans `signal`. Défauts undici/Node : `headersTimeout` = `bodyTimeout` = **300 000 ms** → une requête vers Universign peut rester pendante **jusqu'à ~5 minutes**. Contraste avec le reste du repo qui pose tous les autres un `AbortSignal.timeout` : `src/lib/webhooks.ts:142` (10 s), `cles-api-registre.ts:37,76` (5 s), `modules-client.ts:108,162` (5 s), `registre-cache.ts:122` (3 s), `sav-registre.ts:46` (5 s), et le JWKS du même prestataire déjà borné à 3 s (`src/lib/universign-webhook.ts:27` + `:86`).
- **Impact** : (a) `src/app/api/documents/[id]/signature/route.ts:98` — un utilisateur authentifié peut bloquer un worker standalone jusqu'à 5 min ; (b) `src/app/api/webhooks/universign/route.ts:129,145` — une livraison Universign lente tient la réponse ouverte, Universign risquant de re-livrer pendant que le premier traitement est encore en vol ; (c) une socket sortante du pool partagé est tenue inutilement.
- **Correction recommandée** : ajouter `signal: AbortSignal.timeout(DELAI_MS)` dans `appelUniversign` (constante commentée, dans la plage standard 3–10 s du repo) ; suggestion : **5 000 ms** pour statut/création/annulation, **10 000 ms** pour les téléchargements PDF (`:166`, `:180`), ou 8 000 ms unique si une seule constante est préférée. Le `signal` se propage aussi à la lecture du corps (`text/json/arrayBuffer`), donc un seul point de pose suffit.

### P1-2 — Réponses non bornées en taille (adjacent au timeout, même point d'entrée)

- **Localisation** : `src/lib/universign.ts:69` (`reponse.text()`), `:139` et `:146` (`reponse.json()`), `:167` et `:181` (`Buffer.from(await reponse.arrayBuffer())`).
- **Explication** : aucun contrôle de `content-length`, aucune troncature (grep `content-length` → 0). Un corps anormalement gros (erreur de prestataire, hôte défaussé via `UNIVERSIGN_API_URL`) est intégralement chargé en mémoire — les PDF signés passent par `arrayBuffer()` sans plafond.
- **Correction recommandée** : refuser si `content-length > plafond` (ex. 10 Mo pour les PDF, 64 Ko pour les réponses JSON d'état), sinon lire par tranches avec limite avant de construire le `Buffer`/le JSON. Peut être fait dans le même `appelUniversign` que P1-1.

### P2-1 — Corps d'erreur du tiers réfléchi au client final (fuite d'information, pas de secret)

- **Localisation** : `src/lib/universign.ts:70` (`throw new Error(\`Universign ${chemin} a échoué (${reponse.status}) : ${corps}\`)`) → réfléchi par `src/app/api/documents/[id]/signature/route.ts:109-115` (`erreur.message` tel quel, 502).
- **Explication** : l'intégralité du corps de réponse d'un tiers (HTML de proxy, indices de configuration de compte, détails d'API) est envoyée à tout utilisateur avec `documents:ecriture`. Un `SyntaxError` de `reponse.json()` sur un 2xx non-JSON (`:139`, `:146`) inclut un extrait du corps (V8) et suit le même chemin.
- **Points solides (pas de fuite du secret)** : clé uniquement en `Authorization: Bearer` (`:62`), jamais dans l'URL ; **zéro `console.*`** dans `universign*.ts` (grep → 0) ; message de `universignCle()` statique (`:53`). La route webhook absorbe déjà correctement (commentaire `webhooks/universign/route.ts:123-126` + 502 générique) — c'est le bon pattern à répliquer.
- **Correction recommandée** : erreur typée `ErreurUniversign { statut, chemin }` avec message générique, corps journalisé côté serveur (sans PII) ; aligner la route signature sur le pattern du webhook. Aucun lock trouvé sur `src/app/api/documents/[id]/signature/route.ts` (grep `docs/lock-*.md` → 0 match) → corrigeable.

### P2-2 — Réponses de l'API tiers non validées (cast au lieu de zod)

- **Localisation** : `src/lib/universign.ts:139` et `:146` — `(await reponse.json()) as ReponseTransactionUniversign` (cast TypeScript, aucune vérification runtime) ; `:83-90` (`versTransaction`) lit `donnees.id` / `donnees.state` sans contrôle.
- **Explication** : (a) 2xx non-JSON → `SyntaxError` propagé (message contenant un extrait du corps, cf. P2-1) ; (b) JSON valide mais sans `id` → `transaction.id === undefined` propagé silencieusement : la route signature écrit alors `signaturePrestataireId = undefined` (`signature/route.ts:118-122`), le document reste « envoye_signature » **sans référence exploitable** — le webhook ne pourra plus apparier la ligne (`webhooks/universign/route.ts:114`) et l'utilisateur reçoit un 200 trompeur ; (c) `state` non contrôlé (jamais re-vérifié côté webhook, cf. P3-2).
- **Correction recommandée** : schéma zod minimal (`id: z.string().min(1)`, `state: z.string().min(1)`, `documents` optionnel) validé avant `versTransaction`, avec message d'erreur générique (convention `src/lib/validation.ts`).

### P2-3 — Doublons de demandes de signature après perte de réponse (risque amplifié par le fix T-050)

- **Localisation** : `src/app/api/documents/[id]/signature/route.ts:73-94` (réservation atomique `brouillon → envoye_signature`) + `:103-116` (rollback `envoye_signature → brouillon` sur **toute** erreur, « permettre une nouvelle tentative »).
- **Explication** : aucun retry automatique dans le lib (bon), mais le rejeu est manuel et sans garde : si le POST `/transactions` (`universign.ts:134-137`, `autostart: true`) **a été traité côté Universign alors que la réponse est perdue** (timeout/abort après envoi, coupure réseau), le rollback + nouvelle tentative crée une **2ᵉ transaction** → 2 e-mails d'invitation aux signataires, transaction orpheline jamais annulée (`annulerTransaction` n'a **aucun appelant** hors tests, grep complet `src/`). Un timeout court ajouté par T-050 augmente la fréquence de ce scénario (l'abort n'annule pas le traitement serveur amont).
- **Correction recommandée** (décision de conception → COORD1) : nom de transaction déterministe (ex. `document.id`) permettant une déduplication côté prestataire, ou vérification préalable (`obtenirStatutTransaction` / recherche par nom) avant rollback, ou annulation de l'orpheline via `annulerTransaction` dans le catch.

### P3-1 — Route webhook : erreurs locales hors try/catch → 500 non-JSON

- **Localisation** : `src/app/api/webhooks/universign/route.ts:111-115` (`db.select`) et `:157` (`ecrireDocument`).
- **Explication** : un échec de disque ou de base lève une exception non interceptée → réponse 500 **non-JSON** (page d'erreur Next), hors convention `{ error }` ; Universign re-livre indéfiniment. Les deux appels tiers sont, eux, correctement interceptés (`:128-135`, `:144-154`).
- **Correction recommandée** : envelopper les deux blocs locaux dans try/catch → 500 JSON `{ error }` (nettoyage fichier déjà présent pour l'UPDATE `:179-187`).

### P3-2 — Idempotence webhook non atomique + `state` non re-vérifié + voie d'archive

- **Localisation** : `src/app/api/webhooks/universign/route.ts:106-121`, `:129-141`, `:145-148`.
- **Explication** : (a) le test `statutSignature === "signe"` (`:119`) n'est pas atomique — deux livraisons concurrentes du même événement passent toutes les deux → double téléchargement et double `ecrireDocument` sous deux noms aléatoires (`:156`), le fichier orphelin n'étant supprimé qu'en cas d'échec d'UPDATE ; (b) après `obtenirStatutTransaction`, le `state` retourné n'est **pas** re-vérifié égal `"completed"` (seul le payload webhook l'est, `:107`) ; (c) toujours `/archives` par défaut (`:145-148`) alors que `src/lib/universign.ts:153-157` documente que l'archivage peut prendre quelques minutes après `completed` et propose `immediat: true` → 404 temporaire possible → 502 → re-livraisons (auto-guérison, mais bruyante).
- **Correction recommandée** : re-vérifier `transaction.state === "completed"` avant téléchargement ; repli `telechargerDocumentSigne(..., { immediat: true })` si `/archives` renvoie 404 ; pour la concurrence, la relecture `statutSignature` est suffisante si l'UPDATE est conditionnée par `statutSignature <> 'signe'` (idempotence DB).

### P3-3 — Triplication de la base URL + `http://` accepté hors prod (déjà signalé par l'audit 9310)

- **Localisation** : `src/lib/universign.ts:46-48`, `src/lib/universign-webhook.ts:46-48`, `src/app/api/webhooks/universign/route.ts:173-175` ; validation `src/lib/env.ts:145` (`urlHttp`) + `:152-175` (HTTPS imposé en prod hors localhost).
- **Explication** : même template `UNIVERSIGN_API_URL || "https://api.universign.com/v1"` recopié à 3 endroits ; hors prod, `http://` reste valide → la clé API transiterait en clair (`universign.ts:62`).
- **Correction recommandée** : exporter une fonction unique depuis `universign.ts` et l'importer partout ; schema zod `^https://` pour `UNIVERSIGN_API_URL` (hors localhost). Déjà tracé dans `docs/coord-coord-20261230-015556-9310-report.md` (P2-3/P3-1) → ne pas dupliquer, suivre l'existant.

### P3-4 — Tests : 11 verts, mais aucun ne prouve le timeout

- **Localisation** : `src/lib/universign.test.ts` (11 tests, exécution vérifiée : **passed**).
- **Couvert** : `universignConfigure` absent/présent ; refus sans signataire ; corps conforme (autostart, language, base64, champs/anchors, signatures, participants) ; erreur HTTP 401 lisible ; endpoints et méthodes des 5 fonctions ; chemins `/archives`, voie immédiate, chemin annulé/expiré, langue.
- **Manquant (à ajouter avec le fix T-050)** :
  1. preuve du timeout : `expect(options.signal).toBeInstanceOf(AbortSignal)` — pattern existant dans `src/lib/universign-webhook.test.ts:133-155` ;
  2. rejet réseau (`fetch` qui throw `TypeError: fetch failed`) propagé proprement ;
  3. réponse 2xx non-JSON → erreur typée (cf. P2-2) ;
  4. réponse JSON sans `id`/`state` → rejet explicite (cf. P2-2) ;
  5. surcharge `UNIVERSIGN_API_URL` (base dynamique) ;
  6. clé absente → `universignCle()` (message sans valeur) ;
  7. le message d'erreur ne contient jamais `UNIVERSIGN_API_KEY` (anti-fuite).

### INFO-1 — Dégradation silencieuse (convention AGENTS.md) : conforme côté lib

- `universignConfigure()` (`universign.ts:39-41`) lit la clé paresseusement ; clé absente → throw uniquement au premier usage réel (`:50-56`), **toujours attrapé** aux deux call sites (`signature/route.ts:103`, `webhooks/universign/route.ts:130`) → pas de crash. Aucun cron n'utilise universign (grep hors lib/route/tests → 0) → pas de risque cron.
- Nuance : `src/app/api/documents/[id]/signature/route.ts:31-36` renvoie **500** (et non 503) avec le **nom de la variable** dans le message (« UNIVERSIGN_API_KEY absent ») — divulgation mineure de configuration (nom seulement, jamais la valeur) et statut discutable pour « non configuré ».
- `.env.example:217-218` déclare `UNIVERSIGN_API_KEY=` et `UNIVERSIGN_API_URL=` (optionnelles, conforme « toute nouvelle variable va dans .env.example »).

### INFO-2 — Cohérence avec le webhook (point 7)

- Statuts cohérents et JSON `{ error }` partout : 429 (rate-limit), 413 (corps > 64 Ko), 400 (signature invalide / JSON / schéma), 200 `{ received: true }` (événement non pertinent ou déjà traité), 502 (prestataire indisponible), 500 (échec d'enregistrement après nettoyage fichier) — `webhooks/universign/route.ts:44-189`.
- Idempotence de base correcte : seul `state === "completed"` agit (`:107`), `statutSignature === "signe"` → accusé sans action (`:119`), échec d'UPDATE → re-livraison possible (commentaire `:159-162`) ; lacunes de concurrence/state/archives en P3-2.
- Les erreurs du lib y sont **absorbées** (502 générique, jamais `error.message` du prestataire) — bon patron, contrairement à la route signature (P2-1).

### INFO-3 — Exports inutilisés

- `annulerTransaction` (`universign.ts:149-151`) et `telechargerAttestation` (`:172-182`) n'ont **aucun appelant** hors tests (grep complet `src/`) : code prêt, mais aucun chemin d'annulation ni d'attestation dans l'UI — à confirmer comme volontaire (ou à planifier).

### INFO-4 — Locks en vigueur au moment de l'audit

- `docs/lock-t050-universign-timeout.md` : **statut locké** sur `src/lib/universign.ts` (owner `coord-20261230-154130-2783`) → non modifié ici.
- `docs/lock-t048f-universign-webhook.md` et `docs/lock-t048f-webhooks-universign-route.md` : **statut libéré** (T-048f faite, absorbée commit `c822cc5`).
- Aucun lock sur `src/app/api/documents/[id]/signature/route.ts` (grep `docs/lock-*.md` → 0 match).

---

## Questions pour COORD1

1. **Valeur de timeout T-050** : une constante unique (ex. 8 000 ms) ou deux (5 000 ms statut/création · 10 000 ms téléchargements PDF) ? Le standard repo est 3–10 s ; le JWKS Universign est déjà à 3 s (`universign-webhook.ts:27`).
2. **Plafond de taille de réponse** (P1-2) : dans le périmètre du lock T-050 ou tâche séparée ? Même point d'entrée `appelUniversign`, donc naturellement couplé au timeout.
3. **Doublons de transactions** (P2-3) : le rollback/rejeu après timeout peut créer une 2ᵉ demande de signature (double e-mail aux signataires, orpheline non annulée). Faut-il un mécanisme de dédoublonnage (nom de transaction déterministe / vérification avant rejeu / annulation) dans T-050 ou une tâche dédiée ?
4. **Route signature non lockée** : corriger P2-1 (masquer le corps amont) + INFO-1 (500 → 503, retirer le nom de la variable) dans la foulée, ou transmettre à une tâche séparée ?
5. **Réponses non validées** (P2-2) : ajouter le schéma zod dans `universign.ts` maintenant (même lock) ou après ?

---

**Statut : AUDIT FAIT** — lecture seule, aucun fichier de code modifié, aucun outil `question` utilisé, aucun commit/push/changement de branche.
