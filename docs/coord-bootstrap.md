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

## Règles
- 1 agent = 1 fichier/module cible. Jamais 2 agents sur le même fichier.
- RAM gate avant vague :
  - > 2.5M KB : 10 agents max
  - 1.3M - 2.5M KB : 6 agents max
  - < 1.3M KB : 1 agent + ollama stop qwen2.5-coder:14b-instruct-q3_K_M + alerte
- Local qwen : 1 fichier/appel ; échec/timeout/mauvais format => bascule immédiate @architect.
- Windows : `npm.cmd`/`npx.cmd` uniquement, PATH Node/Git préfixé.
- Aucun code métier sans GO COORD1. QA avant commit code. Git séquentiel. Jamais `main`. Jamais force push. Pas de commit bruit.
- Questions/blocages : section "Questions pour COORD1" dans ton rapport, puis continue le sûr.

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
