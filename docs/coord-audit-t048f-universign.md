# Rapport d'audit — T-048f (webhook Universign, module de vérification)

- Tâche : T-048f — audit P1 **lecture seule**, périmètre restreint (arbitrage COORD1)
- Auditeur : sous-agent audit (vague 4/7), branche `phase-2-conception-design`
- Date : 2026-12-30
- Écritures : **ce fichier uniquement** (`docs/coord-audit-t048f-universign.md`). Aucun fichier `src/**` modifié, **aucun commit**, aucun lint/build/test lancé, bus (tasks/registry/log/locks) intact.

---

## 0. Délimitation du périmètre (signalée comme demandé)

Le périmètre autorisé n°2 (`src/app/api/webhooks/universign/route.ts`) est **EXCLU** : deux locks `statut : locké` le couvrent déjà.

Preuves :

> `docs/lock-t048f-webhooks-universign-route.md:5` — `fichier cible : src/app/api/webhooks/universign/route.ts`
> `docs/lock-t048f-webhooks-universign-route.md:7` — `statut : locké`

> `docs/lock-t048f-universign-webhook.md:6` — `cibles (fichiers seuls, modification autorisée) : src/app/api/webhooks/universign/route.ts … rate-limit estLimite clé IP (429), request.text() borné …`
> `docs/lock-t048f-universign-webhook.md:12` — `statut : locké`

Conséquence : **audit de `src/lib/universign-webhook.ts` seul** (135 lignes). Tous les constats qui dépendent de la route (anti-rejeu/idempotence, conversion des erreurs en JSON, rate-limit IP, bornure du corps, `verifierDroit`/route publique) sont signalés comme **non vérifiables ici** et reportés en questions COORD1.

Remarque de contexte : `src/lib/universign-webhook.ts` est lui-même la cible d'un lock actif (`docs/lock-t048f-universign-webhook.md:7`, owner `coord-20261230-015321-2983`) — travail correctif potentiellement en cours en parallèle (snapshot en lecture seule, risque de collision cf. §5).

---

## 1. FAITS

1. **Architecture de vérification asymétrique** : pas de secret partagé — le module récupère la clé publique RSA du prestataire via JWKS (`src/lib/universign-webhook.ts:50-90`) et vérifie un JWS détaché PS256 sur `header + corps brut` (`:121-131`). Le contrôle « secret partagé / comparaison constant-time » de la consigne est donc **non applicable au sens strict** : `crypto.verify` (RSA-PSS) est constant-time par construction (`:126-131`).
2. **Rejet sans signature** : `if (!enteteJws) return false;` (`:99`), plus rejet des formes sans segments valides (`:106`).
3. **Validation zod de l'en-tête AVANT tout appel réseau** (`:37-40`, `:117-118`) : `alg` épinglé à `PS256` littéral, `kid` requis non vide. Prouvé par test : `expect(fetchMock).not.toHaveBeenCalled()` (`src/lib/universign-webhook.test.ts:64`).
4. **Borne de timeout sur le fetch JWKS** : `AbortSignal.timeout(3000)` (`:27`, `:54`). Borne de taille JWKS : `content-length` déclaré (`:68-71`) + taille réelle après lecture (`:72-75`), 64 Ko (`:32`).
5. **Aucune rétropropagation du prestataire** : messages d'erreur génériques côté serveur (`:60`, `:65`, `:70`, `:74`, `:83`, `:87`), corps de réponse jamais lu en cas d'échec HTTP (`:62-66`).
6. **Aucun `console.*` ni log dans le module** → pas d'injection de journal possible depuis ce fichier.
7. **Pas d'anti-rejeu dans le module** : aucun timestamp, nonce, `iat` ni fenêtre de validité n'est lu ni vérifié (parcours complet `:95-135`).
8. **Pas de cache JWKS** : `obtenirClePublique` fait un `fetch` réseau **à chaque vérification** (`:53`), aucun état de module, aucun TTL.
9. **Tests colocalisés** : `src/lib/universign-webhook.test.ts` — 11 tests (lignes 49, 53, 57, 67, 78, 89, 103, 120, 140, 163, 179) couvrant rejet sans en-tête, en-tête malformé, `alg ≠ PS256` sans appel réseau, signature valide, corps falsifié, kid introuvable, timeout, HTTP 500 sans corps du prestataire, `content-length` hors borne, JSON invalide.
10. **Périmètre « logique métier » (transitions d'état de signature, montants, dates, idempotence) absent de ce fichier** : le module est une pure fonction de vérification de signature ; toute la logique métier est dans la route (exclue, verrouillée).

---

## 2. CONSTATS

### P1 — Constats bloquants

**P1-A — Aucun mécanisme anti-rejeu dans le module (contrôle de consigne non couvert).**

- Ligne exacte : `src/lib/universign-webhook.ts:37-40` (schéma d'en-tête limité à `alg`+`kid`) et parcours complet `:95-135` sans aucun contrôle temporel ni de nonce.
- Une requête capturée (logs, proxy, MITM) peut être rejouée indéfiniment : la signature reste valide sur le même corps. Aucune fenêtre de validité, aucune déduplication.
- Le schéma zod non strict ignore silencieusement un éventuel `iat`/`nonce` fourni par le prestataire (champs inconnus stripés, pas rejetés) — donc même si Universign embarque un horodatage, le module ne le voit pas.
- Atténuation partielle possible côté route (idempotence par `transactionId`, dédup) : **non vérifiable dans mon périmètre** (route verrouillée) → voir Q1.

**P1-B — Contrôle « source » non renforcé côté module (URL sortante pilotée par env, sans validation).**

- Ligne exacte : `src/lib/universign-webhook.ts:46-48` (`process.env.UNIVERSIGN_API_URL || "https://api.universign.com/v1"`), consommé au `:53`.
- Aucune validation de schéma (`https`) ni de domaine autorisé : une valeur d'env erronée (`http://…`, hôte arbitraire) redirige le fetch de clés. Env serveur de confiance → exploitabilité faible, mais c'est bien le seul « contrôle de source » que ce fichier puisse exercer et il est absent.
- Classé P1 par rapport à la consigne (« contrôle de la source » listé en P1) ; risque réel plafonné par la confiance dans l'env → correctif bon marché attendu.

### P2 — Constats importants

**P2-A — Entrées du JWKS non validées → `TypeError`/erreur interne non interceptée qui sort du module.**

- Lignes exactes : `src/lib/universign-webhook.ts:78-84` (try ne couvre que `JSON.parse` + `Array.isArray`) puis `:85` `keys.find((cle) => cle.kid === kid)` **hors try** et `:89` `createPublicKey({ key: jwk, format: "jwk" })` **hors try/catch**.
- Preuve : `:81` `keys = donnees.keys as JwkRsa[];` — simple cast, aucune validation par élément. Avec `{"keys":[null]}`, `null.kid` lève `TypeError: Cannot read properties of null (reading 'kid')` (message interne Node) qui se propage. De même un `jwk` correspondant au `kid` mais structurellement invalide fait échouer `createPublicKey` avec un message interne (`Invalid JWK…`).
- Seul le bloc de vérification final est protégé (`:125-134` try/catch → `false`). Les messages internes sortent du module ; c'est la route qui doit les convertir en JSON — **conversion non vérifiable ici** (route verrouillée) → risque de fuite interne si elle réfléchit `error.message`.

**P2-B — Pas de cache JWKS : un appel sortant par requête anonyme syntaxiquement valide ; cible du lock T-048f non implémentée.**

- Lignes exactes : `src/lib/universign-webhook.ts:50-56` (fetch à chaque appel), `:120` (`await obtenirClePublique(...)` avant toute vérification).
- Le lock en vigueur liste explicitement cette cible : `docs/lock-t048f-universign-webhook.md:7` — `… cache JWKS différé (TTL) ; aucune rétropropagation du message d'erreur du prestataire`. Or le fichier **ne contient aucun état de cache** (constat §1.8) : le fix P1-C13 est donc **partiel** (timeout ✓ `:54`, borne taille ✓ `:68-75`, zod en-tête ✓ `:37-40`, rétropropagation ✗ corrigée, cache ✗ absent).
- Impact : chaque en-tête forgé mais syntaxiquement valide déclenche une connexion sortante (bornée à 3 s, `:27`) vers le prestataire — amplification de charge sortante + dépendance au rate-limit IP de la route (lui aussi verrouillé, non vérifiable ici). Sans cache, la rotation des clés est immédiate (seul avantage sécurité).

**P2-C — Bornure du corps déléguée, non prouvée ici.**

- Ligne exacte : `src/lib/universign-webhook.ts:121-123` — le module encode `corpsBrut` en mémoire (`Buffer.from(corpsBrut, "utf8")`) sans aucune borne ; la bornure `request.text()` est déclarée hors périmètre (`docs/lock-t048f-universign-webhook.md:6`, route). Dépendance à confirmer auprès du propriétaire du lock (Q2).

### P3 — Constats mineurs / conformité

**P3-A — `kid` attaquant répercuté dans le message d'erreur.**

- Ligne exacte : `src/lib/universign-webhook.ts:87` — ``throw new Error(`Clé JWKS introuvable pour kid=${kid}`)``. Le `kid` est issu de l'en-tête fourni par l'appelant (zod n'exige que `min(1)`, `:39` → peut contenir `\n`, caractères de contrôle). Si la route réfléchit `error.message` ou le journalise brut : entrée réfléchie / injection de log. Non vérifiable ici.

**P3-B — Schéma d'en-tête non strict : `crit`, `b64`, `typ` ignorés sans rejet (RFC 7515 §4.1.11).**

- Ligne exacte : `src/lib/universign-webhook.ts:37-40` — `z.object(...)` sans `.strict()` ni gestion de `crit`. Conformité uniquement : la signature est recomposée par le module (`:121-123`), aucun chemin d'exploitation (l'attaquant ne peut pas produire de signature valide).

**P3-C — Borne JWKS post-hoc : lecture intégrale avant contrôle.**

- Lignes exactes : `src/lib/universign-webhook.ts:72-75` — `await reponse.text()` alloue le corps entier **avant** la vérification `:73` ; seule la variante `content-length` (`:68-71`) protège en amont, et il peut être absent (chunked). URL de confiance (cf. P1-B) → exploitabilité faible.

**P3-D — Tolérance de forme du JWS.**

- Ligne exacte : `src/lib/universign-webhook.ts:103-106` — `parties.length < 2` accepte 2 segments (`h.s`) et au-delà de 3 (`a.b.c.d`) ; seule `parties[0]`/dernier servent. Sans impact sécurité (données signées recomposées), mais divergence avec la forme RFC (2 ou 3 segments).

---

## 3. PREUVES (citations)

Anti-rejeu absent (P1-A) — en-tête limité à deux clés :

```
37: const enteteJwsSchema = z.object({
38:   alg: z.literal("PS256"),
39:   kid: z.string().min(1),
40: });
```

Rejet sans signature + vérification (contrôles satisfaits) :

```
99:   if (!enteteJws) return false;
...
117:   const entete = enteteJwsSchema.safeParse(brut);
118:   if (!entete.success) return false;
...
126:     return verifierSignatureCrypto(
127:       "sha256",
128:       donneesSignees,
129:       { key: clePublique, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
130:       Buffer.from(signatureEncodee, "base64url"),
131:     );
```

Fetch JWKS borné mais non caché (P2-B), appel avant vérification :

```
53:     reponse = await fetch(`${universignBase()}/webhooks/jwks.json`, {
54:       signal: AbortSignal.timeout(DELAI_JWKS_MS),
...
120:   const clePublique = await obtenirClePublique(entete.data.kid);
```

Zones non protégées du try (P2-A) :

```
78:   try {
79:     const donnees = JSON.parse(texte) as { keys?: unknown };
80:     if (!Array.isArray(donnees.keys)) throw new Error("format");
81:     keys = donnees.keys as JwkRsa[];
82:   } catch {
83:     throw new Error("Document JWKS Universign invalide");
84:   }
85:   const jwk = keys.find((cle) => cle.kid === kid);   // hors try
...
89:   return createPublicKey({ key: jwk, format: "jwk" }); // hors try/catch
```

`kid` répercuté (P3-A) :

```
87:     throw new Error(`Clé JWKS introuvable pour kid=${kid}`);
```

URL sortante pilotée par env, sans validation (P1-B) :

```
46: function universignBase(): string {
47:   return process.env.UNIVERSIGN_API_URL || "https://api.universign.com/v1";
48: }
```

Lock couvrant la route (exclusion du périmètre, §0) :

```
docs/lock-t048f-webhooks-universign-route.md:7   statut : locké
docs/lock-t048f-universign-webhook.md:6          cibles : … src/app/api/webhooks/universign/route.ts …
docs/lock-t048f-universign-webhook.md:12         statut : locké
```

Cible « cache JWKS TTL » du lock absente du code (P2-B) :

```
docs/lock-t048f-universign-webhook.md:7   … validation zod de l'en-tête JWS, cache JWKS différé (TTL) …
```

---

## 4. AUCUN COMMIT / état de la working tree

- Aucun fichier `src/**` modifié ; seule création : `docs/coord-audit-t048f-universign.md`.
- Aucun `git commit`, aucun `lint`/`build`/`test` lancé, aucun fichier du bus (tasks/registry/log/locks) touché.
- Audit en lecture seule sur un snapshot : le lock concurrent `lock-t048f-universign-webhook.md` indique un travail correctif potentiellement actif sur ce même fichier — l'état réel du code peut avoir bougé après ce rapport.

---

## 5. RISQUES

1. **Rejeu de webhook (P1-A)** : un webhook valide capturé peut être rejoué à volonté tant que la route n'a ni fenêtre de temps ni déduplication — conséquence métier selon ce que la route fait (changement d'état de signature, émission de billets… hors périmètre).
2. **Amplification sortante (P2-B)** : sans cache JWKS, chaque requête anonyme syntaxiquement valide = 1 connexion sortante vers le prestataire ; si le rate-limit IP de la route est absent ou inefficacte (non vérifiable ici), déni de service sortant + pression sur le prestataire.
3. **Fuite d'erreur interne (P2-A, P3-A)** : messages `TypeError` Node ou `kid` attaquant susceptibles d'être réfléchis/journalisés par la route.
4. **Collision de locks (process)** : deux locks actifs sur les mêmes fichiers (celui-ci + `lock-t048f-universign-webhook.md`) — tout correctif supplémentaire doit être arbitré par COORD1 avant lancement (règle R1/R4).

---

## 6. PROCHAINE ACTION

**GO correctif nécessaire : OUI — mais conditionné à l'arbitrage COORD1 sur le périmètre (voir §7).**

- Correctifs dans `src/lib/universign-webhook.ts` (priorité) :
  1. P2-A : englober `:85` et `:89` dans un try/catch → message générique type « JWKS invalide » ;
  2. P2-B : implémenter la cible déjà lockée « cache JWKS différé (TTL) » (ex. 5 min, map `kid`→clé) ;
  3. P1-B + P3-C : valider `UNIVERSIGN_API_URL` (https + hôte attendu) et border la lecture du JWKS par flux (ou exiger `content-length`) ;
  4. P3-A : ne pas répercuter le `kid` cru dans le message (ou le neutraliser) ;
  5. P3-B : `z.strict()` sur l'en-tête JWS.
- P1-A (anti-rejeu) : **ne peut pas être traité dans ce module seul** — décision d'architecture requise (horodatage vérifié ici vs idempotence côté route) → Q1.
- Toute mise en œuvre doit attendre la réponse de COORD1 (locks concurrents, aucun lancement unilatéral).

---

## 7. QUESTIONS POUR COORD1

1. **Q1 — Anti-rejeu (P1-A)** : la route étant verrouillée par deux locks `statut : locké`, ai-je le feu vert pour transmettre au propriétaire du lock (`coord-20261230-015321-2983`) la vérification de l'idempotence/fenêtre temporelle côté route ? Sinon, qui valide ce contrôle P1 ?
2. **Q2 — Fix partiel (P2-B)** : le lock `lock-t048f-universign-webhook.md:7` liste « cache JWKS différé (TTL) » comme cible alors qu'il est absent du code : fix en cours chez l'owner, ou GO pour que je le fasse traiter en séquence (après son lock, jamais en parallèle) ?
3. **Q3 — Périmètre « logique métier »** : transitions d'état de signature, montants/dates et idempotence sont hors de `src/lib/universign-webhook.ts` — confirmer qu'un audit dédié de `route.ts` est prévu malgré le lock, ou que le propriétaire du lock fournit sa propre preuve ?
4. **Q4 — P1-B** : la validation stricte de `UNIVERSIGN_API_URL` (https + domaine) est-elle dans la continuité du lock en cours ou une nouvelle tâche à tracker ?
5. **Q5 — Conventions API** : le contrôle `verifierDroit` / `verifierDroitApiPublique` de la consigne porte sur la route (exclue ici) — confirmer qu'il est couvert par l'audit du lock `t048f-webhooks-universign-route`.
