# Audit P1 LECTURE SEULE — famille `src/app/api/chatter/**` (2026-12-30) — **AUDIT LIVRÉ (rattrapage essai 2)**

- **Agent** : subagent reconnaissance (COORD1, rattrapage) — 0 fichier `src/` modifié, 0 lock posé ni libéré, 0 commit, 0 commande npm, 0 question utilisateur. **Seul fichier touché : ce rapport** (édition : audit complet ci-dessous, essai 1 STOP conservé en fin de fichier).
- **Branche** : `phase-2-conception-design` (vérifiée `git branch --show-current`).
- **Modèle** : `docs/coord-audit-adherents-20261230.md` (grille Auth/RBAC · Validation/robustesse · Exposure, chiffres exacts).
- **Périmètre** : 6 routes / 7 handlers / 433 lignes — `chatter/route.ts` (GET+POST, 159 l.), `chatter/[id]/pieces-jointes/route.ts` (POST, 87 l.), `chatter/pieces-jointes/[id]/fichier/route.ts` (GET, 55 l.), `chatter/mentions/route.ts` (GET, 62 l.), `chatter/mentions/non-lues/route.ts` (GET, 26 l.), `chatter/mentions/[id]/lu/route.ts` (POST, 44 l.) + contexte `src/lib/chatter.ts`, `chatter-tables.ts`, `chatter-stockage.ts`.
- **Chiffres globaux** : **1 P1 / 5 P2 / 9 P3 / 10 INFO (25 constats)** sur **0 lock actif au scan final**.

---

## (a) Étape 0 (rattrapage) — re-scan `docs/lock-*.md` : 0 lock actif sur le périmètre → poursuite

- **Re-scan initial (glob `docs/lock-*.md`, tronqué outil à 100) puis `Get-ChildItem`** : **126 fichiers locks, 22 `statut : locké`**, dont **6 citant `chatter`** :
  - `lock-audit-hdz4-chatter-mentions-lu` — **encore `locké` au premier scan** (couvrait `mentions/[id]/lu` + lecture comparative `mentions/route.ts`, `non-lues/route.ts`) ;
  - `lock-audit-hdz4-chatter-racine` — **ABSENT** (purgé T-026, `Test-Path = False`) ;
  - `lock-audit-hdz4-chatter-pieces-jointes` — **ABSENT** (purgé T-026) ;
  - `lock-audit-c411-chatter-mentions` — `libéré` 19:40 (audit livré 1P1/2P2/3P3/4Info) ;
  - `lock-audit-c411-chatter-stockage` — `libéré` 17:55 ;
  - `lock-audit-23vr-chatter` (`src/lib/chatter.ts`) — apparu pendant la session, **`libéré` 16:56** (0 P1 / 4 P2 / 5 P3 / 10 Info, rapport `coord-coord-20261230-161304-23VR-report.md`, ligne `coord-log.md:195`).
- **Scan final (shell, juste avant rédaction)** : **131 fichiers locks, 16 `statut : locké`**, et **le lock `hdz4-chatter-mentions-lu` est passé `libéré` pendant ma session** (lu `locké` en début d'exécution, re-lu `libéré` en fin) ; `grep chatter` sur les locks actifs → **0 match**.
- **Verdict : 0/6 routes verrouillées au scan final → STOP levé, audit complet livré ci-dessous.** L'essai 1 (STOP 0/0/0/0) est conservé tel quel en fin de fichier.
- **Aucun lock posé ni libéré par ce sous-agent** ; aucun fichier `src/` modifié.

### Antériorités / déduplication (recoupements explicites)

| Source | Périmètre | Constats | Traitement ici |
|---|---|---|---|
| **r9en** (`coord-coord-20261230-020354-r9en-report.md:640-657`) | **audit complet des mêmes 6 routes** (repli, sans lock) | 8 constats P1-1..P1-8 (sévérités propres) + Q153-Q157 | **Recoupement total** : mes P2-1↔P1-4, P2-3↔P1-3, P3-1↔P1-4, P3-2↔P1-6, P3-4↔P1-8, P3-5↔P1-1, P3-6↔P1-2, P3-7↔P1-7. **Mes nouveaux** : P1-1 (RLS), P2-2 (upload content-length/rate-limit), P3-3 (écritures non auditées), P3-8 (idempotence `/lu`), P3-9 (transaction) |
| **c411** (`coord-20261230-160431-c411-report.md:393-466`, VAGUE 6) | `mentions/route.ts` + `non-lues/route.ts` | MEN1 P1 / MEN2 P2 / MEN3 P2 / MEN4-6 P3 / MEN7-10 Info | **Recoupé** : mes P2-4↔MEN1 (**divergence : c411 P1, je retiens P2** — voir P2-4), P2-5↔MEN2/MEN3, INFO↔MEN7/MEN8/MEN9 |
| **23vr** (`coord-coord-20261230-161304-23VR-report.md`, `coord-log.md:195`) | `src/lib/chatter.ts` | 0 P1 / 4 P2 (garde `in`, UUID mentions non strict, scoping, pagination) / 5 P3 / 10 Info | **Non redoublé** : `chatter.ts` traité en contexte uniquement, aucun constat classé sur ce fichier |
| **ff3b** (`coord-audit-ff3b-autorisation.ts.md:47,50`) | upload + casts | P3-2 (404 avant droit), P3-5 (casts `as`) | **Recoupé** → mes P3-5, INFO |
| **push-health** (`coord-audit-push-health-20261230.md:202-203`, T2/T3) | `chatter/route.ts:115-125` | P2 ×2 (`notifierMention` sans try → 500 après commit) | **Non recompté** (déjà classé), cité en INFO-11 |
| **RIAT** (`coord-coord-20261229-235032-RIAT-report.md:179`) | `chatter/route.ts` | P2 entiteId non UUID → 22P02 | **Recoupé** → mes P2-3 |
| **coord--** (`coord--report.md:626`) | `chatter.ts` (garde `in`, jetonMention) | vigilance | Contexte → INFO-3 |
| **Essai 1 de ce rapport** (ci-dessous) | path traversal `nomFichier` | faux positif, non classé | **Confirmé** → INFO-1 |

---

## (b) Constats — Auth / RBAC

- **`verifierDroit` littéral : 5/7 handlers** — GET `chatter/route.ts:25,153` (`tableDroitPour(entiteType)`, droit dynamique), POST `:69`, upload `[id]/pieces-jointes/route.ts:34`, mentions `route.ts:20` (`chatterMentions/lecture`), `/lu` `:16` (`chatterMentions/ecriture`). **Contrôle équivalent manuel (session + `estAutorise`) : 1/7** — download `fichier/route.ts:15-18,42-45`. **Aucun contrôle : 1/7** — `non-lues/route.ts:10-13` (P2-4).
- **Whitelist entité + deny-by-default** : `lireEtVerifierEntite` (`chatter/route.ts:132-159`) valide `entiteType` via `estEntiteChatterValide` (`chatter.ts:16-20`, map fixe `CHATTER_ENTITES:6-12`) → 400 type inconnu avant tout ; `verifierDroit:153` → 401/403. Garde `in` sensible aux clés héritées (`constructor` → `true`) mais **fail-closed** car `MATRICE[fonction] → undefined → 403` (INFO-3).
- **Filet central RBAC : ABSENT sur `/api/chatter*`** — `PREFIXES_RBAC` (`rbac-middleware.ts:17-46`) ne contient aucun préfixe chatter (recoupé r9en rbac P1-3) ; le proxy n'exige que la session (`proxy.ts:81-91`, chatter hors `CHEMINS_PUBLICS:8-63` ✓). La défense repose donc intégralement sur les routes → d'où l'importance du fail-open `non-lues` (P2-4).
- **Scopage par ligne — c'est le P1-1** : les 4 routes fiches appliquent un RBAC **table-wide uniquement** (`tableDroitPour`) **sans `clauseResponsable`/`accesAutorise`**, alors que `gestionnaire` et `mc` sont des rôles RLS filtrés (`rls.ts:18`) et que les fiches sous-jacentes SONT filtrées pour eux : `contacts/[id]/route.ts:55`, `evenements/route.ts:20`, `artistes/[id]/route.ts:30`. Un gestionnaire lit donc **et écrit** le fil de commentaires de contacts/événements/artistes **hors de son portefeuille** (droit `ecriture` aussi accordé : `route.ts:69`, upload `:34`).
- **Mentions — « lues = qui ? »** : le marquage est correctement scopé — `mentions/route.ts:51` (`where utilisateurId = session.userId`), `/lu:25-30` (AND `utilisateurId = session.userId` → 404 sur mention d'autrui, **aucun IDOR inter-utilisateur**), `non-lues:18-23` idem. Le **comptage** suit la session, la **visibilité du corps** est le problème MEN2 (P2-5).
- **MATRICE `chatterMentions`** (`autorisation.ts:144-149`) : admin L/E/S, gestionnaire L/E, mc L, pilotage L ; `artiste`/`editeur` **absents → deny**. Incohérence : la création de mention (`chatter/route.ts:100-125`) insère et notifie **tout utilisateur existant** quel que soit son rôle/droit → artiste notifié mais 403 sur la liste (MEN3, recoupé).

## (c) Constats — Validation / robustesse

- **Zod + `request.json()`** : `chatter/route.ts:73-78` → `validerCorps(chatterMessageSchema, corps)` (`validation.ts:116-118` : `corps` trim, min 1, **max 5000** ; `validerCorps:739-751` → 400 `{error}`) ✓, **mais `await request.json()` nu sans try/catch** → corps vide/non-JSON = `SyntaxError` → **500 non-JSON** (P2-1 ; homologue conforme `contacts/[id]/route.ts:22-27`).
- **`request.formData()` nu** (`[id]/pieces-jointes/route.ts:41`) → multipart malformé = 500 (P3-1).
- **`id` UUID** : **0/3 routes `[id]` ne valide le format** — `entiteId` (`route.ts:140-143`, comparé aux colonnes `uuid` `:41,:84`), `id` upload (`:23-28`), `id` download (`:20-36`), `id` `/lu` (`:19-31`) → cast `22P02` → **500 au lieu de 400/404** (P2-3 recoupé r9en/RIAT ; `/lu` attrape dans son try → 500 JSON structuré, `:36-41`).
- **GET borné** : mentions `.limit(50)` ✓ (`route.ts:53`), non-lues = compteur ✓, **racine non bornée** — aucun `.limit`/pagination sur le fil (`route.ts:28-44`) (P3-4, recoupé r9en P1-8).
- **Idempotence double POST** : `/lu` — double POST = **204 deux fois, `luLe` écrasé** (`.set({luLe: new Date()})` `:24` sans `isNull(luLe)` → la date de 1ʳᵉ lecture est perdue) + **POST au lieu de PATCH** (méthode sémantique ; PATCH → 405) → P3-8. POST racine : 2 messages distincts = comportement normal d'un fil, UI a le bouton `disabled` (`chatter.tsx:213`) → INFO.
- **Audit d'écriture : 0/4** — insert message (`route.ts:90-98`), insert mentions (`:108-113`), insert pièce jointe (`[id]/pieces-jointes/route.ts:71-84`), update `luLe` (`/lu:22-31`) sont des `db` bruts, **jamais `creerAvecAudit`** alors que la quasi-totalité des routes de création du projet l'utilisent (grep : 24 routes) → **P3-3 (nouveau)**.
- **Transaction** : message → mentions → push en 3 états non atomiques (`route.ts:90-127`) ; échec milieu = message sans mention (P3-9).
- **Upload — taille/MIME/UUID** : `TAILLE_MAX_OCTETS = 10 MiB` (`chatter-stockage.ts:15`, contrôle `:55-62`) ✓ ; allowlist MIME→extension fermée 3 entrées (`chatter-stockage.ts:9-13`, test `:47-53`) ✓ ; `nomFichier = randomUUID().extension` (`:64`) ✓ ; **mais** : corps **entièrement bufferé par `formData()` avant le contrôle taille** et **ni pré-vérification `content-length` ni rate-limit** (les deux présents sur le homologue GED : `documents/route.ts:127-152` `estLimite`→429 + content-length→413) → **P2-2 (nouveau)** ; `fichier.size === 0` **accepté** (GED refuse, `documents/route.ts:176-178`) → P3-7 ; **pas de magic bytes** (MIME déclaratif client, recoupé r9en P1-7).
- **Download** : `readFile(path.join(DOSSIER_CHATTER, piece.cheminFichier))` **sans try** (`fichier/route.ts:47`) → fichier manquant = 500 ; `cheminFichier` (valeur DB) dans `path.join` **sans `basename`** (défense en profondeur absente, aujourd'hui sûr : UUID serveur) ; contrôle manuel `estAutorise` au lieu de `verifierDroit` → P3-6 (recoupé r9en P1-2).

## (d) Constats — Exposure

- **PII** : GET racine renvoie `auteurNom` + `corps` + `piecesJointes` (`route.ts:54-65`) ; mentions renvoient `corps`+`auteurNom`+`entiteId` (`mentions/route.ts:34-53`) — **PII interne uniquement** (pas d'email/adresse), exposée aux rôles ayant le droit table ; **0 scope API publique chatter** (grep `api-publique-scopes.ts` → 0) ; **0 écriture publique** (session cookie via proxy). Le risque = l'exposition **hors portefeuille** (P1-1) et via **push** (P2-5).
- **XSS** : corps rendu par React (`chatter.tsx:150-158` segments, **jamais `dangerouslySetInnerHTML`**), `nomOriginal` en texte dans un `<a>` (`:169`), download en `Content-Disposition: attachment; filename="${encodeURIComponent(...)}"` (`fichier/route.ts:52`) + `X-Content-Type-Options: nosniff` global (`next.config.ts:13`) → **pas de XSS stockée** (INFO-6).
- **Méthodes** : GET/POST racine, POST upload, GET download, GET mentions, GET non-lues, POST `/lu` → **405 natif Next** sur tout autre verbe ; **aucune route DELETE** (droit `suppression` non exposé sur chatter, écart mineur INFO-8).
- **Tests : 2 fichiers / 7 tests** sur 6 routes — `mentions/route.test.ts` (3 tests : 401/403/200), `mentions/[id]/lu/route.test.ts` (4 tests : 401/403/204/404), pattern mock DB+autorisation conforme AGENTS — **4 routes sans aucun test** : racine, upload, download, `non-lues` → **P3-2** (recoupé r9en P1-6).
- **Injection** : Drizzle intégralement paramétré (`.values()`, `eq()`, `inArray()`), aucune concaténation SQL, aucune `query string` lue sauf `entiteType`/`entiteId` (allowlist + paramétrés), réponses JSON pures, 0 `console.log`, 0 secret/env touché → **0 faille d'injection** (INFO).

---

## Constats P1 / P2 / P3 / INFO — **1 P1 / 5 P2 / 9 P3 / 10 INFO**

### P1 (1)

| # | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P1-1** | nouveau (Q153 r9en sans classement) | **RLS row-level absent sur les 4 routes fiches = contournement du portefeuille en lecture ET écriture** : `chatter/route.ts:25,69` (GET/POST), `[id]/pieces-jointes/route.ts:34`, `pieces-jointes/[id]/fichier/route.ts:42` vérifient le droit **table** via `tableDroitPour` mais **aucun `clauseResponsable`/`accesAutorise`** (grep `clauseResponsable\|accesAutorise` dans `api/chatter/**` → **0**) alors que `gestionnaire`/`mc` sont filtrés (`rls.ts:18`) et que les fiches le sont aussi : `contacts/[id]/route.ts:55`, `evenements/route.ts:20`, `artistes/[id]/route.ts:30`. Un gestionnaire lit les commentaires internes **et y écrit** (droit `ecriture` accordé) sur des fiches hors de son portefeuille, et télécharge leurs pièces jointes. **Même classe que `consentements` P1-4/P1-5 et `adherents` P1-1 du jour** (calibration « IDOR RLS »). *r9en a posé la question sans classer (Q153) ; c411 MEN2 est le côté lecture via mentions.* | **Arbitrage Q-C1 déjà ouverte** : (a) acter « historique/fil partagé au tenant » → requalification P1→INFO sans écriture, ou (b) charger la fiche avec `clauseResponsable` (contacts/artistes/evenements ont `responsableId`) → 404 hors périmètre sur les 4 routes. Recaler avec Q153 (r9en). |

### P2 (5)

| # | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P2-1** | r9en P1-4, calibration adherents P2-2 | **`await request.json()` non canonné → 500 non-JSON** : `chatter/route.ts:73` aucun try/catch → corps vide/malformé = `SyntaxError` hors handler ; violate la convention `{error}`. Conforme ailleurs : `contacts/[id]/route.ts:22-27`. | try/catch → `400 { error: "Corps JSON invalide" }` (motif global `lireCorps()`, Q-C7). |
| **P2-2** | **nouveau** | **Upload sans pré-vérification `content-length` ni rate-limit, corps bufferisé avant contrôle** : `[id]/pieces-jointes/route.ts:41` `formData()` lit **tout** le corps en mémoire puis `:55` contrôle les 10 MiB — un corps gigantesque est intégralement lu avant rejet (DoS mémoire) et le nombre d'uploads par session est **illimité** (remplissage disque `stockage/chatter`, aucun plafond par choix produit `chatter-stockage.ts:4-6` mais sans limite de débit non plus). Le homologue GED a les **deux** garde-fous : `documents/route.ts:127-133` (`estLimite`→429) et `:140-152` (content-length→413, marge multipart). | Porter les 2 garde-fous GED sur l'upload chatter (même `cleUpload` dédiée) ; compléter par un plafond de nombre/fichier par message ou par utilisateur. |
| **P2-3** | r9en P1-3, RIAT P2 | **`entiteId` et `id` jamais validés en UUID → `22P02` → 500** : `chatter/route.ts:140-143` (comparaisons `:41,:84` sur colonnes `uuid` `schema-metier.ts:865,867`), `[id]/pieces-jointes/route.ts:23-28`, `fichier/route.ts:20-36`, `/lu:19` → entrée non-UUID = **500 au lieu de 400/404** (injection exclue : Drizzle paramétré). | `z.string().uuid()` (ou `safeParse`) dans `lireEtVerifierEntite` + validation des 3 `params.id` → 400/404 `{error}`. |
| **P2-4** | c411 MEN1 (**P1 chez c411, P2 ici**), r9en P1-5 | **`non-lues` sans `verifierDroit` = fail-open partiel** : `mentions/non-lues/route.ts:10-13` seul `obtenirSession`+401, **aucun** `verifierDroit(request,"chatterMentions","lecture")` alors que la sœur l'appelle (`mentions/route.ts:20-21`) → un `artiste`/`editeur` (deny en MATRICE `autorisation.ts:144-149`) reçoit 200 + compteur. **Scopé `session.userId` (`:20`) → aucun accès aux données d'autrui** : c'est le modèle RBAC contourné, pas une fuite. *Divergence de calibration notée : c411 = P1, r9en = P2, je retiens P2 au motif « donnée limitée au propre compteur du requérant ».* | Ajouter `verifierDroit(..., "chatterMentions", "lecture")` en tête + try/catch DB (recouvre MEN4). Trancher Q154/Q-C. |
| **P2-5** | c411 MEN2/MEN3 | **Mention + push envoyés sans droit de lecture du destinataire sur l'entité** : `chatter/route.ts:100-125` — `extraireIdsMentionnes` (`chatter.ts:40-46`) prend tout UUID du corps, `:102-105` filtre uniquement **existence** dans `utilisateurs` (aucun `estAutorise` sur `tableDroitPour(entiteType)`) → insertion `chatterMentions` **et** `notifierMention` avec `corps.slice(0,200)` (`:121`) vers un utilisateur **sans droit** sur la fiche → **fuite de 200 caractères du message via push** ; le côté liste est MEN2 (corps complet au GET mentions). | Filtrer les destinataires par `estAutorise(role, table, "lecture")` (et/ou restreindre aux rôles ayant `chatterMentions`) — recalé MEN3. |

### P3 (9)

| # | Réf. | Constat |
|---|---|---|
| **P3-1** | r9en P1-4 | **`request.formData()` non protégé** : `[id]/pieces-jointes/route.ts:41` → multipart malformé = 500 non-JSON (try/catch → 400, motif `documents/route.ts:154-162`). |
| **P3-2** | r9en P1-6, calibration adherents P3-4 | **0 test sur 4/6 routes** : absents `chatter/route.ts`, `[id]/pieces-jointes`, `fichier`, `non-lues` (seuls `mentions/route.test.ts` 3 tests + `[id]/lu/route.test.ts` 4 tests existent). Manquent : 401/403 par rôle, 400 JSON malformé, 400 entiteId non-UUID, 404 upload avant droit, refus MIME/taille. |
| **P3-3** | **nouveau** | **Écritures chatter non journalisées** : 0 appel `creerAvecAudit`/`consignerAudit` dans `api/chatter/**` (grep) sur les 4 écritures (`route.ts:90-108`, `[id]/pieces-jointes:71`, `/lu:22`) alors que 24 routes du projet auditent leurs créations → aucun `audit_log` « qui a commenté quoi ». |
| **P3-4** | r9en P1-8 | **GET racine non borné + réponse complète** : `route.ts:28-44` sans `.limit`/pagination (homologue mentions : `.limit(50)`) ; `:98,:129` `.returning()` sans projection → row complète en réponse. |
| **P3-5** | r9en P1-1, ff3b P3-2 | **Oracle d'existence sur l'upload** : `[id]/pieces-jointes/route.ts:25-32` charge le message et renvoie **404 avant** `verifierDroit` (`:34-39`) → un appelant distinguant 404/401/403 apprend l'existence d'un ID (UUID non devinable → risque faible, mais inversion de l'ordre canonique « `verifierDroit` en 1ʳᵉ ligne »). |
| **P3-6** | r9en P1-2 | **Download hors pattern + garde absente** : `fichier/route.ts:15-18,42-45` contrôle manuel session+`estAutorise` au lieu de `verifierDroit` (divergence de pattern) ; `:47` `readFile` sans try → fichier manquant/corrompu = 500 ; `path.join(DOSSIER_CHATTER, cheminFichier)` sans `basename` (défense en profondeur). |
| **P3-7** | r9en P1-7 + nouveau | **Fichier vide accepté + `nomOriginal` non borné** : `[id]/pieces-jointes/route.ts:55-62` aucun test `size === 0` (GED : `documents/route.ts:176-178`) ; `:75` `fichier.name` stocké sans borne de longueur/normalisation (renvoyé JSON + header, `encodeURIComponent` protège l'en-tête). |
| **P3-8** | **nouveau** | **Idempotence `/lu` approximative** : double POST = 204 ×2 mais **`luLe` écrasé** (`/lu:24`, pas de `isNull(luLe)`) → la date de 1ʳᵉ lecture est perdue (badge/historique faussés) ; et **POST au lieu de PATCH** (sémantique + 405 sur PATCH). |
| **P3-9** | **nouveau** | **Aucune transaction message→mentions→push** : `route.ts:90-127` 3 écritures/effets indépendants → échec DB au 2ᵉ insert = message créé sans mention ; échec push après commit = 500 signalé (déjà P2 push-health T3, non recompté ici). |

### INFO (10)

| # | Réf. | Constat |
|---|---|---|
| **I-1** | essai 1 (confirmé) | **Path traversal `nomFichier` = faux positif** : UUID4 serveur (`[id]/pieces-jointes:64`) + allowlist extension (`chatter-stockage.ts:9-13`) → le client n'influence jamais le chemin ; `nomOriginal` jamais dans un chemin système ; build warning « fichier dynamique » = faux positif de traçage (essai 1, détails conservés en bas de fichier). |
| **I-2** | r9en rbac P1-3 | **`/api/chatter*` hors `PREFIXES_RBAC`** : filet central absent (défense en profondeur), mais chaque route a son contrôle sauf `non-lues` (P2-4) ; proxy session actif (chatter hors `CHEMINS_PUBLICS`). |
| **I-3** | coord--:626 | **Whitelist `in` + fail-closed** : `estEntiteChatterValide` (`chatter.ts:16-20`) réagit aux clés héritées (`constructor`) mais `tableDroitPour`→`MATRICE[fn]`→`undefined`→403 : non exploitable ; `Object.hasOwn` plus propre. |
| **I-4** | c411 MEN9 | **Scopage mentions 2/2 OK** : `mentions/route.ts:51` et `/lu:27-29` et `non-lues:20` filtrent tous par `session.userId` → 0 IDOR inter-utilisateur ; 404 sur mention d'autrui. |
| **I-5** | r9en P1-7 (positifs) | **Stockage sûr** : dossier `stockage/chatter` hors `public/` (`chatter-stockage.ts:7`), volume `chatter_data` monté `:ro` sur cron (`docker-compose.yml:160`), nom de stockage UUID serveur, MIME allowlist 3 entrées, taille bornée 10 MiB, 0 plafond palier = choix produit documenté (`chatter-stockage.ts:4-6`). |
| **I-6** | nouveau | **XSS maîtrisée** : rendu React échappé partout (`chatter.tsx:150-169`, 0 `dangerouslySetInnerHTML`), `Content-Disposition: attachment` + `encodeURIComponent` (`fichier/route.ts:52`), `nosniff` global (`next.config.ts:13`). |
| **I-7** | c411 | **MATRICE `chatterMentions`** (`autorisation.ts:144-149`) : admin L/E/S, gestionnaire L/E, mc L, pilotage L ; `artiste`/`editeur` deny → conforme au modèle, incohérence gérée en P2-4/P2-5. |
| **I-8** | nouveau | **Méthodes & public** : 6 méthodes exportées, 405 natif sur les autres ; **0 écriture publique**, **0 scope API publique** chatter, **0 DELETE** (suppression de messages non exposée). |
| **I-9** | nouveau | **PII** : `auteurNom` + `corps` = PII interne exposée aux droits table (aucun email/adresse/phone) ; 0 `console.log` ; 0 secret/env ; Drizzle 100 % paramétré → 0 injection. |
| **I-10** | c411 MEN7/MEN8 + push-health T2/T3 | **Dette mineure non recomptée** : double `obtenirSession` (session lue par la route puis par `verifierDroit`), `orderBy(createdAt)` sans tie-break (`mentions/route.ts:52`), et surtout `notifierMention` sans try (`route.ts:115-125`) → 500 après commit si VAPID/push en échec (**déjà classé P2** dans `coord-audit-push-health-20261230.md` T2/T3, cité ici sans recompter). |

---

## Chiffres exacts globaux

| Indicateur | Valeur |
|---|---|
| Fichiers `docs/lock-*.md` (scan initial → final) | **126 → 131** |
| Locks `statut : locké` (initial → final) | **22 → 16** |
| Locks chatter cités (actifs initiaux) | **3** (hdz4 ×3) → **0 actif au final** (2 purgés T-026, 1 libéré pendant la session) + c411 ×2 et 23vr ×1 déjà libérés |
| STOP levé ? | **Oui** — 0/6 routes verrouillées au scan final |
| Arbre du périmètre : fichiers / lignes / routes / handlers | **6 / 433 / 6 / 7** (159+87+55+62+26+44) |
| Contexte lu (lecture seule) | 8 fichiers (`chatter.ts`, `chatter-tables.ts`, `chatter-stockage.ts`, `autorisation.ts`, `rbac-middleware.ts`, `validation.ts`, `rls.ts`, `proxy.ts`, `push.ts`, `schema-metier.ts`, `documents/route.ts` comparatif, 2 UI, 3 tests) |
| Handlers avec `verifierDroit` littéral | **5/7** (+1 contrôle manuel équivalent, 1 sans aucun) |
| Filet `PREFIXES_RBAC` couvrant `/api/chatter` | **0/1** (absent) |
| Contrôles RLS (`clauseResponsable`/`accesAutorise`) sur les routes fiches | **0/4** (→ P1-1) |
| `request.json()` canonné (try/catch) | **0/1** |
| `request.formData()` canonné | **0/1** |
| `id`/`entiteId` validés UUID | **0/4 points d'entrée** |
| GET bornés | **1/2** (mentions `.limit(50)` ✓ ; racine ✗) |
| Écritures auditées (`creerAvecAudit`) | **0/4** |
| Uploads : content-length préalable / rate-limit / size≠0 | **0 / 0 / 0** (GED : 1/1/1) |
| Tests : fichiers / tests ; routes couvertes | **2 / 7** ; **4/6 routes sans test** |
| Écritures publiques / scopes API publique | **0 / 0** |
| Constats **P1** | **1** (P1-1) |
| Constats **P2** | **5** (P2-1..P2-5) |
| Constats **P3** | **9** (P3-1..P3-9) |
| Constats **INFO** | **10** (I-1..I-10) |
| **Total** | **25** |
| Chemins générant un 500 aujourd'hui | **5** (JSON malformé, multipart malformé, entiteId/id non-UUID ×4 routes, fichier download manquant, push en échec après commit) |
| Fichiers modifiés / locks posés-libérés / commits / questions | **0 / 0 / 0 / 0** (seul ce rapport édité) |

**Arbitrages ouverts hérités** : Q-C1 (RLS portefeuille : acter « fil partagé » → P1-1 requalifié INFO, ou jointure `responsableId` sur 4 routes) · Q153/Q154/Q155/Q156/Q157 (r9en) · MEN1 calibration P1↔P2 (c411 vs ici).

---

# ESSAI 1 — contenu conservé (STOP initial, 0/0/0/0)

> Bloc ci-dessous intégralement conservé de la version « essai 1 » du rapport (STOP 6/6 routes verrouillées + constat path-traversal hors périmètre), conservé pour traçabilité ; les constats y sont **non classés** (l'audit ci-dessus fait foi).

- **Périmètre assigné** : `src/app/api/chatter/**` (audit sécurité, modèle `docs/coord-audit-recherche-20261230.md`).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-chatter-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Verdict Étape 0 : STOP** — **6/6 routes du périmètre sont couvertes par un lock actif** (statut ≠ libéré) au moment du scan final. Aucun constat d'audit n'est classé (0 P1 / 0 P2 / 0 P3 / 0 INFO), l'audit n'est pas livré. Conflit et chronologie détaillés ci-dessous, avec arbitrage demandé à COORD1.

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/chatter/**`, vérifié à 2 moments de la session — identique)

```
src/app/api/chatter/
├── route.ts                                     GET + POST   (159 l.)  ← fil d'une fiche (lecture/écriture)
├── [id]/
│   └── pieces-jointes/
│       └── route.ts                             POST          (87 l.)  ← upload pièce jointe
├── pieces-jointes/
│   └── [id]/
│       └── fichier/
│           └── route.ts                         GET           (55 l.)  ← téléchargement pièce jointe
├── mentions/
│   ├── route.ts                                 GET            (liste des mentions)
│   ├── route.test.ts                            (test — pas une route)
│   ├── non-lues/
│   │   └── route.ts                             GET            (compteur non lues)
│   └── [id]/
│       └── lu/
│           ├── route.ts                         PATCH          (état lu)
│           └── route.test.ts                    (test — pas une route)
```

**Arbre : 6 fichiers `route.ts` / 6 routes + 2 fichiers de test.** Méthodes exportées : GET/POST (racine), POST (upload), GET (téléchargement), GET (mentions), GET (non-lues), PATCH (lu). Aucune route DELETE dans la famille.

### Contrôle des locks — 3 scans chronologiques (l'arbre de locks évolue pendant la session)

**Scan 1 (initial, glob `**/lock-*.md`) : 36 locks**, dont **1 seul** citant le périmètre : `lock-audit-hdz4-chatter-mentions-lu.md` (statut `locké`, `docs/lock-audit-hdz4-chatter-mentions-lu.md:7`) → périmètre : `chatter/mentions/[id]/lu/route.ts` (cible) + `chatter/mentions/route.ts` et `chatter/mentions/non-lues/route.ts` (lecture comparative). À ce stade, 3 routes semblaient libres (`chatter/route.ts`, `chatter/[id]/pieces-jointes`, `chatter/pieces-jointes/[id]/fichier`) et l'analyse préparatoire a démarré sur elles.

**Scan 2 (grep `chatter|pieces-jointes|fichier` sur TOUS les `docs/lock-*.md`, y compris untracked `??` — `git status --porcelain` listé intégralement)** : un 2ᵉ lock était apparu — `lock-audit-hdz4-chatter-pieces-jointes.md` (statut `locké`, ligne 7) → périmètre : `chatter/pieces-jointes/[id]/fichier/route.ts` + `chatter/[id]/pieces-jointes/route.ts` (+ `chatter/pieces-jointes/[id]/route.ts`, **fichier qui n'existe pas** dans l'arbre — écart de périmètre côté lock) → **2 routes de plus exclues**.

**Scan 3 (final, juste avant rédaction)** : un 3ᵉ lock était apparu — `lock-audit-hdz4-chatter-racine.md` (statut `locké`, ligne 7) → périmètre : `src/app/api/chatter/route.ts` (GET + POST) + `src/lib/chatter.ts` (+ lectures comparatives `mentions/route.ts`, `utilisateurs/mentionnables`, `push.ts`, `rls.ts`, `autorisation.ts`, 2 composants UI) → **dernière route exclue**.

**Verdict : les 3 locks chatter sont actifs (statut `locké`, owner `coord-20261230-153132-hdz4`, horodatage déclaré `2026-12-30T15:31:32Z`) et couvrent 6/6 routes → STOP intégral, aucun conflit de lecture partielle possible, aucune route auditable.**

### Inventaire locks au scan final (43 fichiers `docs/lock-*.md`)

- **Locks actifs (statut ≠ libéré) : 16** — `3ouu-webhooks-abonnements-route`, `4035-stripe-lib`, `brevo-reserver-envoi-postfix`, `efje-feature-flags`, **`hdz4-chatter-mentions-lu`**, **`hdz4-chatter-pieces-jointes`**, **`hdz4-chatter-racine`**, `hdz4-store-revue`, `hdz4-store-signalements-id`, `hdz4-utilisateurs-mentionnables`, `licence-verifier-postfix`, `v0hf-budget-id`, `t024-limiteur`, `t025-migration-doublon`, `t035-modules-client`, `t037-erreurs`.
- **Locks libérés : 27** (dont `k3m9-webhooks-dispatch` libéré 16:20:58Z, `e9ad-lieux-id-route` libéré 16:26:10, `3ouu-cles-api-route` libéré 16:19:39, et les netstoyages orphelins hdz4/t0xx).
- **Grep périmètre dans TOUS les locks** (`(?i)chatter`, actifs + libérés + untracked) → **exactement 3 fichiers** : les 3 locks hdz4 ci-dessus ; aucun autre lock (actif ou libéré) ne cite `api/chatter` ni `pieces-jointes`. Le lock untracked `lock-audit-3ouu-cles-api-route.md` (`??` dans `git status`) ne couvre que `src/app/api/cles-api/route.ts`.

### Conflit à arbitrer (COORD1)

| Question | Éléments |
|---|---|
| **Conflit** | Périmètre chatter **100 % verrouillé** par un seul owner (`coord-20261230-153132-hdz4`) via 3 locks : racine + pièces jointes + mentions. Aucune route restante → audit impossible sans arbitrage. |
| **Chronologie** | Les locks `chatter-racine` et `chatter-pieces-jointes` **n'existaient pas au premier scan** de cette session (36 locks) et sont apparus ensuite (43 locks au scan final) : le périmètre s'est verrouillé pendant l'exécution de l'assignation. Aucun des 3 locks n'a été posé ni libéré par ce sous-agent. |
| **Rec. 1** | Relancer cet assignement après libération des 3 locks hdz4 (audit alors en un seul lot sur les 6 routes, aucune relecture à refaire hors contexte). |
| **Rec. 2** | Si COORD1 estime que le lock hdz4 est orphelin/inactif (les autres locks du même owner ont été nettoyés « sans heartbeat actif < 15 min » à 15:06:42Z alors que ces 3 locks déclarent un horodatage postérieur 15:31:32Z), demander confirmation de l'activité du heartbeat hdz4 puis trancher libération/arbitrage. |
| **Écart lock** | `lock-audit-hdz4-chatter-pieces-jointes.md:4` cite `src/app/api/chatter/pieces-jointes/[id]/route.ts` — **fichier inexistant** (seul `[id]/fichier/route.ts` existe) ; périmètre à corriger côté owner. |

---

## Éléments factuels hors périmètre (aucun constat d'audit classé)

### 1. Point QA transmis par COORD1 — path traversal sur `nomFichier` (route **exclue** : lockée)

Vérification factuelle demandée explicitement, effectuée avant détection du lock (`lock-audit-hdz4-chatter-pieces-jointes`), **sans livraison d'audit de la route** :

- **Constat : le path traversal sur `nomFichier` n'est PAS exploitable.** `src/app/api/chatter/[id]/pieces-jointes/route.ts:64` construit `const nomFichier = \`${randomUUID()}.${extension}\`` : segment de chemin intégralement **généré côté serveur** (UUID4 `crypto.randomUUID`, caractères hex + tirets) ; `extension` provient de `EXTENSIONS_PAR_MIME[fichier.type]` (`src/lib/chatter-stockage.ts:9-13` : allowlist fermée `application/pdf`→`pdf`, `image/jpeg`→`jpg`, `image/png`→`png`). **Le client n'a aucune influence sur le nom de chemin** : ni `..`, ni séparateur `/` ou `\`, ni nom libre ne peuvent atteindre `path.join(DOSSIER_CHATTER, nomFichier)` (`route.ts:67`).
- `DOSSIER_CHATTER = path.join(process.cwd(), "stockage", "chatter")` (`chatter-stockage.ts:7`) : dossier **hors `public/`**, jamais servi statiquement ; volume Docker `chatter_data` monté **`:ro`** sur le conteneur cron (`docker-compose.yml:160`) et en écriture sur l'app (`docker-compose.yml:101`).
- `nomOriginal` (`fichier.name`, `route.ts:75`) **n'est jamais utilisé dans un chemin système** : stocké en colonne `text` (`src/db/schema-metier.ts:879`) et restitué uniquement en header `Content-Disposition` avec `encodeURIComponent` (`pieces-jointes/[id]/fichier/route.ts:52`).
- Le **warning de build** (« fichier dynamique », traçage fs Turbopack sur `path.join`) est un **faux positif de traçage statique** : Next.js ne peut pas résoudre le chemin à la construction ; il n'indique aucune faille. Warning préexistant documenté (`docs/constats-securite-routes-3-2026-12-28.md:5`, `docs/coord-coord-20261230-013042-0zyw-report.md:78`).
- Observation **hors périmètre, non classée** (route lockée) : côté téléchargement `path.join(DOSSIER_CHATTER, piece.cheminFichier)` (`fichier/route.ts:47`) lit une valeur DB sans défense en profondeur (`basename`/normalisation) — sûr aujourd'hui car la valeur est toujours le UUID+extension écrit à la ligne 64.

### 2. Lectures effectuées (contexte collecté, non exploité en audit)

Routes : `chatter/route.ts` (159 l.), `chatter/[id]/pieces-jointes/route.ts` (87 l.), `chatter/pieces-jointes/[id]/fichier/route.ts` (55 l.) — intégralement lues. Contexte : `src/lib/chatter.ts`, `src/lib/chatter-tables.ts`, `src/lib/chatter-stockage.ts`, `src/lib/validation.ts:116-118` (`chatterMessageSchema`) et `:739-751` (`validerCorps`), `src/lib/autorisation.ts` (MATRICE L12-275, `estAutorise` L277-279, `verifierDroit` L286-302), `src/lib/rbac-middleware.ts` (L17-46 `PREFIXES_RBAC`, L92-113), `src/proxy.ts` (L8-63 `CHEMINS_PUBLICS`, L70-102), `src/lib/rls.ts` (51 l.), `src/lib/push.ts:108-126` (`notifierMention`), `src/db/schema-metier.ts:860-899` (3 tables chatter), `src/app/api/contacts/[id]/route.ts` (comparatif). Tests : grep `chatter` dans `src/**/*.test.ts` → `src/lib/chatter.test.ts` + 2 tests `mentions` (ceux-ci, lockés aussi).

**Aucun de ces éléments n'est classé en P1/P2/P3/INFO** : l'analyse a été interrompue au moment du constat de verrouillage intégral. Le rapport d'audit complet reste à produire par le propriétaire du lock ou après libération.

---

## Bilan global

| Sévérité | Nb |
|----------|----|
| **P1** | **0** |
| **P2** | **0** |
| **P3** | **0** |
| **INFO** | **0** |
| **Total (constats d'audit)** | **0** |

Chiffres exacts de l'étape 0 : **6 routes** dans le périmètre → **6 exclues pour lock actif (100 %)** → **0 route auditable** ; **43 locks** au scan final (**16 actifs / 27 libérés**), dont **3 actifs couvrant le périmètre chatter** ; **0 fichier modifié** hors ce rapport ; **0 commit** ; **0 question utilisateur**.

**Statut : STOP — conflit de locks rapporté, audit non livré (conformément à la règle « si tout est locké, STOP et rapporte le conflit »).**

### Interdictions respectées

- Seul fichier créé : `docs/coord-audit-chatter-20261230.md` ; aucun fichier `src/` ni autre `docs/` modifié ; aucun lock posé ni libéré ; aucun commit/push ; aucune commande npm (uniquement glob/grep/read/`git branch --show-current`/`git status --porcelain`) ; **aucune question posée à l'utilisateur**.
