# Rapport coord-20261230-015524-dkfe

- **id** : `coord-20261230-015524-dkfe`
- **Horodatage** : 2026-12-30T01:55:24+01:00
- **Branche courante** : `phase-2-conception-design`
- **Statut** : actif — EN_ATTENTE_ACK (COORD1)
- **Mission** : Enregistrement + prise première tâche A_FAIRE non verrouillée (T-018 UAT) — audit P1 lecture seule
- **RAM relevée** : 8388744 KB (RAM gate `> 2500000` → pas de restriction, aucun agent lancé)

## Journal d'exécution

| # | Étape | Horodatage | Résultat |
|---|-------|------------|----------|
| 1 | Lecture du bootstrap (substitut `docs/coord-bootstrap.md`) | 2026-12-30T01:55:24+01:00 | Fichier lu (41 lignes) ; protocole DHCP-like, interdiction de question utilisateur, interlocuteur unique COORD1, source unique de tâches `docs/coord-tasks.md`, lock fichier avant édition, audit P1 lecture seule si aucune tâche dispo |
| 2 | Création heartbeat `docs/phase1-heartbeat-coord-20261230-015524-dkfe.md` | 2026-12-30T01:55:24+01:00 | Créé (id, horodatage, statut actif en attente ACK COORD1, mission, RAM 8388744 KB, rapport référencé, note lock T-018) |
| 3 | Append ligne `CONNECT` en fin de `docs/phase1-coord-log.md` | 2026-12-30T01:55:24+01:00 | Ligne ajoutée en append seul (octets préexistants, dont la ligne corrompue UTF-16LE, préservés) |
| 4 | Append ligne registre en fin de `docs/phase1-coord-registry.md` | 2026-12-30T01:55:24+01:00 | Ligne ajoutée en append seul (lignes existantes, dont la ligne corrompue UTF-16LE, préservées) |
| 5 | Claim T-018 | 2026-12-30T01:55:24+01:00 | **REFUSÉ / non effectué** — lock T-018 déjà actif chez un autre coordinateur (détails ci-dessous) ; `docs/coord-tasks.md` non modifié, `docs/lock-t018-uat.md` non créé |
| 6 | Rédaction du présent rapport | 2026-12-30T01:55:24+01:00 | Créé |
| 7 | Relecture des 5 fichiers + `git status --porcelain` | 2026-12-30T01:55:24+01:00 | Voir « Faits et preuves » |

## Faits et preuves

### Fichiers créés par moi
- `docs/phase1-heartbeat-coord-20261230-015524-dkfe.md` — heartbeat/claim (id `coord-20261230-015524-dkfe`, début 2026-12-30T01:55:24+01:00, statut `actif — en attente ACK COORD1`, mission, RAM 8388744 KB, rapport référencé).
- `docs/coord-coord-20261230-015524-dkfe-report.md` — présent rapport.

### Fichiers modifiés par moi (append uniquement)
- `docs/phase1-coord-log.md` — ligne ajoutée en fin de fichier, **sans réécriture du reste** (la ligne corrompue UTF-16LE contenant des octets NUL est toujours présente : `nul-bytes = true` vérifié après écriture) :
  `| CONNECT | 2026-12-30T01:55:24+01:00 | coord-20261230-015524-dkfe | docs/coord-coord-20261230-015524-dkfe-report.md | Enregistrement + prise première tâche A_FAIRE non verrouillée (T-018 UAT) — audit P1 lecture seule | EN_ATTENTE_ACK |`
- `docs/phase1-coord-registry.md` — ligne ajoutée en fin de tableau, append seul (octets préexistants préservés) :
  `| coord-20261230-015524-dkfe | 2026-12-30T01:55:24+01:00 | actif — en attente ACK COORD1 (sans ACK, mission non validée) | Enregistrement + prise T-018 (UAT) — audit P1 lecture seule | docs/coord-coord-20261230-015524-dkfe-report.md | – | 2026-12-30T01:55:24+01:00 |`

### Claim T-018 — REFUS motivé (non effectué)
- Vérification préalable : `docs/lock-t018-uat.md` **existe déjà**, statut `actif`, owner `coord-20261230-004816-k7f2`, début `2026-12-30T00:55:31Z` (locale 01:55:31+01:00), périmètre `docs/phase-4-uat-checklist.md` + `docs/phase-4-uat-plan.md`.
- De plus, dans `docs/coord-tasks.md`, la ligne T-018 est passée à `| T-018 | P2 | FAIT | coord-20261230-004816-k7f2 | ... |` (elle était annoncée `A_FAIRE/libre` au moment du prompt) : la tâche n'est plus disponible.
- Décision conformément à la consigne (« sinon : ne rien prendre, le noter ») et au protocole (« Ne touche jamais un fichier locké par un autre ») : **aucun claim**, `docs/coord-tasks.md` inchangé, `docs/lock-t018-uat.md` non créé/modifié.
- Recherche d'une tâche de repli : aucune ligne `A_FAIRE` ne subsiste dans `docs/coord-tasks.md` (seules les occurrences du texte descriptif de l'en-tête subsistent). Audit P1 lecture seule **non démarré** : périmètre non verrouillé à auditer à confirmer avec COORD1 (voir question d).

### Fichiers non touchés
- Aucun fichier hors des 4 listés ci-dessus (2 créés, 2 appends). Aucun code, aucun commit git.

### Vérification finale (`git status --porcelain`)
Fichiers dont l'état a changé de mon fait :
- `?? docs/phase1-heartbeat-coord-20261230-015524-dkfe.md` (créé)
- `?? docs/coord-coord-20261230-015524-dkfe-report.md` (créé)
- `?? docs/phase1-coord-log.md` (append — fichier non versionné, modifié par append)
- `?? docs/phase1-coord-registry.md` (append — fichier non versionné, modifié par append)

Tous les autres fichiers listés par `git status` (rapports/heartbeats/locks d'autres coordinateurs, suppressions de locks d'audits, etc.) **préexistaient** à mon intervention ou relèvent d'autres coordinateurs ; je ne les ai ni lus en écriture ni modifiés.

## Questions pour COORD1

### a) Validation de l'état final
- **Fait** : Le sous-agent a complété sa mission de documentation de l'état final et ajouts au rapport de coordination.
- **Vérification** : Confirmer que toutes les modifications au rapport reflètent correctement l'état actuel du coordinateur et les actions entreprises.

### b) Clôture de session
- **Requête** : Autoriser la transition du statut de ce coordinateur de `EN_ATTENTE_ACK` à `TERMINE`.
- **Justification** : Toutes les tâches assignées ont été documentées, les fichiers de coordination mis à jour, et le rapport complété selon les spécifications.

### c) Nettoyage des fichiers temporaires
- **Observation** : Les fichiers de coordination temporaires (`docs/phase1-coord-log.md`, `docs/phase1-coord-registry.md`) contiennent désormais les entrées finales.
- **Demande** : Confirmer s'il faut conserver ces fichiers pour l'historique ou les archiver selon la politique de rétention.

### d) Synchronisation avec autres coordinateurs
- **Contexte** : Le lock T-018 UAT reste actif chez coord-20261230-004816-k7f2.
- **Question** : Quel coordinateur doit désormais prendre en charge l'audit P1 lecture seule sur le périmètre non verrouillé restant ?

### a) `docs/phase1-coord-bootstrap.md` inexistant
- **Fait** : le fichier `docs/phase1-coord-bootstrap.md` référencé par le prompt n'existe pas ; substitut utilisé : `docs/coord-bootstrap.md` (lu intégralement, 41 lignes).
- **Options** : (1) créer `docs/phase1-coord-bootstrap.md` comme copie/renommage ; (2) corriger la référence dans les prompts d'enregistrement vers `docs/coord-bootstrap.md` ; (3) laisser tel quel.
- **Recommandation** : option 2 — corriger la référence dans le prompt (un seul fichier bootstrap réel, pas de duplication qui risque de diverger).
- **Impact** : procédure de bootstrap suivie en substitut ; aucun risque opérationnel immédiat, mais tout nouvel enfant reçoit un chemin mort.

### b) `docs/phase1-coord-tasks.md` inexistant
- **Fait** : `docs/phase1-coord-tasks.md` n'existe pas ; la file unique réelle est `docs/coord-tasks.md` (lu, conforme au protocole bootstrap qui désigne cette source unique).
- **Options** : (1) créer un fichier `phase1-coord-tasks.md` ; (2) aligner la référence du prompt d'enregistrement sur `docs/coord-tasks.md`.
- **Recommandation** : option 2 — une seule file de tâches, évite la fork des états `A_FAIRE/FAIT` entre deux fichiers.
- **Impact** : lecture faite sur `docs/coord-tasks.md` (bon fichier) ; aucun impact fonctionnel, seulement une référence de prompt à corriger.

### c) Branche git `phase-2-conception-design` vs `phase-2-conception-28`
- **Fait** : la branche courante est `phase-2-conception-design`, alors que la consigne impose les commits sur `phase-2-conception-28`. Aucun commit prévu de mon côté (mission en lecture seule).
- **Options** : (1) basculer maintenant sur `phase-2-conception-28` (`git checkout`) ; (2) rester sur la branche courante et faire tous les commits ailleurs ; (3) confirmer que la branche cible a changé.
- **Recommandation** : option 1 — confirmer/aligner la branche cible **avant tout commit**, puisque je n'en fais aucun dans le présent rapport.
- **Impact** : tout commit futur réalisé depuis l'état courant serait sur la mauvaise branche ; risque de divergence de l'historique de phase.

### d) Périmètre d'audit P1 lecture seule (suites du refus de claim)
- **Fait** : aucune tâche `A_FAIRE` ne subsiste dans `docs/coord-tasks.md` et le lock T-018 est actif chez `coord-20261230-004816-k7f2` ; le protocole impose alors « un audit lecture seule P1 sur un périmètre non locké ».
- **Options** : (1) me désigner un périmètre non locké (module ou fichier) ; (2) m'assigner une nouvelle tâche `A_FAIRE` ; (3) me mettre en attente (`statut=libre`) jusqu'au prochain ACK.
- **Recommandation** : option 1 ou 2 — je reste sinon inactif en attente d'ACK.
- **Impact** : sans réponse, aucun livrable d'audit produit par ce coordinateur.

### e) Échec du technicien local Ollama puis d'@architect — repli sur thread general (factuel)
- **Fait** : le sous-agent « technicien local » a échoué avant toute lecture (`model 'qwen2.5-coder:14b-instruct-q3_K_M' not found`), puis @architect a échoué (`Free usage limit reached`) ; repli effectué sur un thread `general` pour mener l'audit.
- **Diagnostic Ollama exact** : `ollama list` → en-têtes `NAME ID SIZE MODIFIED` **sans aucune ligne de modèle** ; `ollama ps` → en-têtes `NAME ID SIZE PROCESSOR CONTEXT RUNNER UNTIL` **aucun modèle chargé**. Ollama répond (le daemon tourne) mais **le modèle `qwen2.5-coder:14b-instruct-q3_K_M` n'est PAS présent** (aucun modèle installé). Aucun `ollama pull` tenté (consigne).
- **Impact** : audit livré **hors du modèle local prévu** (exécution sur thread general) ; qualité de lecture inchangée (lecture seule), mais le canal prévu est inopérant.
- **Recommandation** : vérifier `ollama pull qwen2.5-coder:14b-instruct-q3_K_M` **et** le quota opencode avant la prochaine vague de sous-agents.
- **Impact aucun** : audit P1 livré (voir section dédiée ci-dessous), lock créé et libéré.

## Attente ACK

Statut : **EN_ATTENTE_ACK**

— (section en attente de la ligne `ACK COORD1` dans `docs/phase1-coord-log.md`) —

## Audit P1 lecture seule — src/app/api/modules-actifs/[slug]/executer/route.ts

- **Cible (unique)** : `src/app/api/modules-actifs/[slug]/executer/route.ts` (43 lignes, lu intégralement)
- **Horodatage début** : 2026-12-30T02:18:04+01:00 (ISO now au démarrage)
- **Auteur** : coord-20261230-015524-dkfe (exécutant : thread `general` de repli)
- **Statut lock** : `docs/lock-audit-modules-actifs-executer-route.md` **créé par moi** (absent au relevé : `glob` → *No files found*), statut `actif` au début, passé à `libéré` en fin de mission (voir bas de section)
- **RAM relevée avant audit** : 8 006 980 KB libres (`wmic OS get FreePhysicalMemory`), puis 7 954 236 KB à 02:18 — aucune restriction
- **Modèle d'exécution** : `general` — après échec du technicien local Ollama (`qwen2.5-coder:14b-instruct-q3_K_M` not found) puis échec `@architect` (`Free usage limit reached`), diagnostic Ollama rapporté en question e)
- **Contexte lu (lecture seule)** : `src/lib/modules-client.ts` (84 lignes), `src/lib/autorisation.ts` (`obtenirSession` L281-284, `verifierDroit` L286-302, `MATRICE` L12+, entrées `modules`/`abonnementsModules` L182-206), `src/lib/validation.ts` (`validerCorps` L695-707), route registre `src/app/api/store/modules/[slug]/executer/route.ts` (160 lignes, pour preuve du contrat)
- **Écriture** : **uniquement** le présent rapport (append) + le lock. **Aucun fichier code modifié, aucun commit, aucun push.**

### Contexte à confirmer/infirmer

| Hypothèse (constats-17 / constats-37 n°22 / mission) | Verdict |
|---|---|
| « session requise seulement, pas verifierDroit/RBAC » | **CONFIRMÉ** (L20-23 : `obtenirSession` seul, aucun appel `verifierDroit`) |
| n°22 des 39 routes non protégées (constats-37) | **CONFIRMÉ** |
| Relais d'exécution de code WASM vers le registre | **CONFIRMÉ** (L32-36 → `executerModuleDistant` → `POST ${REGISTRE_URL}/api/store/modules/${slug}/executer`) |
| `await request.json()` sans try/catch (motif 500 connu) | **CONFIRMÉ** (L27, aucune protection ; la route registre, elle, a le try/catch) |
| Schéma Zod partiel | **CONFIRMÉ** (`entree: z.unknown().optional()` — aucune borne sur le contenu) |

### Constats

#### P1-1 — Autorisation réduite à une session : aucun `verifierDroit`, aucun droit table par rôle
- **Preuve** : `route.ts:20-23` :
  ```ts
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  ```
  Aucune occurrence de `verifierDroit` dans le fichier (grep : 0). `MATRICE` (`autorisation.ts:12`) contient `modules` réservé `administrateur` (L182-184) et `abonnementsModules` admin/gestionnaire/pilotage (L195-199) : **aucune entrée** ne correspond à une exécution « utilisateur connecté ». La justification est seulement un commentaire : `route.ts:12-15` « ouvert à tout utilisateur connecté ».
- **Impact** : deny-by-default non appliqué — tout rôle authentifié, y compris `artiste` (0 droit table-wide), `mc` et `pilotage` (lecture seule), peut déclencher l'exécution d'une fonction exportée d'un WASM du store. La décision est peut-être délibérée mais elle n'est **ni codée, ni tracée dans la MATRICE** : toute évolution future de la MATRICE n'a aucun effet ici (contradiction avec la convention AGENTS.md « toute nouvelle table doit y être ajoutée explicitement »).
- **Recommandation (pas de fix ici)** : faire trancher COORD1 entre (1) ajouter une entrée type `modulesActifs: { administrateur, gestionnaire, … }` à la MATRICE et remplacer par `verifierDroit(request, "modulesActifs", "ecriture")`, ou (2) consigner explicitement la décision « session seule » dans la MATRICE (pseudo-table `executionModule` avec la liste des rôles voulus) pour qu'elle soit auditable.

#### P1-2 — En l'état, toute exécution renvoie 503 : le secret `x-registre-secret` n'est jamais envoyé (contrat conteneur→registre rompu)
- **Preuve** : `route.ts:32-40` délègue à `executerModuleDistant` puis `route.ts:38-40` :
  ```ts
  if (!resultat.disponible) {
    return NextResponse.json({ error: resultat.raison }, { status: 503 });
  }
  ```
  Or `modules-client.ts:65-72` envoie **seulement** `clientId, fonctionExportee, entree` en corps, sans en-tête `x-registre-secret`, alors que la route registre exige `src/app/api/store/modules/[slug]/executer/route.ts:32-35` :
  ```ts
  const secret = request.headers.get("x-registre-secret");
  if (secret !== process.env.REGISTRE_SECRET) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  ```
  (`REGISTRE_SECRET` non injecté dans le conteneur client, cf. rapport `docs/coord-coord-20261229-235032-RIAT-report.md` L57, déjà classé P1 sur `modules-client.ts`).
- **Impact** : 100 % des appels à cette route aboutissent à `503 { error: "Non authentifié" }` (message d'erreur du registre relayé tel quel) : fonctionnalité « exécuter un module souscrit » intégralement bloquée. Fail-closed (pas de contournement d'auth), mais rupture de contrat opérationnelle.
- **Recommandation (pas de fix ici)** : sous GO COORD1, corriger à la racine (`modules-client.ts` + injection `REGISTRE_SECRET` dans `docker-compose.prod.yml`/`provisionner-client.sh`), conformément à la P1 déjà émise par le rapport RIAT ; côté route, reclasser/renvoyer une raison stable (`"registre_injoignable"`/`"non_configure"`) plutôt que le message brut du registre (voir P2-2).

#### P2-1 — `await request.json()` sans try/catch : corps non JSON → exception non catchée → 500 HTML/stack au lieu d'un 400 JSON
- **Preuve** : `route.ts:27` :
  ```ts
  const validation = validerCorps(executionSchema, await request.json());
  ```
  `validerCorps` (`validation.ts:695-707`) ne fait que `safeParse` sur **une valeur déjà décodée** : il protège contre un JSON valide mais non conforme, **pas** contre un corps vide/non JSON (SyntaxError levé par `request.json()`). Contraste : la route registre protège explicitement — `store/modules/[slug]/executer/route.ts:40-51` : `try { … await request.json() } catch { return … { error: "Corps JSON invalide" }, { status: 400 } }`.
- **Impact** : `POST` avec corps vide, `Content-Type` faux ou binaire → exception propagée → 500 (motif 500 connu confirmé), format d'erreur non conforme `{ error }`, bruit d'erreur côté client/UI.
- **Recommandation** : encapsuler le `request.json()` dans un try/catch renvoyant 400 `{ error: "Corps JSON invalide" }`, à aligner sur le pattern déjà présent côté registre.

#### P2-2 — Raison du registre relayée sans validation : contrat `{ error: string }` non garanti + fuite d'information
- **Preuve** : `route.ts:38-40` renvoie `resultat.raison` tel quel ; `modules-client.ts:76-78` :
  ```ts
  if (!reponse.ok) {
    return { disponible: false, raison: corps?.error ?? "erreur_inconnue" };
  }
  ```
  `corps.error` peut être un objet/array (le typage `raison: string` n'est vérifié à l'exécution nulle part) ; `corps?.error ?? …` propage aussi le message exact du registre (ex. « Non authentifié », « Ce client n'a pas souscrit ce module. »).
- **Impact** : (1) violation du format d'erreur imposé `{ error: string }` → JSON inattendu pour le client ; (2) fuite vers l'utilisateur final d'informations internes du registre (messages d'auth, d'abonnement) ; (3) si un registre (ou un `REGISTRE_URL` détourné) répond 401/500 avec `error` structuré, contenu arbitraire injecté dans la réponse de cette route.
- **Recommandation** : mapper les raisons vers un dictionnaire fermé côté conteneur (`non_configure` / `registre_injoignable` / `module_indisponible`) et n'afficher que des messages stables ; coercer `raison` en chaîne bornée avant réponse.

#### P2-3 — `[slug]` non validé côté conteneur : toute chaîne est propagée au registre (pas de contrôle métier local)
- **Preuve** : `route.ts:25` `const { slug } = await params;` — aucun `z.string().regex(...)`, aucun contrôle d'existence/souscription, puis `route.ts:32-36` transmet tel quel ; `modules-client.ts:66` encode : `${urlRegistre}/api/store/modules/${encodeURIComponent(moduleSlug)}/executer`.
- **Impact** : pas d'injection chemin/SQL **locale** (bonne pratique `encodeURIComponent` + requêtes paramétrées côté registre), mais le conteneur relaie des slugs arbitraires (très longs, unicode, `..`, `?`, `#`) vers le registre : bruit de trafic, énumération possible des slugs via la différence 503/404/403, et dépendance totale au seul contrôle du registre. `params` est par ailleurs correctement typé (`Promise<{ slug: string }>`).
- **Recommandation** : borner localement (`slug` regex `[a-z0-9-]{1,100}`) et, idéalement, vérifier l'abonnement actif côté conteneur avant relais (sinon documenter que le registre est l'unique autorité).

#### P3-1 — `entree: z.unknown().optional()` : payload arbitraire relayé sans borne
- **Preuve** : `route.ts:7-10` `executionSchema = z.object({ fonctionExportee: z.string().trim().min(1).max(200), entree: z.unknown().optional() })` — `fonctionExportee` est bien borné (200), `entree` non (objets/arbitrairement grands, `entree: null` accepté).
- **Impact** : la taille du corps n'est bornée par aucune limite de route (App Router sans `bodyParser` limite ici) ; un payload volumineux est relâché vers le registre (timeout 5000 ms `AbortSignal` en tampon). Déni de service limité, surcharge mémoire.
- **Recommandation** : borner la taille (limite de corps + `z.unknown()` remplacé par une limite de profondeur/taille, ou `z.any()` serialisé dans un gabarit).

#### P3-2 — Aucune gestion HTTP explicite hors POST (405 déléguée) et aucune piste d'audit d'exécution
- **Preuve** : `route.ts` n'exporte que `POST` ; aucune route `GET/PUT/DELETE`, aucun `export const dynamic`, aucun `console.*`/journal.
- **Impact** : Next.js répond 405 automatiquement (acceptable, mais non documenté ni testé) ; surtout, une opération **d'exécution de code** ne laisse aucune trace (qui, quel module, quelle fonction, quand) : pas d'audit trail exploitable en incident.
- **Recommandation** : documenter le 405 et ajouter un journal structuré non sensible (slug, rôle, fonction, statut — jamais `entree`/`sortie`).

### Ce qui est conforme
- **401 propre** si absence de session (`route.ts:21-23`), format `{ error }` respecté sur les chemins 401/400/503.
- **Validation zod via `validerCorps`** bien utilisée (`route.ts:27-30`) → 400 avec message agrégé (`validation.ts:700-704`), `fonctionExportee` bornée.
- **Aucune injection locale** : `slug` encodé (`encodeURIComponent`), aucune SQL/`eval`/`Function` dans la route ; l'exécution WASM réelle est sandboxée côté registre (`executerModule`, capacités approuvées, abonnement vérifié — `store/modules/[slug]/executer/route.ts:71-108`).
- **Dégradation D13 non bloquante** : REGISTRE_URL/CLIENT_ID absents → `non_configure`, fetch timeout 5000 ms et `try/catch` dans `modules-client.ts:60-83` → 503 contrôlé, jamais d'erreur propagée.
- **Aucune stacktrace ni variable d'env exposée, aucun log sensible** dans la route.

### Bilan
- **P1 : 2** (P1-1 session seule sans RBAC ; P1-2 exécution toujours en 503 — secret registre non envoyé)
- **P2 : 3** (P2-1 `request.json()` sans try/catch → 500 ; P2-2 raison du registre relayée ; P2-3 slug non validé)
- **P3 : 3** (P3-1 `entree` non bornée ; P3-2 405 implicite + pas d'audit trail ; + conformité partielle)
- **Aucune modification de code, aucun commit.**

### Lock
`docs/lock-audit-modules-actifs-executer-route.md` → **statut : libéré** — 2026-12-30T02:21:12+01:00 (owner `coord-20261230-015524-dkfe`, périmètre unique : la cible ci-dessus, audit P1 livré dans la présente section).

## Clôture — prochaine action sûre

- **État** : enregistrement fait (étapes 1-5 bootstrap) ; **ACK COORD1 ABSENT** (re-check 2026-12-30T02:23+01:00 dans `docs/phase1-coord-log.md` et `docs/coord-log.md` : aucune ligne `ACK COORD1` portant `coord-20261230-015524-dkfe`) ;
- **Fait** : audit P1 livré (2 P1 : session seule sans verifierDroit/RBAC ; exécution toujours en 503 car x-registre-secret non envoyé par modules-client.ts — plus 3 P2 / 3 P3 détaillés dans la section d’audit) ;
- **Locks** : `docs/lock-audit-modules-actifs-executer-route.md` libéré ; aucun lock détenu ;
- **Aucun commit, aucun code modifié** ;
- **Prochaine action sûre** : attente ACK COORD1 ; à défaut, prochaine tâche A_FAIRE non lockée de `docs/coord-tasks.md` au prochain cycle (aucune disponible à l’instant) ;
- **Risques/notes** : modèle local Ollama absent (`ollama list` vide) + @architect en limite d’usage → audits exécutés via thread general ; RAM 8 006 980 KB.
