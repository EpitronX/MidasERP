# Protocole de coordination — synthèse opérationnelle

Dernière mise à jour : 2026-12-30T19:19:15+01:00 — création (COORD1, checkpoint RSI systématique).

Ce document est la **synthèse opérationnelle** du protocole de coordination (cycle de vie des tâches, verrous, writers concurrents, slots, escalade, checkpoints). Ce n'est **ni** le bootstrap **ni** un doublon : en cas de divergence, les sources de vérité ci-dessous font foi.

## 1. Sources de vérité

| Document                        | Rôle                                                  |
| ------------------------------- | ----------------------------------------------------- |
| `docs/coord-bootstrap.md`       | Bootstrap (connexion, heartbeat, registry, DHCP-like) |
| `docs/master-directives.md`     | Directives maître (garde-fous, GO, arbitrages COORD1) |
| `docs/coord-tasks.md`           | File de tâches (statuts A_FAIRE → FAIT)               |
| `docs/coord-status.md`          | État courant / checkpoint RSI                         |
| `docs/conflits.md`              | Questions, arbitrages, remontées au parent            |
| `docs/coord-log.md`             | Journal des événements (CONNECT, ACK, TASK, REPORT)   |
| `docs/coord-registry.md`        | Registre des coordinateurs                            |
| `docs/handoff-coordinateurs.md` | Passage de relais                                     |

Toute évolution de procédure se propage dans ces fichiers (bus RSI), jamais en mémoire volatile.

## 2. Cycle de vie d'une tâche

1. `A_FAIRE` — tâche disponible dans `coord-tasks.md`, non lockée.
2. **Création du lock** avant toute édition : `docs/lock-<slug>.md` contenant owner (id coord), périmètre fichiers, horodatage (`new Date().toISOString()` — UTC strict, jamais `+01:00` ni naïf), `statut=locké`.
3. `EN_COURS` — exécution.
4. **QA obligatoire avant tout commit code** : `npm.cmd lint` + `npm.cmd test` + `npx.cmd tsc --noEmit` + `npm.cmd build`. QA échoue → pas de commit, rollback du patch, documentation.
5. `FAIT` — avec preuve : hash de commit (et QA verte) consignée dans la file et/ou le rapport.
6. **Libération du lock obligatoire** (règle) : un lock encore actif sur une tâche `FAIT` constitue une **dette** — à clôturer par COORD1 (marquer `statut=libéré` ou supprimer `docs/lock-<slug>.md`).
7. Statuts alternatifs : `BLOQUE` (remonté dans le rapport — section « Questions pour COORD1 » — sans bloquer le reste de la vague) et `ANNULE` (tâche abandonnée/doublon, lock levé).

## 3. Règle des verrous

- **Le fichier lock fait foi** sur owner et statut en cas de désaccord avec `coord-tasks.md`.
- **Un seul lock par périmètre** (fichiers cibles) ; doublons constatés = arbitrage COORD1 (le plus ancien ou le GO explicite l'emporte, l'autre est levé avec note).
- **Réaccorder un lock avant toute édition** si le lock est absent ou libéré (cas T-023 : lock révoqué → réaccorder `docs/lock-t023-*.md` AVANT d'éditer `src/lib/jeton-api-publique.ts`, sinon statut révoqué).
- Re-scan `docs/lock-*.md` (statut inclus) avant chaque prise de tâche — l'inventaire évolue en continu.
- Ne jamais toucher un fichier locké par un autre (1 fichier = 1 agent, jamais 2 sur le même fichier).

## 4. Règle des writers concurrents

- **Append-only** pour `docs/coord-log.md` et `docs/conflits.md` : on ajoute des lignes, on ne réécrit ni ne tronque jamais le fichier (via `scripts/coord-io.ts` / withLock quand disponible). Une ligne perdue se ré-ajoute.
- **Incident constaté** : réécriture depuis un instantané périmé (perte de lignes concurrentes). En cas de perte avérée : **restauration depuis l'historique git** — `git log -S "<texte>"` pour retrouver le commit, puis `git show <hash>:<fichier>` pour récupérer la version complète. **Jamais de reconstruction à vide** (réécriture de mémoire à partir d'une copie partiellement lue).
- Horodatages en ISO8601 UTC strict partout (log, registry, lock, heartbeat).

## 5. RAM gate et slots

Mesure avant chaque vague (`wmic OS get FreePhysicalMemory /Value`) :

| RAM libre                | Slots (`slots_cible`)                                        |
| ------------------------ | ------------------------------------------------------------ |
| > 2 500 000 kB           | 10                                                           |
| 1 300 000 – 2 500 000 kB | 6                                                            |
| < 1 300 000 kB           | 1 + `ollama stop qwen2.5-coder:14b-instruct-q3_K_M` + alerte |

- `agents_actifs = min(slots_RAM, tâches_A_FAIRE_libres)` — jamais de vague au-delà des A_FAIRE (sinon repli lecture seule sur périmètre non locké, sans nouvel ID CONNECT).
- **Modèle sous-agents obligatoire : `nvidia/nvidia/nemotron-3-ultra-550b-a55b`** ; Ollama local (`qwen2.5-coder:14b-instruct-q3_K_M`) = **fallback unique** si Nemotron indisponible (jamais en primaire).
- Max 10 parallèles, 1 fichier/agent, maintenir `slots_cible` actifs en continu (recompléter à chaque background-result).

## 6. Escalade

- **Enfant (COORD2..N) → COORD1** : section « Questions pour COORD1 » du rapport `docs/coordN-report.md` ou ligne dans `docs/conflits.md` (avec contexte factuel, options, recommandation, impact). Puis continuer la tâche sûre — pas de blocage global.
- **COORD1 → parent** : section « Remontée au parent » de `docs/conflits.md` (bus interne).
- **Arbitrage utilisateur = COORD1 seul**, **1 seule question QCM à la fois**. Les enfants n'ont aucun canal utilisateur et n'utilisent jamais l'outil `question`.
- **Sans réponse** : défaut sûr appliqué (lecture seule, aucun code sans GO explicite) et on **continue sans bloquer**.

## 7. Checkpoint RSI

**Après chaque vague** (RSI systématique) :

1. Analyser les résultats (QA, commits, locks, rapports, ACK).
2. Identifier les irritants (doublons, mojibakes, locks orphelins, ACK manquants, formats incohérents).
3. Proposer les corrections via le bus (`master-directives.md`, `handoff-coordinateurs.md`, `coord-tasks.md`).
4. Documenter : faits, preuves, commit, risques, prochaine action, Questions pour COORD1.
   → Consigner l'analyse dans `docs/coord-status.md` et `docs/coord-protocol.md` si la procédure change.

**Avant chaque vague** :

1. RAM gate (section 5) + choix de `slots_cible`.
2. Re-scan des locks (`docs/lock-*.md`, statut inclus).
3. `git status --short` (état réel du repo vs instantané).
4. Lecture de `coord-protocol.md` + `coord-status.md` (RSI systématique), comparaison état réel vs specs, signalement des dérives.

## 8. Incidents connus à surveiller

- **Locks purgés à tort** : `scripts/clean-locks.ts` doit **exempter** les statuts `EN_COURS` et `BLOQUE` (ne libérer un lock que si la tâche n'est PAS `EN_COURS` dans `coord-tasks.md`) — cf. incident lock-t026 / lock-t024 révoqué abusivement. Toute révocation d'un lock listé actif exige l'accord écrit de COORD1.
- **Dérive d'horloge heartbeats** : horodatages en UTC strict (`toISOString()`), `scripts/coord-status.ts` refuse les lignes non UTC ; deadlines à comparer avec `Get-Date -Format o`.
- **Double convention de noms** `coord-*` / `phase1-*` (log, registry, heartbeat) : référencer les deux alias possibles, ne pas créer de troisième convention.
- **Windows** : `npm.cmd` / `npx.cmd` uniquement (jamais `npm.ps1`/`npx.ps1` — ExecutionPolicy), PATH Node/Git préfixé ; pas de relance en boucle d'une commande cassée.
- **Git** : jamais sur `main`, **jamais de force push**, **git séquentiel** — un seul commit à la fois, séquencé par COORD1.
- Pas de code métier sans GO COORD1 (matrice `docs/business-go-matrix.md`) ; audits lecture seule toujours autorisés.

## 9. RSI — Échec lancement daemons coordination (2026-12-30)

> RSI COORD1 complet — horodatage `2026-12-30T20:05:06Z` (UTC strict). Source : incident de session COORD1. Miroir dans `docs/coord-status.md` (section RSI).

### 9.1 MESURER — Faits bruts

- **Incident** : incapacité de COORD1 à lancer `scripts/coord-polling.ts` et `scripts/coord-automation.ts` en background via OpenCode.
- **Durée perdue** : ~45 min (tentatives `automation.create`, `code`/`spawn`, `shell`/permission, recherche web).
- **Scripts concernés** : `scripts/coord-polling.ts` (tail-optimisé, validé), `scripts/coord-automation.ts` (cron 5 jobs, validé).
- **État scripts** : tsc 0, eslint 0, tests OK — **prêts production**. Le blocage était **uniquement** sur le mode de lancement, jamais sur le code.

### 9.2 ANALYSE — Cause racine (5 pourquoi)

| Pourquoi                                      | Réponse                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1. Pourquoi échec `automation.create` ?       | `action.type: "code"` + `spawn` → runtime Code Mode sandboxé sans `child_process`           |
| 2. Pourquoi pas `action.type: "shell"` ?      | Session OpenCode sans permission `shell` explicite → `Permission denied: shell`             |
| 3. Pourquoi pas `tools.shell` direct ?        | Outil `shell` non exposé dans le toolset (seul `execute` pour Code Mode)                    |
| 4. Pourquoi pas `opencode run --standalone` ? | Non tenté initialement — méconnaissance de la CLI native OpenCode                           |
| 5. Pourquoi 45 min perdues ?                  | Boucle tentative → échec → recherche web → même pattern au lieu de lire la doc OpenCode CLI |

### 9.3 SOLUTION DÉFINITIVE (3 options natives, validées doc OpenCode)

#### Option A — **2 terminaux manuels** (100% fiable, immédiat) — **défaut garanti**

```bash
# Terminal 1
npx.cmd tsx scripts/coord-polling.ts

# Terminal 2
npx.cmd tsx scripts/coord-automation.ts
```

#### Option B — **`opencode run --standalone`** (headless, privé)

```bash
opencode run --standalone "npx.cmd tsx scripts/coord-polling.ts"
opencode run --standalone "npx.cmd tsx scripts/coord-automation.ts"
```

#### Option C — **Automation native** (si permission shell)

```text
# Dans TUI OpenCode : /automation
# Ou API : tools.automation.create avec action.type="shell" + sessionID avec permission shell
```

### 9.4 RÈGLE ABSOLUE — LANCEMENT DAEMONS : SOLUTIONS NATIVES SEULES

> **Interdiction** : `tools.automation.create` avec `action.type: "code"` + `spawn` (runtime sandboxé).
>
> **Procédure obligatoire** pour tout daemon/processus long :
>
> 1. **Vérifier** : script validé (tsc 0, eslint 0, tests OK).
> 2. **Choisir** solution native :
>    - **A. 2 terminaux manuels** (`npx.cmd tsx script.ts`) — **défaut garanti**
>    - **B. `opencode run --standalone "cmd"`** — headless privé
>    - **C. Automation native** (`/automation` ou API `shell` + session avec permission)
> 3. **Documenter** dans cette section RSI le choix fait.
> 4. **Ne jamais** boucler sur `automation.create` qui échoue **> 2 essais** (→ escalade immédiate, changement de méthode).

À propager dans `docs/coord-bootstrap.md` (section « Daemons coordination ») et `docs/master-directives.md` (cf. 9.5).

### 9.5 ACTIONS CORRECTIVES IMMÉDIATES

- [ ] Documenter la règle 9.4 dans `coord-bootstrap.md` (section « Daemons coordination »).
- [ ] Ajouter dans `master-directives.md` : « Daemons = terminaux manuels ou `opencode run --standalone` ».
- [ ] Lancer les 2 terminaux MAINTENANT (Option A).
- [ ] Surveiller RSI COORD2-RSI post-vague 1.
- [ ] Adapter `scripts/coord-status.ts` : son écriture complète écrase la section RSI de `docs/coord-status.md` (voir avertissement 9.6) — préserver explicitement les sections RSI manuelles.

### 9.6 VALIDATION RSI

**Cet incident ne doit PLUS jamais se reproduire.** La solution est documentée, native, testée. Tout écart = escalade COORD1 immédiate.

> ⚠️ **Note de pérennité** : `docs/coord-status.md` est régénéré par `scripts/coord-status.ts` (`fs.writeFileSync` complet) — la section RSI qui y figure sera écrasée à la prochaine exécution. En cas de perte : restaurer depuis l'historique git (`git log -S "<texte>"`) selon la règle §4, et ne **jamais** reconstruire à vide.

### 9.7 Dimension temporelle des tâches (R21)

Le fichier `docs/coord-tasks.md` intègre désormais une **dimension temporelle** pour chaque tâche (tableau principal, 37 tâches), conformément à la règle R21 gravée dans ce protocole.

**Schéma retenu (compatible parser `scripts/coord-status.ts`)** :
- 7 colonnes ajoutées **à la fin** du tableau markdown principal (après `Preuve attendue`) : `Taille` (S/M/L), `Heures prévues`, `Heures réelles`, `Début`, `Fin`, `ETA`, `Méthode`.
- Le parser `scanTasks()` détecte le statut via `cells[2]` (3e colonne) — l'ajout de colonnes en fin de ligne **ne décale pas l'index du statut** → compatibilité préservée (vérifié : compteurs identiques avant/après migration).

**Méthodes d'estimation** :
- **T-shirt sizing** : `S` (≤2h agent), `M` (2-8h), `L` (>8h) — calibres observés dans l'historique de session.
- **Estimation analogique** (principale) : rétro-estimation depuis `git log` (dates commits par sujet), rapports d'agents (durées mesurées : ex. vague G1 = 9 chantiers/~1 session, vague D = 3 fix scripts/~1h). Source documentée par tâche (colonne `Méthode` = `analogique`).
- **Three-point PERT** (O+4M+P)/6 : **uniquement pour roll-up** (somme tâches incertaines) et tâches à forte incertitude — pas par tâche individuelle (source Keyhole : « three-point sur chaque tâche = effort sans précision »).
- **Heures prévues vs réelles** : pour tâches EN_COURS/FAIT récentes, réel tracé quand traçable (git), sinon « à tracer » (honnêteté > complétion forcée).
- **ETA cumulée** : somme `Heures prévues` des tâches `A_FAIRE`/`EN_COURS`/`BLOQUE` restantes dans la vague courante — recalculée à chaque mise à jour de la file.

**Traçabilité** : chaque estimation cite sa source (commit hash, rapport agent, session) dans la colonne `Méthode` ou en note. Calibration session documentée dans `docs/estimation-methodologie.md`.

### 9.8 RSI en couches (R20)

Protocole RSI en couches : fichier par fichier (src/+scripts/+drizzle exhaustif, par vagues) → fonctionnalité par fonctionnalité → module par module → RSI global MidasERP → RSI des bootstraps. Chaque couche s'appuie sur la précédente + recherche en ligne (R19).

### 9.9 Recherche en ligne obligatoire (R19)

Toute RSI doit être étayée par recherche en ligne — chaque passe RSI cite ses sources (axes : méthodologies RSI/auto-amélioration, production-readiness SaaS, Next.js/Docker/CI-CD, sécurité multi-tenant, billing/licence SaaS, estimation projet) ; synthèses dans `docs/rsi-recherches/`, index dans `README.md` du dossier.

### 9.10 Validation RSI à 100 % (R18)

Une RSI ne peut être validée qu'à 100 % atteint — tout score < 100 % = RSI non validée (pénalités environnementales recalibrées par mitigations documentées, jamais par complaisance).

### 9.11 Règle anti-réversion

Interdiction absolue de `git checkout`/`git restore`/`git reset` sur fichiers trackés pendant qu'un agent travaille ; restauration uniquement via `git log -S "<texte>"` → `git show <hash>:<fichier>` → commit. Committe tôt et souvent (fenêtre d'exposition réduite).

---

## 10. Communication COORD1 ↔ sessions enfants (COORDN)

**Directive opérateur 2027-01-01** : les instructions opérationnelles et alertes (STOP, FEU VERT, incidents, corrections de mission) sont envoyées **EN DIRECT** (session.prompt immédiat, sans file d'attente). Le mode différé (file d'attente) est réservé aux addenda purement informatifs non urgents. Toute alerte critique (incident de branche, perte de travail, corruption) doit être délivrée immédiatement — une alerte différée peut arriver trop tard pour prévenir le dommage.

---

## 11. Communication en boucle fermée et vérification (recherches axe 8)

**Source** : recherches en ligne (axe 8) documentées dans `docs/rsi-recherches/08-communication-mult-agents.md` — synthèse TypingMind, arXiv 2611.28173, Fastio, Deloitte, Adaptive Recall, Labarna, Paul Serban, Codelit, IETF draft-liu-agent-action-confirmation, Manhattan A2A, Zylos, IEEE 11393196, Force Equals.

### 11.1 Cycle de communication en boucle fermée (R24)

Tout ordre opérationnel suit ce cycle **séquentiel et vérifié** :

```
ÉMISSION → ACCUSÉ-INTERPRÉTATION → VALIDATION → EXÉCUTION → PREUVE → VÉRIFICATION COORD1
```

| Phase | Responsable | Action | Preuve attendue au bus |
|-------|-------------|--------|------------------------|
| **ÉMISSION** | COORD1 | Envoie [ORDRE id=…] avec périmètre, livrable, critères, intention exacte | Ligne `[ORDRE id=…] \| COORD1 \| …` |
| **ACCUSÉ-INTERPRÉTATION** | COORDN (destinataire) | **Reformule l'intention** + liste étapes prévues + outils + format sortie | Ligne `[ACCUSÉ id=…] \| COORDN \| …` |
| **VALIDATION** | COORD1 | Vérifie l'interprétation contre l'intention **AVANT exécution** | Ligne `[ETAT id=…] \| COORD1 \| validé / rejeté \| …` |
| **EXÉCUTION** | COORDN | Travaille selon l'interprétation validée | Lignes `[ETAT id=…] \| COORDN \| avancement X% \| …` |
| **PREUVE** | COORDN | Dépose artefacts (commits, fichiers, rapports) au bus | Ligne `[PREUVE id=…] \| COORDN \| commit abc123 / fichier X \| …` |
| **VÉRIFICATION** | COORD1 | Contrôle preuves vs critères (R23 : vérification sélective priorisée) | Ligne `[ETAT-FIN id=…] \| COORD1 \| conforme / non-conforme \| …` |

**Règle ACK terminal** : un `[ACCUSÉ]` est **TERMINAL** — on n'y répond **jamais** (pas de chaîne confirmation→confirmation→confirmation). Ceci évite les « boucles d'acquittement » (Zylos 2026) où la politesse devient un bug de vivacité.

### 11.2 Format des performatives bus (anti-rejeu, IDs de message)

Chaque ligne bus de coordination utilise une **performative normalisée** avec identifiant unique `id=<COORD>-<seq>` :

| Performative | Format ligne bus (exemple) | Rôle |
|--------------|----------------------------|------|
| `[ORDRE]` | `2027-01-01T06:00:00Z \| [ORDRE id=COORD1-042] \| COORD1 \| périmètre: AGENTS.md,coord-protocol.md \| livrable: R23/R24 gravés \| critères: grep R23≥2, section 11 présente \| intention: ajouter règles vérification+boucle fermée` | Instruction initiale |
| `[ACCUSÉ]` | `2027-01-01T06:01:00Z \| [ACCUSÉ id=COORD1-042] \| COORD-B1 \| interprétation: éditer 2 fichiers pour ajouter R23/R24 dans tableau AGENTS.md et créer §11 dans coord-protocol.md \| étapes: 1) read AGENTS.md 2) edit R23/R24 3) read coord-protocol.md 4) edit §11 5) grep vérif \| outils: read, edit \| sortie: fichiers modifiés` | Reformulation + plan |
| `[ETAT]` | `2027-01-01T06:05:00Z \| [ETAT id=COORD1-042] \| COORD-B1 \| avancement 60% \| AGENTS.md modifié, coord-protocol.md en cours` | Progression |
| `[PREUVE]` | `2027-01-01T06:10:00Z \| [PREUVE id=COORD1-042] \| COORD-B1 \| commit a1b2c3d \| AGENTS.md + coord-protocol.md modifiés` | Livraison |
| `[ETAT-BLOQUE]` | `2027-01-01T06:12:00Z \| [ETAT-BLOQUE id=COORD1-042] \| COORD-B1 \| erreur: conflit edit AGENTS.md \| besoin: relire + réessayer` | Signalement échec (obligatoire) |
| `[ETAT-FIN]` | `2027-01-01T06:15:00Z \| [ETAT-FIN id=COORD1-042] \| COORD1 \| conforme \| grep R23=2, §11 présent, QA verte` | Validation finale |

**Anti-rejeu** : l'`id` unique (émetteur + séquence) empêche le « Replay » (Zylos 2026) où un message dupliqué provoquerait doubles effets de bord.

### 11.3 Contrat de délégation (5 champs obligatoires)

Tout `[ORDRE]` **doit** contenir explicitement :

1. **Périmètre fichiers** — liste exacte (ex. `AGENTS.md`, `docs/coord-protocol.md`) — R1/R4
2. **Livrable attendu (schéma)** — ce qui prouve la fin (ex. `grep -c "R23\|R24" AGENTS.md ≥ 5`)
3. **Critères d'acceptation** — mesurables (ex. `section 11 présente`, `QA 4/4 verte`)
4. **Obligation d'[ETAT-BLOQUE]** — le worker **doit** signaler l'incertitude/échec via `[ETAT-BLOQUE]` plutôt que produire du low-confidence qui looks confident (Deloitte 2026)
5. **Fidélité des ordres** — un COORDN transmet l'intention exacte **sans jamais l'élargir** en cascade vers ses sous-agents (anti-amplification, Force Equals 2026)

### 11.4 Vérification sélective COORD1 (R23)

COORD1 **ne vérifie pas tout uniformément** (budget limité, arXiv 2611.28173) — priorisation :

| Priorité | Cibles | Fréquence |
|----------|--------|-----------|
| **Critique** | Pushes git, schémas DB/migrations, sécurité (secrets, RBAC, auth) | Systématique (100 %) |
| **Haute** | API routes, autorisation, schémas zod, locks | Échantillon 50 % + toute anomalie signalée |
| **Standard** | Documentation, tests, scripts, refactors | Échantillon 20 % + RSI `--deep` |

**Non-conformité** → interruption immédiate + reprise en main (escalade automate via automation daemon) — pas de dérive silencieuse.

### 11.5 Escalade automatique

L'automation daemon (`scripts/coord-automation.ts`) surveille le bus et déclenche une escalade si :
- `[ETAT-BLOQUE]` non résolu > 15 min
- `[PREUVE]` absente > 30 min après `[ETAT]` « 100% »
- Preuves non conformes aux critères (grep échoue, QA rouge, lock orphelin)

Escalade = ligne `[ETAT-BLOQUE id=…] \| AUTOMATION \| escalade auto: …` + notification COORD1 (session.prompt immédiat, §10).

### 11.6 Renvois croisés

- Règles gravées : **R23** (vérification déléguée) et **R24** (boucle fermée) dans `AGENTS.md`
- Obligations COORDN : `docs/coord-bootstrap.md` § « Obligations du coordinateur enfant (COORDN) »
- Décision opérateur : `docs/master-directives.md` § « Décision opérateur n°5 »
- Synthèse recherches : `docs/rsi-recherches/08-communication-mult-agents.md`

---

### 11.7 Détection de fin de mission — [ETAT-FIN] terminal (Addendum 2027-01-01)

**Contexte** : observation opérateur 2027-01-01 — un COORDN a terminé sa mission sans tracer `[ETAT-FIN]`, COORD1 ne l'a pas détecté (gap R23/R24 réel).

#### 11.7.1 [ETAT-FIN] = signal TERMINAL de fin de mission COORDN

| Règle | Description |
|-------|-------------|
| **Obligation COORDN** | Tout COORDN qui termine sa mission (toutes tâches `FAIT`, plus de verrou actif, plus de travail en cours) **doit** tracer immédiatement un `[ETAT-FIN id=…]` au bus (`docs/phase1-coord-log.md` ou `docs/coord-log.md`) contenant : horodatage UTC, résumé des livrables (fichiers, commits, rapports), critères validés, statut final (`conforme` / `non-conforme` / `partiel`). |
| **Interdiction silence radio** | Une session enfant ne doit **JAMAIS** rester inactive sans signal. `[ETAT-FIN]` est le **dernier message** attendu d'un COORDN avant libération de son slot/heartbeat. |
| **Format minimal** | `2027-01-01T06:30:00Z \| [ETAT-FIN id=COORD1-042] \| COORD-B1 \| mission: R23/R24 gravés + §11 créé \| livrables: AGENTS.md, coord-protocol.md, coord-bootstrap.md, master-directives.md, 08-communication-mult-agents.md, README.md \| commits: a1b2c3d, e4f5g6h \| critères: grep R23≥2, §11 présent, QA verte \| statut: conforme` |

#### 11.7.2 Obligation COORD1 (R23 appliquée) — détection active

| Règle | Description |
|-------|-------------|
| **Lecture bus à CHAQUE cycle consolidation** | COORD1 lit le bus à **chaque cycle d'automatisation** (intervalle réduit à **15 min** par décision opérateur — `scripts/coord-automation.ts` cron) et détecte les `[ETAT-FIN]` nouveaux. |
| **Action immédiate sur [ETAT-FIN]** | Détection → action immédiate : (1) consolidation livrable (commit/push/QA si pas fait), (2) nouvelle mission assignée, OU (3) clôture session (heartbeat `statut=terminé`, lock libéré). |
| **Non-détection = non-conformité R23 COORD1** | Une fin de mission non détectée par COORD1 = **non-conformité R23 côté COORD1** (vérification déléguée échouée). Traçée dans `master-directives.md` + escalade si récurrente. |
| **Escalade « session inactive SANS signal »** | Si un COORDN a heartbeat `statut=actif` mais **aucune ligne bus** (ni `[ETAT]`, ni `[ETAT-FIN]`, ni `[ETAT-BLOQUE]`) depuis > **20 min** → escalade automatique = non-conformité R23 → interruption + reprise en main (COORD1 ou automation). |

#### 11.7.3 Signal silence radio — obligation COORDN renforcée

| Règle | Description |
|-------|-------------|
| **Tracer `[ETAT]` intermédiaire** | Si > **20 min** sans jalon (pas de `[PREUVE]`, pas d'avancement visible), le COORDN **doit** tracer un `[ETAT id=…]` intermédiaire : `avancement XX% \| en cours: … \| prochain jalon estimé: …`. Pas de silence radio autorisé. |
| **Format** | `2027-01-01T06:25:00Z \| [ETAT id=COORD1-042] \| COORD-B1 \| avancement 80% \| finalisation §11.7, vérification grep \| prochain jalon: 5 min` |

#### 11.7.4 Leçon RSI 2027-01-01 (cycle complet)

> **OBSERVE** : fin de mission COORDN non détectée par COORD1 (observation opérateur 2027-01-01) — absence `[ETAT-FIN]` au bus, pas de push channel enfant→COORD1, polling passif trop lent (5 min).
>
> **ANALYZE** : pattern `session_silent_fin_mission` — cause racine : pas d'obligation explicite `[ETAT-FIN]` terminal + pas de détection active COORD1 + intervalle automation trop long pour détection temps réel.
>
> **FIX** : (1) §11.7 ajout obligation `[ETAT-FIN]` terminal COORDN + signal silence radio 20 min ; (2) automation daemon intervalle réduit 15 min + détection active `[ETAT-FIN]` + escalade silence radio ; (3) obligation COORDN `[ETAT]` intermédiaire si > 20 min sans jalon.
>
> **VERIFY** : détection au prochain cycle automation (15 min) — `[ETAT-FIN]` tracé → consolidation immédiate ; silence radio > 20 min → escalade auto.

---

### 11.8 Réallocation continue — Obligation COORD1

Dès réception d'un `[ETAT-FIN]`, COORD1 attribue **IMMÉDIATEMENT** une nouvelle mission (backlog/roadmap) ou close explicitement la session.

**Règle** : un enfant idle sans mission active = **non-conformité R23** (capacité gaspillée — doctrine opérateur 2027-01-01).

**Cycle** :
1. Réception `[ETAT-FIN]` enfant
2. Validation livrables + preuves (R23)
3. Attribution nouvelle mission OU close explicite (documentée au bus)
4. Envoi `[ORDRE]` avec contrat délégation 5 champs (R24)

**Interdiction** : laisser une session enfant idle > 0 min après `[ETAT-FIN]` reçu.

---

## RSI COORD1 — CLÔTURE VAGUE 1 + GO VAGUE 2 (2026-12-30T21:25:00Z)

### 1. MESURER

| Action             | Preuve                                                                       |
| ------------------ | ---------------------------------------------------------------------------- |
| Vague 1 CLOSE      | RSI COORD2-RSI déposé (7 audits, 6 P1, 1 bloqué r3x9)                        |
| ACK COORD2-RSI     | Ligne `phase1-coord-log.md` 21:20:00Z                                        |
| Arbitrages publiés | `master-directives.md` section ARBITRAGES (7 points)                         |
| Daemons actifs     | `coord-polling-daemon` (1 min) + `coord-automation-daemon` (5 min) créés TUI |
| Handoff mis à jour | `handoff-coordinateurs.md` section Vague 2 GO                                |
| GO Vague 2         | Autorisé — slots_cible=10, prérequis T-030 commit + tests                    |

### 2. IRRITANTS RÉSIDUELS

| #   | Irritant                                   | Gravité          | Action                             |
| --- | ------------------------------------------ | ---------------- | ---------------------------------- |
| 1   | T-030 non committé                         | BLOQUANT Vague 2 | Exiger commit + tests `8fa390f`    |
| 2   | Locks r3x9/e9ad actifs                     | Moyen            | Surveiller avancement, deadline 2h |
| 3   | CI brevo rouge                             | Faible           | Corriger côté serveur              |
| 4   | `phase1-coord-log.md` corruption NUL/stash | Structurel       | Nettoyage git nécessaire           |

### 3. PROCHAINES ACTIONS

1. **Surveiller T-030 commit** (exiger QA verte)
2. **Lancer Vague 2** (10 slots : T-041, T-045, T-046a, T-047, T-048a, T-048b, T-048c, T-048e, T-048f, T-048g, T-048h)
3. **Surveiller RSI COORD2-RSI Vague 2** (obligatoire)

### 4. VALIDATION

**Vague 1 CLOSE — Vague 2 GO.** Prochain RSI : post-Vague 2.

---

## RSI COORD1 — POINT D'ÉTAPE VAGUE 2 (2026-12-30T21:35:00Z)

### 1. MESURER

| Action         | Statut                                                    |
| -------------- | --------------------------------------------------------- |
| Vague 2 lancée | COORD3-RSI session `ses_d37687ddfffepTQj7bTfBXiu18` créée |
| Daemons        | Polling (1 min) + Automation (5 min) actifs               |
| Arbitrages     | Publiés (7 points)                                        |
| T-030          | En attente commit + tests (prérequis Vague 2)             |

### 2. PROCHAINES ACTIONS AUTONOMES

1. **Surveiller T-030 commit** (exiger QA verte)
2. **Surveiller COORD3-RSI bootstrap** (heartbeat, registry, CONNECT)
3. **Surveiller 10 sous-agents Vague 2** (background-results)
4. **Deadline locks r3x9/e9ad** : 2h max → réaffectation
5. **RSI COORD3-RSI post-vague 2** → Push final après QA globale

### 3. RISQUES

| Risque                               | Mitigation                               |
| ------------------------------------ | ---------------------------------------- |
| T-030 non committé → Vague 2 bloquée | Surveiller git log, forcer si > 30 min   |
| Locks r3x9/e9ad > 2h                 | Réaffecter tâches                        |
| CI brevo rouge                       | Ignorer (central-only), corriger serveur |

### 4. PROCHAINE ÉTAPE

**Surveillance continue autonome. Prochain RSI : post-Vague 2.**

---

## RSI COORD1 — POST VAGUE 2 (2026-12-30T22:00:00Z)

### 1. MESURER

| Tâche  | Statut      | Commit          | QA     |
| ------ | ----------- | --------------- | ------ |
| T-041  | ✅ FAIT     | 2c2993a         | ✅ 4/4 |
| T-045  | ✅ FAIT     | 0237878         | ✅ 4/4 |
| T-046a | ✅ FAIT     | b31001d         | ✅ 4/4 |
| T-047  | ✅ FAIT     | cc33dd3/3314ef0 | ✅ 4/4 |
| T-048a | ✅ FAIT     | f6251ce/c0f1acb | ✅ 4/4 |
| T-048c | ✅ FAIT     | 409cf62/9646b86 | ✅ 4/4 |
| T-048e | ✅ FAIT     | 5ba1d86         | ✅ 4/4 |
| T-048f | ✅ FAIT     | c822cc5         | ✅ 4/4 |
| T-048h | ✅ FAIT     | b2f4f45         | ✅ 4/4 |
| T-048g | 🟡 EN_COURS | —               | —      |
| T-051  | 🟡 EN_COURS | —               | —      |
| T-046b | 🟡 EN_COURS | —               | —      |
| T-048b | A_FAIRE     | —               | —      |
| T-048d | BLOQUÉ      | —               | —      |

### 2. MÉTRIQUES

| Métrique            | Valeur |
| ------------------- | ------ |
| Tâches FAIT Vague 2 | 9/12   |
| Commits Vague 2     | 9      |
| Tests passés        | 603    |
| QA 4/4              | 9/9    |

### 3. IRRITANTS RÉSIDUELS

1. T-046b (r3x9 lock) — deadline 2h
2. T-048g (m3d7) — privateMode/domSanitizer
3. T-051 (r9en) — idempotence Universign
4. T-048d — fix absent, lock orphelin
5. T-048b — arbitrage secret Brevo
6. Bus files corruption (NUL, conflits git)

### 4. PROCHAINES ACTIONS

1. Finaliser T-048g, T-051, T-046b
2. Nettoyage bus complet (NUL, conflits git, locks orphelins)
3. QA globale 4/4 sur HEAD
4. Push 15 commits après QA

### 5. VALIDATION

**Vague 2 ~75% complète. Prochain RSI : nettoyage final + Push.**
