# Directives maître (COORD1) — Phase 1

Dernière mise à jour: 2026-12-30T18:19:32+01:00 — arbitrage COORD1 vague 2 (sections « Locks à respecter » inventaire réel + « GO vague 2 » ajoutées) ; interdiction question utilisateur renforcée (section 10).

**Vague 2 = stabilisation coordination (COORD1, 8 threads docs) — ACK COORD1 émis, registre fusionné, file resynchronisée, locks orphelins T-025/026/027 en réaffectation.**

**Vague 1 lancée 2026-12-30T15:30:00Z — 10 agents sur T-022→T-025, T-029→T-034** (modèle obligatoire `opencode-go/mimo-v2.6-flash` ; QA `lint + test + tsc + build` exigé par agent avant chaque commit ; 1 fichier/agent ; T-022 puis T-024 séquentielles — même `src/lib/limiteur.ts`).

**Vague 2 close 2026-12-30 — QA verte, 4 commits (09719d3, ff75eb0, 9b7e729, 10d9f45), prochaine vague = T-045, T-046a/b, T-047, T-048a..** (IDs T-035→T-038 demandés déjà pris dans `coord-tasks.md`/locks → renumérotés T-045→T-048 ; GO sécurité accordé sur `csv.ts`/`openreplay.ts` (fait : 09719d3, ff75eb0) ; arbitrage utilisateur sur `store/panier/rembourser` = **« corriger »** (vrai appel `stripe.refunds` + désactivation abonnement + RBAC) ; aucun push).

## Autorité
- COORD1 est maître/orchestrateur. COORD2..N exécutent ces directives.
- Canal: fichiers repo uniquement (pas de chat inter-session supposé).
- COORD1 ne termine jamais un tour sans action active.

## Scaling N coordinateurs
- Tout nouveau coordinateur utilise le prompt universel, s'auto-attribue un ID libre (COORD2..N), crée son rapport `docs/coordN-report.md` et son lock, et lit les directives avant toute action.
- COORD1 publie les directives et arbitre.

## Priorités actuelles (2026-12-30T18:13+01:00)
1. Finaliser QA + commit des P1 encore EN_COURS : T-024 (limiteur multi-instance Postgres, lock actif `lock-t024`), T-035 (durcissement modules-client, lock actif `lock-t035`), T-023 (révocation jetons — correctif sous GO COORD1, lock libéré) ; puis lancer les tâches A_FAIRE restantes (T-038→T-044, vague 2).
2. Réaffecter les locks orphelins T-025 / T-026 / T-027 (T-025 = BLOQUE en attente GO COORD1 sur doublon migration 0022 ; T-026/T-027 = FAIT, locks libérés — clôture file à confirmer).
3. Stabiliser l'infra coordination : registry JSON UTF-8, log rotation, heartbeat cleanup auto.
4. T-028→T-034 = largement traités : **T-028 FAIT** (audit P1 livré, correction code sous GO), **T-029 FAIT** (commit `6cba7bb`), **T-034 FAIT** (commit `cf7f511`) ; **T-030 / T-031 / T-032 / T-033 FAIT** (commit `5c5e90d`, locks libérés) ; **T-023 / T-024 EN_COURS** (seuls locks concernés encore ouverts : `lock-t024` actif, `lock-t023` libéré par COORD1 — correctif en attente de GO + design).
5. P1 sécurité restant sous GO COORD1 avant mise en production : licence/verifier (T-028 correction), brevo/reserver-envoi (P1-2 injection secret), registre-cache, modules-client, brevo-quota, erreurs, annuaire-quota.
6. Anciens blocages : T-004 FAIT (audit RGPD/GED livré), T-005 ANNULE (lot30 abandonné), T-007 FAIT (audit livré, correction code sous GO), T-010 FAIT (audit livré, lock libéré) — clôturés, ne plus prioriser.
7. Continuer audits lecture seule routes restantes non lockées en parallèle si slots libres.
8. Consolider docs lots + commits atomiques + push.

## GO métier (référence)
- Voir `docs/business-go-matrix.md` (GO explicite utilisateur, 4 zones, garde-fous).
- Sans preuve de GO dans la matrice: pas de code métier.

## Assignation
- COORD2..N: exécution par zones/fichiers assignés (ex. COORD2 Zones 1-2 Billetterie/scan + Paiements/cotisations/Stripe/webhook idempotence ; COORD3 Zones 3-4 Contacts/consentements RGPD + GED/signature). Locks distincts, 1 fichier/agent.
- COORD1: arbitrage, contrôle QA, intégration, résolution conflits.

## Garde-fous obligatoires
- Aucun push sur `main`, aucun force push.
- Aucune migration destructive / suppression de données.
- Aucun secret en code/log. Pas de bypass auth/RBAC.
- QA avant commit code: `npm run lint` + `npm test` + `npx tsc --noEmit` + `npm run build`.
- Si QA échoue: pas de commit, rollback du patch, documenter.

## Locks à respecter
- **Inventaire réel des locks (scan `docs/lock-*.md`, statut inclus) — instantané 2026-12-30T18:19:32+01:00** (re-scan obligatoire avant chaque nouvelle attribution, l'inventaire évolue en continu — nettoyage T-026 + création des verrous vague 2 en cours) :

  | Fichier `docs/` | Statut |
  |---|---|
  | `lock-audit-23vr-promouvoir-moderateur.md` | libéré (audit P1 livré) |
  | `lock-audit-3ouu-billets-route.md` | libéré (audit P1 livré 2026-12-30T18:10) |
  | `lock-audit-3ouu-lieux-route.md` | libéré (audit P1 livré) |
  | `lock-audit-c411-pages-gardes.md` | **locké** |
  | `lock-t025-migration-doublon-0022.md` | **locké** (owner COORD1-vague2 — arbitrage vague 2) |
  | `lock-t038.md` | **locké** (vague 2) |
  | `lock-t039.md` | **locké** (vague 2) |
  | `lock-t040.md` | **locké** (vague 2) |
  | `lock-t043.md` | **locké** (vague 2) |
  | `lock-t044.md` | **locké** (vague 2) |

- Anciens locks `docs/lock-lot22-*.md`, `docs/lock-lot23-*.md`, `docs/lock-lot25-*.md`, `docs/lock-lot30-*.md` : **absents du disque (levés/supprimés)** — ne plus les citer ni en créer de nouveaux sous ces noms. Leurs zones (communauté/auth/contributions ; configuration/initiale/connecteurs ; finance/budget/cotisations/échéances/financements/paiements ; prospection/support/webhooks/vitrine/recherche) restent couvertes par les règles de périmètre des audits : 1 fichier/agent, pas de chevauchement, re-scan `docs/lock-*.md` avant toute cible.
- Tout lock `coord2..N` actif.
- **Règle de vérité : les locks sont la source de vérité sur la colonne Owner/Statut de `coord-tasks.md` ; en cas de désaccord, le fichier lock fait foi.**

## GO vague 2 — 2026-12-30

- **Arbitrage COORD1 (vague 2) — 6 tâches GO, aucun statut `FAIT` rétrogradé, état réel confirmé** :
  - **T-025** → `EN_COURS`, owner **`COORD1-vague2`** (ex-`BLOQUE` ; blocage conservé en attente du GO COORD1 : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite`) ; lock `docs/lock-t025-migration-doublon-0022.md` réattribué (ancien owner `coord-20261230-160427-ff3b` conservé en historique).
  - **T-026** `FAIT` — `scripts/clean-locks.ts`, QA verte, commit `5c5e90d`.
  - **T-027** `FAIT` — `docs/phase1-coord-registry.md` UTF-8, `.utf16.bak` intact, commit `533e473`.
  - **T-031** `FAIT` — `src/lib/modules-client.ts`, commit `5c5e90d`.
  - **T-032** `FAIT` — `src/lib/brevo-quota.ts`, commit `5c5e90d`.
  - **T-033** `FAIT` — `src/lib/erreurs.ts`, commit `5c5e90d`.
  - Dérivées confirmées : **T-035** (ex-`T-031-bis`) `FAIT` commit `9758b89` ; **T-036** `FAIT` commit `1b70898` ; **T-037** `FAIT` commit `ded276e` ; **T-029** `FAIT` commit `6cba7bb` (lock `lock-t029-brevo-reserver.md` libéré puis retiré par nettoyage).
- **3 tâches à ne pas toucher (hors périmètre de l'arbitrage)** : **T-023**, **T-024**, **T-030**.
- **Ordre recommandé** : 1) T-025 dès le GO COORD1 (migration 0033) ; 2) fixes P1 code restants (T-041, T-042) ; 3) audits P1 (T-038, T-039, T-040, T-043, T-044) ; 4) RSI + contrôle des verrous orphelins.
- **Garde-fous inchangés** : 1 fichier/agent, QA `lint + test + tsc + build` avant commit, aucun push `main`, aucun force push, aucune suppression de données.

## Règles de contrôle
- 10 agents max/vague si RAM > 2 500 000 KB; 6 si 1.3-2.5M; 1 si <1.3M (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
- 1 fichier/agent. Pas de collision.
- Git séquentiel.
- Checkpoint temporel avant chaque vague: lire `docs/autonomie-state.json`, comparer heure (`Get-Date -Format o`) aux deadlines; appliquer défaut si timeout.

## Scheduler 10 slots (obligatoire)
- `slots_cible=10` si RAM > 2_500_000 KB, `6` si 1_300_000-2_500_000, `1` si < 1_300_000 (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
- Maintenir `slots_cible` agents actifs en continu. À chaque background-result, relancer immédiatement pour combler.
- File de priorité des slots: (1) correctifs P1 GO (fichiers distincts) (2) QA si code modifié (3) audits routes non lockées (4) audits P1 ciblés (5) docs/état/synthèse/rapports.
- Git séquentiel ne bloque pas les slots. Aucun tour sans >=1 agent actif.
- COORD1 vérifie rapports coord2..N; si un coord inactif >15 min sans lock actif, réassigner son périmètre.

## Modèle agents (COORD1 → enfants)
- Tous les sous-agents (architect, db-api, ui-next, biz-logic, devops-sec, qa-tests, explore, general) DOIVENT utiliser : **opencode-go/mimo-v2.6-flash**
- Ollama local (qwen2.5-coder:14b-instruct-q3_K_M) = FALLBACK UNIQUEMENT si mimo indisponible
- Cette directive s'applique aux coordinateurs enfants (COORD2..N) qui lancent des sous-agents

## Rapports attendus
- COORD2..N -> `docs/coordN-report.md` (ex. `docs/coord2-report.md`, `docs/coord3-report.md`)
Format minimal: timestamp ISO, action, fichiers, résultat, commit/push, blocage, prochaine action.

## 9. Protocole anti-incident sous-agents (obligatoire)

- **Anticipation Windows/PowerShell** : ne jamais invoquer `npm`/`npx` via `npm.ps1`/`npx.ps1` (ExecutionPolicy). Utiliser `npm.cmd`/`npx.cmd` (ou `node.exe` avec chemin absolu) avec `$env:PATH='C:\Program Files\nodejs;C:\Program Files\Git\cmd;'+$env:PATH`. Ne pas retenter en boucle une commande cassée.
- **Détection proactive** (à chaque checkpoint : retour thread + avant vague) : timeout, 429/rate-limit, échec outil, sortie invalide/incomplète, commande shell bloquée, lock stale, absence de progression, conflit de fichier, build/test/lint bloqué. Classer : `transitoire`, `environnement`, `format/protocole`, `métier/code`, `coordination`.
- **Correctif contrôlé** (si applicable) :
  1. Diagnostiquer la cause factuelle + fichier/commande impacté.
  2. Concevoir un correctif minimal, sûr et réversible dans les garde-fous.
  3. Formuler une instruction précise (1 agent = 1 fichier/module, commande exacte, résultat attendu, critère de validation).
  4. Appliquer strictement par l'agent propriétaire.
  5. Valider (test ciblé puis QA complète avant commit code).
  6. Consigner.
- **Escalade** : local `qwen2.5-coder` en échec outil/timeout/mauvais format => bascule immédiate `@architect` (`opencode/iceman-free`) avec contexte factuel. Hors garde-fous / risque métier / ambiguïté => consigner dans `docs/conflits.md`, appliquer le défaut sûr.
- **Propagation parent/enfants** : le coordinateur détecteur met à jour son rapport `coordN` et remonte au parent. COORD1 consolide `master-directives` (source de vérité) + handoff/état courant, puis diffuse la consigne. Les enfants relisent les directives avant nouvelle vague et appliquent la dernière version. Le parent ajuste le pilotage (réassignation des slots, pause du type d'agent défaillant, remplacement `@architect`, priorité aux correctifs environnement).

## 10. Chaîne de communication COORD1 <-> COORD enfants (strict, non ambigu)

- **Canal utilisateur = COORD1 uniquement.** COORD2..N (enfants, interchangeables) n'ont **AUCUN** canal utilisateur, ne savent pas que l'utilisateur existe, et n'ont **AUCUNE** légitimité à s'adresser à lui.
- **Interdiction absolue (COORD2..N)** : ne jamais utiliser l'outil `question` ni tout autre mécanisme de demande de validation/confirmation/arbitrage utilisateur. Ne jamais formuler une question destinée à l'utilisateur, même indirectement.
- **Remontée unique vers COORD1** : toute question / ambiguïté / arbitrage / besoin de validation / risque hors garde-fous est remontée **uniquement à COORD1** via fichiers repo, avec contexte factuel, options, recommandation et impact, dans l'un de ces canaux : `docs/coordN-report.md` (section `Questions pour COORD1`), `docs/conflits.md`, ou handoff dédié.
- **Décision** : COORD1 tranche seul. Si un arbitrage utilisateur est indispensable, **COORD1 seul** pose **une seule question QCM à la fois** à l'utilisateur, tranche, puis retransmet la consigne explicite à l'enfant (master-directives / handoff / prompt / mise à jour du rapport).
- **Exécution enfants** : COORD2..N exécutent uniquement les consignes reçues de COORD1. Sans réponse : appliquer le défaut sûr documenté et continuer sans bloquer.
- **Contrôle de lancement** : tout prompt de lancement d'un coord enfant DOIT inclure cette interdiction en tête. Tout coord sans ACK des directives récentes est considéré non aligné (à stopper/réaligner avant exécution).

## Ordre de mission COORD2-RSI — 2026-12-30T18:00:00Z
1. Terminer Vague 1 (10 agents sur T-022→T-025, T-030→T-034, T-028)
2. Exécuter RSI Vague 1 (métriques, irritants, corrections bus)
3. Lancer Vague 2 (10 agents sur T-035→T-044, 10 nouveaux locks)
4. RSI Vague 2
5. Continuer jusqu'à épuisement file A_FAIRE
6. Reporter métriques : commits, tests, durées QA, locks levés, ACK émis
## Règles bus RSI — 2026-12-30T17:19:31Z (k3m9, à relayer à tout COORD2..N avant vague suivante)
1. **UTC strict partout** : tout horodatage log/registry/lock/heartbeat en ISO8601 `Z` (jamais `+01:00`, jamais naïf). `scripts/coord-status.ts` refuse toute ligne non UTC.
2. **Append-only réel** : toute écriture de `phase1-coord-log.md` / `phase1-coord-registry.md` passe par `scripts/coord-io.ts` (withLock). Interdit de restaurer/tronquer : une ligne perdue se ré-ajoute, le fichier ne se réécrit jamais.
3. **ACK atomique** : un ACK COORD1 valide les 3 états ensemble — ligne `| ACK COORD1 |` dans le log, statut registry, et retrait de `EN_ATTENTE_ACK` côté agent. `scripts/coord-status.ts` doit calculer « ACK manquants » depuis les lignes du log (colonne ID), pas en dur.
4. **Cap slots** : `agents_actifs = min(slots_RAM, tâches_A_FAIRE_libres)`. Jamais de vague au-delà des A_FAIRE ; sinon repli lecture seule sur périmètre non locké, sans nouvel ID CONNECT.
5. **Nettoyage locks** : `scripts/clean-locks.ts` ne libère un lock que si la tâche correspondante n'est PAS `EN_COURS` dans `docs/coord-tasks.md`. Toute révocation d'un lock listé actif exige l'accord écrit de COORD1 (cf. lock-t024 k3m9 libéré abusivement 16:06:42 puis repris).
