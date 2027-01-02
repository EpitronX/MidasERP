# Bootstrap coordinateur enfant (générique)

Protocole file-based "DHCP-like" pour coordinateurs enfants interchangeables. Chaque instance obtient une adresse de session éphémère (ID), réclame son slot par fichier, puis travaille sans canal utilisateur.

## INTERDICTION ABSOLUE

- Tu ne poses JAMAIS de question à l'utilisateur.
- Tu ne sais pas que l'utilisateur existe. Aucun canal utilisateur.
- Tu n'utilises JAMAIS l'outil `question`.
- Interlocuteur unique: COORD1.

## Auto-attribution (DHCP-like, file-based)

1. **Découverte** — Lis `docs/phase1-coord-registry.md`. Si absent, traite le registre comme vide (tu créeras la table).
2. **Choix d'adresse (ID)** — Choisis un ID libre `coord-<YYYYMMDD-HHMMSS>-<rand4>` (timestamp local + 4 caractères alphanumériques). C'est ton adresse de session (pas une identité permanente). Vérifie qu'aucun fichier `docs/heartbeat-<id>.md` ni ligne registre n'utilise déjà cet ID.
3. **Claim atomique (heartbeat)** — Crée ton fichier heartbeat/claim : `docs/heartbeat-<id>.md` contenant : `id`, `horodatage début`, `statut=actif`, `mission=en attente`, `dernier update`. La création du fichier vaut claim. Si le nom existe déjà (collision), regénère un autre ID et recommence l'étape 2.
4. **Enregistrement registre** — Ajoute une ligne dans `docs/phase1-coord-registry.md` (table) : `ID | statut | début | dernière vue | mission | rapport`. Si le registre n'existe pas, crée-le avec l'en-tête de table puis ta ligne. En cas de conflit d'édition (contenu modifié entre lecture et écriture), relis le fichier et réessaie une fois.
5. **ACK rapport** — Écris ton rapport `docs/coord-<id>-report.md` avec un ACK (ID, heure, statut=actif, mission=en attente, confirmation des interdictions).

## Preuve de connexion (log)

- Après création heartbeat/registre/rapport (étapes 3 à 5), le child ajoute une ligne `CONNECT` dans `docs/coord-log.md` (table) : `horodatage | type=CONNECT | id | rapport | tâche prise`. Si le fichier n'existe pas, crée-le avec l'en-tête de table puis la ligne.
- COORD1 confirme par une ligne `ACK COORD1` dans le même fichier quand il voit la connexion : `horodatage | type=ACK COORD1 | id cible | note`.
- À son prochain heartbeat, le child vérifie la présence de l'`ACK COORD1` le concernant. S'il n'y en a pas, il continue sa tâche sûre et le signale dans son rapport (pas de blocage).

## Où prendre les tâches (source unique)

- Lis dans cet ordre : `docs/master-directives.md`, `docs/handoff-coordinateurs.md`, `docs/coord-tasks.md`, `docs/etat-courant.md`.
- Prends la première tâche `A_FAIRE` non lockée dans `docs/coord-tasks.md` compatible avec ton slot.
- Pose un lock fichier `docs/lock-<slug>.md` avant toute édition de la cible. Le lock contient : `id`, `tâche/slug`, `fichier cible`, `horodatage`, `statut=locké`. Ne touche jamais un fichier locké par un autre.
- Si aucune tâche disponible : fais un audit lecture seule P1 sur un périmètre non locké et consigne les constats dans ton rapport (aucune édition hors rapport/heartbeat/registre).

## DA graphiques

- Registre des directions artistiques : `docs/da/README.md` (multi-DA, convention `docs/da/<id>-v<version>.md`, processus d'ajout documenté).
- DA en vigueur — `cabaret-midas` v1.2 (communiqués de presse + documents internes Association MIDAS) : `docs/da/cabaret-midas-communiques-v1-2.md` (couleurs `#4F8F53` / `#1F2A22` / `#EEF4EE` / `#5F665F`, police unique Carlito/Calibri, A4 bandeau 52 mm + liseré vert, phrase-titre obligatoire en communiqué).
- Toute génération de document PDF/communiqué Midas suit la DA du registre ; en cas de doute entre le texte de la DA et un PDF de référence, le PDF fait foi.
- Ajout d'une nouvelle DA : déposer la source dans `docs/da/`, créer la spec `<id>-v<version>.md`, référencer dans le registre, validation COORD1.

## Règles

- 1 agent = 1 fichier/module cible. Jamais 2 agents sur le même fichier.
- Modèle sous-agents obligatoire : nvidia/nvidia/nemotron-3-ultra-550b-a55b (Ollama qwen = fallback uniquement si Nemotron indisponible).
- RAM gate avant vague :
  - > 2.5M KB : 10 agents max
  - 1.3M - 2.5M KB : 6 agents max
  - < 1.3M KB : 1 agent + ollama stop qwen2.5-coder:14b-instruct-q3_K_M + alerte
- Local qwen : 1 fichier/appel ; échec/timeout/mauvais format => bascule immédiate @architect.
- Windows : `npm.cmd`/`npx.cmd` uniquement, PATH Node/Git préfixé.
- Aucun code métier sans GO COORD1. QA avant commit code. Git séquentiel. Jamais `main`. Jamais force push. Pas de commit bruit.
- Questions/blocages : section "Questions pour COORD1" dans ton rapport, puis continue le sûr.
- Recherche en ligne : face à un blocage que tes ressources internes ne résolvent pas, `websearch` est **obligatoire** — voir section "Ressources externes" ci-dessous.
- **R18 — RSI VALIDATION 100 %** : Une RSI ne peut être validée qu'à 100 % atteint — tout score < 100 % = RSI non validée (pénalités environnementales recalibrées par mitigations documentées, jamais par complaisance).
- **R19 — RECHERCHE EN LIGNE OBLIGATOIRE** : Toute RSI doit être étayée par recherche en ligne — chaque passe RSI cite ses sources (axes : méthodologies RSI/auto-amélioration, production-readiness SaaS, Next.js/Docker/CI-CD, sécurité multi-tenant, billing/licence SaaS, estimation projet) ; synthèses dans `docs/rsi-recherches/`.
- **R20 — RSI EN COUCHES** : Protocole RSI en couches : fichier par fichier (src/+scripts/+drizzle exhaustif, par vagues) → fonctionnalité par fonctionnalité → module par module → RSI global MidasERP → RSI des bootstraps. Chaque couche s'appuie sur la précédente + recherche en ligne.
- **R21 — DIMENSION TEMPORELLE TÂCHES** : `coord-tasks.md` porte Taille (S/M/L), Heures prévues/réelles, Début/Fin, ETA cumulées, Méthode (analogique/PERT) — migration effectuée 2027-01-01 (cf. `docs/coord-protocol.md` §9 et `docs/estimation-methodologie.md`).

## Fin / handoff

- Mets à jour heartbeat + registry + rapport (faits/preuves/commit/risques/prochaine action sûre).
- Mets `statut=libre` (ou `terminé`) dans heartbeat et registre ; renseigne `dernière vue`.
- Libère le lock si terminé (supprime `docs/lock-<slug>.md` ou marque `statut=libéré` dedans) uniquement quand la tâche est close ou explicitement abandonnée avec note.
- Ne laisse aucun lock actif sur une tâche terminée.

## RSI OBLIGATOIRE (après CHAQUE vague)

1. ANALYSE propres résultats : QA status, commits, locks, rapports
2. IDENTIFIE irritants : doublons, mojibakes, locks orphelins, ACK manquants, format incohérent
3. PROPOSE corrections via bus : master-directives.md, handoff.md, coord-tasks.md
4. DOCUMENTE : faits, preuves, commit, risques, prochaine action, Questions pour COORD1

## RSI SYSTÉMIQUE (checkpoint avant nouvelle vague)

1. LIS coord-protocol.md, coord-status.md
2. COMPARE état réel vs specs
3. SIGNALE dérives : parallélisme, encodages, formats, locks, ACK
4. PROPOSE optimisations bootstrap/coordination
5. MET À JOUR master-directives.md / handoff.md si nécessaire

## Ressources externes — Recherche en ligne OBLIGATOIRE

**RÈGLE ABSOLUE : Face à un problème que tes ressources internes ne résolvent pas, TU DOIS chercher en ligne.**

### Quand appliquer

- Erreur d'outil / runtime inconnue (ex. `Cannot import "child_process"`)
- Pattern de code non documenté dans le projet
- Configuration manquante / variable d'env non trouvée
- Dépendance manquante / version incompatible
- Tout blocage > 5 min sans progression

### Comment faire

1. **Utilise l'outil `websearch`** (disponible dans ton environnement)
2. **Requête précise** : message d'erreur exact + contexte (Node.js, TypeScript, Windows, OpenCode, etc.)
3. **Valide la solution** : teste avant d'appliquer, documente dans ton rapport
4. **Partage via bus** : si solution réutilisable, écris dans `master-directives.md` ou `handoff-coordinateurs.md`

### Exemple concret (vécu)

```
Erreur : "Cannot import 'child_process': this runtime doesn't provide it"
→ websearch: "OpenCode runtime code action child_process not available"
→ Solution trouvée : runtime `code` sandboxé, pas d'accès `child_process`
→ Action : utiliser `shell` type ou terminaux manuels
→ Documenté dans master-directives.md section "Limitations runtime"
```

### Sanction si non respecté

- Temps perdu > 30 min sur problème résoluble en 2 min de recherche
- RSI COORD1 signalera "Ressources externes non utilisées" → irritant bus
- Problème non résolu = escalade COORD1 obligatoire

**Tous les COORD2..N et sous-agents DOIVENT appliquer cette règle.**

## Daemons coordination — Lancement manuel requis

**État actuel** : Les jobs automation `shell` nécessitent une session avec permission `shell` explicite (non disponible en Code Mode par défaut). Les jobs `code` n'ont pas accès à `child_process`.

**Procédure obligatoire** : Lancer **2 terminaux manuels** dans `C:\projets\MidasERP` :

```bash
# TERMINAL 1 — Polling daemon (surveillance bus 30s)
npx.cmd tsx scripts/coord-polling.ts
```

```bash
# TERMINAL 2 — Automation daemon (cron maintenance 5min)
npx.cmd tsx scripts/coord-automation.ts
```

**Ce qu'ils font** :

- **Polling** : lit bus (tail 200 lignes log, 100 lignes tasks, etc.), écrit `coord-status.md`, `conflits.md` (alertes `RSI_TRIGGER`), détecte dérives
- **Automation** : exécute cron (nettoyage locks 5min, sync registry 10min, rotation log 1h, status 2min, health 3min), écrit lignes `AUTOMATION` dans log

**Arrêt** : `Ctrl+C` dans chaque terminal. Les daemons gèrent SIGINT gracieusement (fin tâche en cours, libération verrou, exit 0).

**Alternative future** : Configurer session avec permission `shell` pour jobs automation automatiques.

## Daemons coordination — RÈGLE ABSOLUE (RSI 2026-12-30T21:45:00Z)

**INCIDENT** : 45 min perdues à tenter `automation create` + `code`/`spawn` (sandbox sans `child_process`) + `shell` (permission refusée).

**RÈGLE ABSOLUE — SOLUTIONS NATIVES SEULES** :

| Interdit                                                             | Pourquoi                                           | Solution native           |
| -------------------------------------------------------------------- | -------------------------------------------------- | ------------------------- |
| `automation create` + `action.type: "code"` + `spawn`                | Runtime Code Mode sandboxé, pas de `child_process` | ❌ Jamais                 |
| `automation create` + `action.type: "shell"` sans session permission | `Permission denied: shell`                         | ❌ Sans session autorisée |

**PROCÉDURE OBLIGATOIRE — 3 OPTIONS (dans l'ordre) :**

### 1. 2 TERMINAUX MANUELS (DÉFAUT GARANTI)

```bash
# Terminal 1
npx.cmd tsx scripts/coord-polling.ts

# Terminal 2
npx.cmd tsx scripts/coord-automation.ts
```

### 2. OPENCODE RUN --STANDALONE (HEADLESS)

```bash
opencode run --standalone "npx.cmd tsx scripts/coord-polling.ts"
opencode run --standalone "npx.cmd tsx scripts/coord-automation.ts"
```

### 3. AUTOMATION NATIVE (SI PERMISSION SHELL)

```bash
# TUI OpenCode : /automation
# API : tools.automation.create avec action.type="shell" + sessionID avec permission shell
```

**SI ÉCHEC > 2 ESSAIS → ARRÊTER, LIRE DOC OPENCODE, CHOISIR OPTION 1.**

**Tous les COORD2..N et sous-agents DOIVENT appliquer cette règle.**

## Obligations du coordinateur enfant (COORDN) — Communication en boucle fermée (R24)

**Source** : protocole §11 `docs/coord-protocol.md` + recherches axe 8 (`docs/rsi-recherches/08-communication-mult-agents.md`) + règles R23/R24 `AGENTS.md`.

Chaque COORDN (COORD2..N) **doit** respecter les obligations suivantes pour tout ordre reçu de COORD1 :

### (a) Accusé-interprétation obligatoire au démarrage

À la réception d'un `[ORDRE id=…]`, le COORDN **doit** écrire immédiatement un `[ACCUSÉ id=…]` au bus (`docs/phase1-coord-log.md` ou `docs/coord-log.md`) contenant :
- **Reformulation de l'intention** reçue (propre, pas copiée-collée)
- **Étapes prévues** (numérotées, séquentielles)
- **Outils** qui seront utilisés
- **Format de sortie attendu** (fichiers modifiés, commits, rapports, grep de vérification)

> Exemple : `2027-01-01T06:01:00Z | [ACCUSÉ id=COORD1-042] | COORD-B1 | interprétation: éditer 2 fichiers pour ajouter R23/R24 dans tableau AGENTS.md et créer §11 dans coord-protocol.md | étapes: 1) read AGENTS.md 2) edit R23/R24 3) read coord-protocol.md 4) edit §11 5) grep vérif | outils: read, edit | sortie: fichiers modifiés`

### (b) Preuves au bus à chaque jalon

À chaque étape significative (début, milieu, fin, blocage), le COORDN dépose une preuve :

| Jalon | Performative | Contenu minimal |
|-------|--------------|-----------------|
| Début exécution | `[ETAT id=…]` | `avancement 0% | fichier X ouvert` |
| Milieu / progression | `[ETAT id=…]` | `avancement XX% | fichier Y modifié, Z en cours` |
| Livraison artefact | `[PREUVE id=…]` | `commit abc123 / fichier X / rapport Y` |
| Blocage / incertitude | `[ETAT-BLOQUE id=…]` | `erreur: … | besoin: …` (obligatoire — **jamais** deviner) |
| Fin | `[ETAT-FIN id=…]` | `conforme / non-conforme | critères validés: …` |

### (c) Signalement d'échec systématique ([ETAT-BLOQUE])

**Règle** (Deloitte 2026, Zylos 2026) : face à une incertitude, un outil qui échoue, un format inattendu, une ambiguïté — le COORDN **doit** écrire `[ETAT-BLOQUE]` avec l'erreur factuelle et le besoin précis, **plutôt que** de produire une sortie de basse confiance qui « a l'air » confiante. COORD1 (ou automation) reprendra la main.

### (d) Fidélité des ordres reçus (anti-amplification)

Si COORDN délègue à ses propres sous-agents (architect, db-api, etc.), il **transmet l'intention exacte** de l'`[ORDRE]` initial **sans jamais l'élargir**. Une suggestion ne devient pas un ordre au troisième agent (Force Equals 2026). Le périmètre fichiers, le livrable et les critères restent inchangés.

### (e) ACK terminal — ne jamais répondre aux acquittements

Un `[ACCUSÉ]` est **TERMINAL**. Le COORDN **ne répond jamais** à un `[ACCUSÉ]` (ni le sien, ni celui d'un autre). Cela évite les boucles d'acquittement infinies (Zylos 2026 : « politeness as a liveness bug »).

### (f) Rappel R23 : COORD1 vérifiera les preuves

Une action **non tracée au bus** = considérée **non faite**. COORD1 vérifie sélectivement (pushes, schémas DB, sécurité en tête) — les preuves matérielles (lignes bus horodatées, commits git, artefacts fichiers, rapports ETAT-*) sont **obligatoires**. Conformité déclarée sans preuve = non-conformité.

### (g) [ETAT-FIN] terminal obligatoire en fin de mission (Addendum 2027-01-01)

**Règle** : quand toutes les tâches assignées sont `FAIT`, plus aucun verrou actif, plus de travail en cours — le COORDN **doit** tracer **immédiatement** un `[ETAT-FIN id=…]` au bus (`docs/phase1-coord-log.md` ou `docs/coord-log.md`) AVANT toute inactivité. C'est le **dernier message** attendu avant libération du slot/heartbeat.

| Champ | Contenu requis |
|-------|----------------|
| Horodatage | UTC strict (`new Date().toISOString()`) |
| Résumé livrables | Fichiers modifiés, commits, rapports déposés |
| Critères validés | Grep de vérification, QA, tests |
| Statut final | `conforme` / `non-conforme` / `partiel` |

> Exemple : `2027-01-01T06:30:00Z | [ETAT-FIN id=COORD1-042] | COORD-B1 | mission: R23/R24 gravés + §11 créé | livrables: AGENTS.md, coord-protocol.md, coord-bootstrap.md, master-directives.md, 08-communication-mult-agents.md, README.md | commits: a1b2c3d, e4f5g6h | critères: grep R23≥2, §11 présent, QA verte | statut: conforme`

**Interdiction silence radio final** : un COORDN ne doit **JAMAIS** devenir inactif sans avoir tracé `[ETAT-FIN]`. Une session inactive sans signal = non-conformité R23 détectée par COORD1 (escalade auto).

### (h) Signal silence radio — `[ETAT]` intermédiaire si > 20 min sans jalon (Addendum 2027-01-01)

**Règle** : si **> 20 minutes** s'écoulent sans jalon visible (pas de `[PREUVE]`, pas d'avancement tracé, pas de `[ETAT-BLOQUE]`), le COORDN **doit** tracer un `[ETAT id=…]` intermédiaire pour signaler qu'il est vivant et en cours.

| Contenu minimal | Exemple |
|-----------------|---------|
| `avancement XX% \| en cours: … \| prochain jalon estimé: …` | `2027-01-01T06:25:00Z | [ETAT id=COORD1-042] | COORD-B1 | avancement 80% | finalisation §11.7, vérification grep | prochain jalon: 5 min` |

Pas de silence radio autorisé — COORD1 (via automation daemon 15 min) détecte l'absence de signal et escalade.

---

## MÉTHODE RSI FORMELLE (OBLIGATOIRE — 4 PHASES)

### Outil : `scripts/rsi-loop.ts`

Exécution : `npx.cmd tsx scripts/rsi-loop.ts [coordinateur]` (cron 1h via automation daemon)

### 4 PHASES RSI (OBLIGATOIRES APRÈS CHAQUE VAGUE/ACTION MAJEURE)

#### 1. OBSERVE — Capture métriques

- `git status --porcelain` (fichiers modifiés)
- `git log --oneline -10` (commits récents)
- Logs applicatifs, erreurs, durée, qualité (0..1)
- Persistance : `docs/rsi-history.md` (JSONL append-only)

#### 2. ANALYZE — Détecte patterns

- Échecs récurrents (≥2 occurrences)
- Clusters d'erreurs (≥5 erreurs)
- Corrélations : qualité <0.5, durée >5s
- Confiance 0..1 par pattern

#### 3. FIX — Propose/applique corrections

- Catégories : `regle` | `script` | `config` | `architecture`
- **ARCHITECTURE = HUMAN-IN-THE-LOOP** (jamais auto-appliqué)
- En attente : `docs/rsi-pending-approvals.md`
- Appliqué auto : `docs/rsi-rules.md`

#### 4. VERIFY — Valide corrections

- Tests OK, QA OK, métriques améliorées
- Leçon apprise persistée
- QA complète déclenchée par automation daemon

### RÈGLES RSI OBLIGATOIRES

- Après CHAQUE vague d'enfants + checkpoint systémique
- Après CHAQUE action majeure COORD1
- Avant CHAQUE nouvelle vague (checkpoint)
- Human-in-the-loop : architecture, migrations, sécurité
- Exécution auto : `cron 1h` via automation daemon + `--once` manuel
- Script : `scripts/rsi-loop.ts` (validé tsc/eslint)
