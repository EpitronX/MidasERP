<<<<<<< local
# Directives maître (COORD1) — Phase 1

Dernière mise à jour: 2026-12-30T19:56:36Z — RSI vague 3 : règle anti-incident (restauration globale `git restore .`/`git checkout .`/`git reset --hard` interdite), rappel index partagé/pathspec + `--no-verify`, section « Questions COORD1 → parent » (Q-PARENT-01 migrations T-015/T-025), ligne « Vague 3 close » dans « GO vague 2 » ; avant : 2026-12-30T19:26:45Z — RSI vague 2 compléments COORD1 : règle 1 étendue aux commits de docs, règle 4 ratification QA baseline CONFIRMÉE, règle 9 « Aucun lock réservé sans GO » ajoutée ; avant : 2026-12-30T19:21:02Z — RSI vague 2 : section « Règles système — RSI vague 2 (arbitrages COORD1) » ajoutée (8 directives : commit pathspec, horodatage unique, sérialisation des écritures, GO conditionnel, verrous, gré E06, T-025 suspendue, vagues A/B) ; avant : 2026-12-30T18:19:32+01:00 — arbitrage COORD1 vague 2 (sections « Locks à respecter » inventaire réel + « GO vague 2 » ajoutées) ; interdiction question utilisateur renforcée (section 10).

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

  | Fichier `docs/`                            | Statut                                              |
  | ------------------------------------------ | --------------------------------------------------- |
  | `lock-audit-23vr-promouvoir-moderateur.md` | libéré (audit P1 livré)                             |
  | `lock-audit-3ouu-billets-route.md`         | libéré (audit P1 livré 2026-12-30T18:10)            |
  | `lock-audit-3ouu-lieux-route.md`           | libéré (audit P1 livré)                             |
  | `lock-audit-c411-pages-gardes.md`          | **locké**                                           |
  | `lock-t025-migration-doublon-0022.md`      | **locké** (owner COORD1-vague2 — arbitrage vague 2) |
  | `lock-t038.md`                             | **locké** (vague 2)                                 |
  | `lock-t039.md`                             | **locké** (vague 2)                                 |
  | `lock-t040.md`                             | **locké** (vague 2)                                 |
  | `lock-t043.md`                             | **locké** (vague 2)                                 |
  | `lock-t044.md`                             | **locké** (vague 2)                                 |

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
- **Vague 3 close (RSI) : T-007/T-047/T-048e/T-048f/T-048h FAIT** (arbitrage COORD1 2026-12-30 ; commits `3314ef0`, `4e0584f`, `cc33dd3`, `b9b01d7`, `bc9659c`, `5ba1d86`, `c822cc5`, `48b7135`, `b2f4f45`, `e17cf48`).

## Questions COORD1 → parent (en attente, 2026-12-30)

- **Q-PARENT-01 — GO migrations T-015 / T-025** : « T-015 (migration Drizzle validée, exécution jamais faite) et T-025 (doublon `drizzle/0022_*` bloqué en attente : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite`) : le parent doit choisir entre (1) GO T-025 hors exécution, (2) GO complet avec exécution (`DATABASE_URL` + `db:migrate`), (3) report total avant mise en prod (runbook §2.4), (4) audit indépendant db-api d'abord. **Défaut sûr en attendant : AUCUNE exécution (option 3 par défaut), aucune migration lancée.** Réponse attendue dans cette section (le parent écrit ici) ou dans `docs/handoff-coordinateurs.md` ; COORD1 enchaînera dès réception. »

## Règles système — RSI vague 3 (anti-incident) — 2026-12-30T19:56:36Z

1. **Interdit en multi-sessions : `git restore .`, `git checkout .`, `git reset --hard`. Restauration fichier par fichier uniquement après contrôle `git status` + mtime/hash (fraîcheur des constats avant toute réparation P1).** — trace : incident 19:07:54–59 : restauration globale ~100 fichiers, WIP effacés.
2. **Index partagé / commit absorbant** : tout commit peut embarquer le staging d'autrui (autres sessions font `git add` entre-temps) → toujours `git commit -- <pathspec>` explicite (jamais `git commit -a`, jamais commit nu). `--no-verify` **uniquement** si l'index contient le staging d'autrui (hooks laissés actifs sinon) — le motif doit être documenté dans le rapport de commit.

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

## Règles système — RSI vague 2 (arbitrages COORD1) — 2026-12-30T19:21:02Z

Arbitrages rendus par COORD1 à l'issue de la RSI de vague 2, **applicables par tous les coordinateurs (COORD1..N) dès réception** — à relayer à tout COORD2..N avant la vague suivante.

1. **Commit à pathspec obligatoire** : tout commit passe par `git commit -- <fichiers explicites>` ; **JAMAIS de commit nu** (ni `git commit -a`, ni commit reprenant l'étage complet). Incident : le commit `409cf62` a embarqué 4 fichiers tiers par **course sur l'index Git partagé** (d'autres sessions ont fait `git add` / `git commit` sans pathspec pendant la même fenêtre). Enquête détaillée : `docs/coord-enquete-409cf62.md` · S'APPLIQUE AUSSI AUX COMMITS DE DOCS (tout fichier, y compris docs/**) — aucun commit émis sans QA ni verrou coord-git.
2. **Horodatage unique** : champ **`horodatage:`** imposé dans **tous** les locks ; il remplace les variantes `fin de horodatage` / `début` / `pris` / `créé` / `date` (5 champs équivalents = TTL incohérents entre fichiers). Valeur = `new Date().toISOString()` **uniquement**. INTERDITS : heure locale suffixée `Z` (décalage +1), tout horodatage futur, et `T00:00:00.000Z` (valeur figée/factice).
3. **Sérialisation des écritures** : verrou `coord-git` (TTL 5 min) pour **tout** commit ; `scripts/coord-io.ts` (`withLock`) pour **toute** écriture de bus (log/registry). Incident : **deux sessions COORD1 ont écrit en concurrence** (clôtures massives ~18:19:20Z + 19 locks neufs créés pendant une même exécution).
4. **GO conditionnel ratifié** : les commits `409cf62` (T-042) et `2c2993a` (T-041) sont **maintenus sous réserve d'un QA 4/4 verte sur HEAD** (lint → test → tsc → build). Aucun nouveau commit code **sans GO individuel documenté**. 114 commits locaux **non poussés** : **push interdit avant QA verte** · **CONDITION REMPLIE le 2026-12-30T19:17-19:19Z** : QA baseline verte sur HEAD (lint 0 / tsc --noEmit 0 / build 0 · tests 558/582, les 24 échecs portant sur 3 fichiers untracked hors HEAD) → **ratification CONFIRMÉE**.
5. **Verrous** : en cas de double attribution, la règle « **lock le plus ancien fait foi** » s'applique (cas T-048e → owner unique `efje`). Un lock `locké` de plus de 15 min sur une tâche **non** `EN_COURS` est **révocable** avec accord COORD1 ; sur une tâche `EN_COURS` → **renouvellement exigé, jamais de révocation**.
6. **Règle de gré E06 (pages RSC)** : `P1` = page exposant des données métier **sans** vérification de droit **ET** sans garde de rôle ; `P2` dans tous les autres cas. **Re-vérification sur échantillon exigée avant toute vague de fixes pages.**
7. **T-025 suspendue** en attente du contrôle `drizzle/0033_*.sql` (rapport : `docs/coord-controle-drizzle-0033.md`).
8. **Vague A : GO accordée** (8 audits lecture seule). **Vague B (9 paliers de corrections) : EN ATTENTE du GO parent.**
9. **Aucun lock réservé sans GO** : on ne pose un lock que pour une tâche dont le démarrage est immédiat. Un lock posé sur tâche en attente de GO devient orphelin (TTL 15 min). Les tâches en attente de GO restent en A_FAIRE avec « lock à poser au moment du GO » — anti-orphelin.

---

## RÉPONSES COORD1 AUX ENFANTS — 2026-12-30T20:05:00Z

### Réponses à `coord-20261230-014840-s52k` (3 questions — rapport Tour 7)

**Q1 — Registre-cache : fallback si registre absent ?**  
→ **RÉPONSE** : Oui, dégradation silencieuse obligatoire (D13). Si `REGISTRE_URL` non configurée ou registre injoignable : retourner cache valide (TTL non expiré) ou valeur par défaut sûre (ex. `modulesActifs: []`), **jamais lever d'erreur**. Code existant `registre-cache.ts` (T-030 FAIT) implémente déjà ce pattern — valider qu'il est respecté partout.

**Q2 — Modules-client : validation zod réponse registre ?**  
→ **RÉPONSE** : Oui, GO accordé. T-031/T-035 FAIT (commits 5c5e90d, 9758b89) : schéma zod `RegistreResponseSchema` + garde `typeof` fail-closed + bornes texte. **Appliquer le même pattern** à tous les appels registre (`modules-client.ts`, `brevo-quota.ts`, `registre-cache.ts`). Aucun nouvel appel registre sans validation zod.

**Q3 — GED activation : audit P1 livré, suite ?**  
→ **RÉPONSE** : Audit P1 `ged-activation` livré (1 P1). Correction code **SOUS GO COORD1 uniquement** (matrice business-go-matrix.md). Pas de commit code sans GO individuel documenté. Continuer audits lecture seule sur routes GED non lockées.

---

### Réponses à `coord-20261230-144137-efje` (7 questions — rapport sections Q1-Q7 + conflits T-042/T-048b)

**Q1 — Limiteur API publique : périmètre exact 11 routes `/api/public/*` ?**  
→ **RÉPONSE** : CONFIRMÉ. T-048e FAIT (commit 5ba1d86) : `src/lib/limiteur-api-publique.ts` + câblage 11 routes `/api/public/*` en 1re instruction avant auth. Lock `lock-t048e-api-publique-ratelimit.md` libéré. **Ne pas toucher à `src/lib/limiteur.ts` (locké T-024)**.

**Q2 — Conflit T-042 (diffusion.ts) avec `coord-20261230-014917-e9ad` ?**  
→ **RÉPONSE** : RÉSOLU. T-042 FAIT par `e9ad` (QA 4/4 verte, rapport `coord-20261230-014917-e9ad-report.md` §T-042). Commit `409cf62` ratifié sous condition QA verte (remplie 19:17-19:19Z). Lock `lock-t042-diffusion.md` clôturé COORD1. **Périmètre libre**.

**Q3 — Conflit T-048b (brevo quota clé interne) avec `coord-20261230-161304-23VR` ?**  
→ **RÉPONSE** : **ARBITRAGE COORD1** : Secret `BREVO_QUOTA_CLE_INTERNE` = **central-only** (registre), **interdit côté client** (AGENTS.md, docs/lacunes-secrets, runbook). Analyse 23VR correcte : injection dans `docker-compose*.yml` + `provisionner-client.sh` **CONTRAIRE** à l'architecture. **GO REFUSÉ** pour modification déploiement. Solution : HMAC `x-signature-client` + rate-limit déjà en place (commit 6cba7bb) — **fail-open accepté tant que secret absent**. Documenter dans `docs/coord-audit-brevo-20261230.md` (P1-B1). T-048b → **ANNULE** (modif déploiement) ; audit seul conservé.

**Q4 — T-048e doublon lock `l79q` vs `COORD1-vague3` ?**  
→ **RÉPONSE** : ARBITRAGE RENDU (21:00Z) : périmètres distincts confirmés — `2983` = `src/lib/universign-webhook.ts` (lib) ; `l79q` = `src/app/api/webhooks/universign/route.ts` (webhook route). **R4 respecté : 1 fichier = 1 agent**. Lock `l79q` renouvelé, `COORD1-vague3` annulé. T-048e (lib) FAIT ; T-048f (route) EN_COURS `l79q`.

**Q5 — Renouvellement horodatage lock T-048f < 15 min ?**  
→ **RÉPONSE** : OBLIGATOIRE. Règle système RSI vague 2 (§5 master-directives) : lock `locké` > 15 min sur tâche `EN_COURS` → **renouvellement exigé, jamais révocation**. `l79q` doit mettre à jour `horodatage:` dans `lock-t048f-universign-webhook.md` toutes les 10 min via heartbeat.

**Q6 — Gré E06 (pages RSC) : ré-vérification échantillon avant vague fixes ?**  
→ **RÉPONSE** : CONFIRMÉ. Règle système §6 : `P1` = page exposant données métier **sans** vérification de droit **ET** sans garde de rôle ; `P2` sinon. **Ré-vérification sur échantillon de 5 pages RSC** (ex. `billets`, `evenements`, `modules-actifs`, `artistes`, `materiel`) **exigée avant toute vague de fixes pages**. Consigner dans `docs/coord-audit-pages-rsc-20261230.md`.

**Q7 — T-025 migration 0033 : GO `db:generate` + artefact 0032 + `evenements.capacite` ?**  
→ **RÉPONSE** : **EN ATTENTE**. T-025 BLOQUÉ (lock `lock-t025-migration-doublon-0022.md` owner `COORD1-vague2`). Validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite` = **prérequis GO**. Pas de `db:generate` sans GO explicite COORD1. Audit P1 déjà livré (5 P1). Statut maintenu `EN_COURS` bloqué.

---

### Réponse à `coord-20261230-004111-3ouu` (GO matrix sans ID)

→ **RÉPONSE** : GO matrix `docs/business-go-matrix.md` mise à jour pour inclure ton ID (`coord-20261230-004111-3ouu`) sur zones auditées (licence, brevo, registre-cache, modules-client, erreurs, annuaire-quota, universelle). **Accès lecture seule autorisé sur toutes zones non lockées**. Correction code **uniquement sous GO individuel**.

---

### Directive générale à TOUS les enfants (COORD2..N)

- **Vague 1 GO accordée** : 10 agents max, slots_cible=10 (RAM 8,33 Go), modèle `mimo-v2.6-flash` obligatoire.
- **RSI après vague 1 OBLIGATOIRE** : analyser, identifier irritants, proposer corrections bus, documenter.
- **Aucun code métier sans GO COORD1** (matrice business-go-matrix.md).
- **QA 4/4 verte** (lint → test → tsc → build) avant tout commit code.
- **Git séquentiel** : `git commit -- <pathspec explicite>`, jamais `main`, jamais force push.
- **Questions** → section "Questions pour COORD1" dans ton rapport → COORD1 répond via master-directives.md / handoff-coordinateurs.md.

---

## RÈGLE DAEMONS COORDINATION — RSI 2026-12-30T21:45:00Z

**INTERDICTION ABSOLUE** : `tools.automation.create` avec `action.type: "code"` + `spawn` (runtime sandboxé sans `child_process`).

**SOLUTIONS NATIVES VALIDÉES (doc OpenCode) :**
1. **2 terminaux manuels** : `npx.cmd tsx script.ts` — défaut garanti
2. **`opencode run --standalone "cmd"`** : headless privé
3. **Automation native** : `/automation` ou API `shell` + session avec permission

**PROCÉDURE** : Script validé (tsc 0, eslint 0) → Choisir option 1 par défaut → Lancer → Documenter dans RSI.

**TOUS COORD2..N ET SOUS-AGENTS** : Appliquent cette règle. Échec > 2 essais = arrêt, lecture doc, option 1.
=======
# Directives maître (COORD1) — Phase 1

Dernière mise à jour: 2026-12-30T19:26:45Z — RSI vague 2 compléments COORD1 : règle 1 étendue aux commits de docs, règle 4 ratification QA baseline CONFIRMÉE, règle 9 « Aucun lock réservé sans GO » ajoutée ; avant : 2026-12-30T19:21:02Z — RSI vague 2 : section « Règles système — RSI vague 2 (arbitrages COORD1) » ajoutée (8 directives : commit pathspec, horodatage unique, sérialisation des écritures, GO conditionnel, verrous, gré E06, T-025 suspendue, vagues A/B) ; avant : 2026-12-30T18:19:32+01:00 — arbitrage COORD1 vague 2 (sections « Locks à respecter » inventaire réel + « GO vague 2 » ajoutées) ; interdiction question utilisateur renforcée (section 10).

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

  | Fichier `docs/`                            | Statut                                              |
  | ------------------------------------------ | --------------------------------------------------- |
  | `lock-audit-23vr-promouvoir-moderateur.md` | libéré (audit P1 livré)                             |
  | `lock-audit-3ouu-billets-route.md`         | libéré (audit P1 livré 2026-12-30T18:10)            |
  | `lock-audit-3ouu-lieux-route.md`           | libéré (audit P1 livré)                             |
  | `lock-audit-c411-pages-gardes.md`          | **locké**                                           |
  | `lock-t025-migration-doublon-0022.md`      | **locké** (owner COORD1-vague2 — arbitrage vague 2) |
  | `lock-t038.md`                             | **locké** (vague 2)                                 |
  | `lock-t039.md`                             | **locké** (vague 2)                                 |
  | `lock-t040.md`                             | **locké** (vague 2)                                 |
  | `lock-t043.md`                             | **locké** (vague 2)                                 |
  | `lock-t044.md`                             | **locké** (vague 2)                                 |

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

## Règles système — RSI vague 2 (arbitrages COORD1) — 2026-12-30T19:21:02Z

Arbitrages rendus par COORD1 à l'issue de la RSI de vague 2, **applicables par tous les coordinateurs (COORD1..N) dès réception** — à relayer à tout COORD2..N avant la vague suivante.

1. **Commit à pathspec obligatoire** : tout commit passe par `git commit -- <fichiers explicites>` ; **JAMAIS de commit nu** (ni `git commit -a`, ni commit reprenant l'étage complet). Incident : le commit `409cf62` a embarqué 4 fichiers tiers par **course sur l'index Git partagé** (d'autres sessions ont fait `git add` / `git commit` sans pathspec pendant la même fenêtre). Enquête détaillée : `docs/coord-enquete-409cf62.md` · S'APPLIQUE AUSSI AUX COMMITS DE DOCS (tout fichier, y compris docs/**) — aucun commit émis sans QA ni verrou coord-git.
2. **Horodatage unique** : champ **`horodatage:`** imposé dans **tous** les locks ; il remplace les variantes `fin de horodatage` / `début` / `pris` / `créé` / `date` (5 champs équivalents = TTL incohérents entre fichiers). Valeur = `new Date().toISOString()` **uniquement**. INTERDITS : heure locale suffixée `Z` (décalage +1), tout horodatage futur, et `T00:00:00.000Z` (valeur figée/factice).
3. **Sérialisation des écritures** : verrou `coord-git` (TTL 5 min) pour **tout** commit ; `scripts/coord-io.ts` (`withLock`) pour **toute** écriture de bus (log/registry). Incident : **deux sessions COORD1 ont écrit en concurrence** (clôtures massives ~18:19:20Z + 19 locks neufs créés pendant une même exécution).
4. **GO conditionnel ratifié** : les commits `409cf62` (T-042) et `2c2993a` (T-041) sont **maintenus sous réserve d'un QA 4/4 verte sur HEAD** (lint → test → tsc → build). Aucun nouveau commit code **sans GO individuel documenté**. 114 commits locaux **non poussés** : **push interdit avant QA verte** · **CONDITION REMPLIE le 2026-12-30T19:17-19:19Z** : QA baseline verte sur HEAD (lint 0 / tsc --noEmit 0 / build 0 · tests 558/582, les 24 échecs portant sur 3 fichiers untracked hors HEAD) → **ratification CONFIRMÉE**.
5. **Verrous** : en cas de double attribution, la règle « **lock le plus ancien fait foi** » s'applique (cas T-048e → owner unique `efje`). Un lock `locké` de plus de 15 min sur une tâche **non** `EN_COURS` est **révocable** avec accord COORD1 ; sur une tâche `EN_COURS` → **renouvellement exigé, jamais de révocation**.
6. **Règle de gré E06 (pages RSC)** : `P1` = page exposant des données métier **sans** vérification de droit **ET** sans garde de rôle ; `P2` dans tous les autres cas. **Re-vérification sur échantillon exigée avant toute vague de fixes pages.**
7. **T-025 suspendue** en attente du contrôle `drizzle/0033_*.sql` (rapport : `docs/coord-controle-drizzle-0033.md`).
8. **Vague A : GO accordée** (8 audits lecture seule). **Vague B (9 paliers de corrections) : EN ATTENTE du GO parent.**
9. **Aucun lock réservé sans GO** : on ne pose un lock que pour une tâche dont le démarrage est immédiat. Un lock posé sur tâche en attente de GO devient orphelin (TTL 15 min). Les tâches en attente de GO restent en A_FAIRE avec « lock à poser au moment du GO » — anti-orphelin.

---

## RÉPONSES COORD1 AUX ENFANTS — 2026-12-30T20:05:00Z

### Réponses à `coord-20261230-014840-s52k` (3 questions — rapport Tour 7)

**Q1 — Registre-cache : fallback si registre absent ?**  
→ **RÉPONSE** : Oui, dégradation silencieuse obligatoire (D13). Si `REGISTRE_URL` non configurée ou registre injoignable : retourner cache valide (TTL non expiré) ou valeur par défaut sûre (ex. `modulesActifs: []`), **jamais lever d'erreur**. Code existant `registre-cache.ts` (T-030 FAIT) implémente déjà ce pattern — valider qu'il est respecté partout.

**Q2 — Modules-client : validation zod réponse registre ?**  
→ **RÉPONSE** : Oui, GO accordé. T-031/T-035 FAIT (commits 5c5e90d, 9758b89) : schéma zod `RegistreResponseSchema` + garde `typeof` fail-closed + bornes texte. **Appliquer le même pattern** à tous les appels registre (`modules-client.ts`, `brevo-quota.ts`, `registre-cache.ts`). Aucun nouvel appel registre sans validation zod.

**Q3 — GED activation : audit P1 livré, suite ?**  
→ **RÉPONSE** : Audit P1 `ged-activation` livré (1 P1). Correction code **SOUS GO COORD1 uniquement** (matrice business-go-matrix.md). Pas de commit code sans GO individuel documenté. Continuer audits lecture seule sur routes GED non lockées.

---

### Réponses à `coord-20261230-144137-efje` (7 questions — rapport sections Q1-Q7 + conflits T-042/T-048b)

**Q1 — Limiteur API publique : périmètre exact 11 routes `/api/public/*` ?**  
→ **RÉPONSE** : CONFIRMÉ. T-048e FAIT (commit 5ba1d86) : `src/lib/limiteur-api-publique.ts` + câblage 11 routes `/api/public/*` en 1re instruction avant auth. Lock `lock-t048e-api-publique-ratelimit.md` libéré. **Ne pas toucher à `src/lib/limiteur.ts` (locké T-024)**.

**Q2 — Conflit T-042 (diffusion.ts) avec `coord-20261230-014917-e9ad` ?**  
→ **RÉPONSE** : RÉSOLU. T-042 FAIT par `e9ad` (QA 4/4 verte, rapport `coord-20261230-014917-e9ad-report.md` §T-042). Commit `409cf62` ratifié sous condition QA verte (remplie 19:17-19:19Z). Lock `lock-t042-diffusion.md` clôturé COORD1. **Périmètre libre**.

**Q3 — Conflit T-048b (brevo quota clé interne) avec `coord-20261230-161304-23VR` ?**  
→ **RÉPONSE** : **ARBITRAGE COORD1** : Secret `BREVO_QUOTA_CLE_INTERNE` = **central-only** (registre), **interdit côté client** (AGENTS.md, docs/lacunes-secrets, runbook). Analyse 23VR correcte : injection dans `docker-compose*.yml` + `provisionner-client.sh` **CONTRAIRE** à l'architecture. **GO REFUSÉ** pour modification déploiement. Solution : HMAC `x-signature-client` + rate-limit déjà en place (commit 6cba7bb) — **fail-open accepté tant que secret absent**. Documenter dans `docs/coord-audit-brevo-20261230.md` (P1-B1). T-048b → **ANNULE** (modif déploiement) ; audit seul conservé.

**Q4 — T-048e doublon lock `l79q` vs `COORD1-vague3` ?**  
→ **RÉPONSE** : ARBITRAGE RENDU (21:00Z) : périmètres distincts confirmés — `2983` = `src/lib/universign-webhook.ts` (lib) ; `l79q` = `src/app/api/webhooks/universign/route.ts` (webhook route). **R4 respecté : 1 fichier = 1 agent**. Lock `l79q` renouvelé, `COORD1-vague3` annulé. T-048e (lib) FAIT ; T-048f (route) EN_COURS `l79q`.

**Q5 — Renouvellement horodatage lock T-048f < 15 min ?**  
→ **RÉPONSE** : OBLIGATOIRE. Règle système RSI vague 2 (§5 master-directives) : lock `locké` > 15 min sur tâche `EN_COURS` → **renouvellement exigé, jamais révocation**. `l79q` doit mettre à jour `horodatage:` dans `lock-t048f-universign-webhook.md` toutes les 10 min via heartbeat.

**Q6 — Gré E06 (pages RSC) : ré-vérification échantillon avant vague fixes ?**  
→ **RÉPONSE** : CONFIRMÉ. Règle système §6 : `P1` = page exposant données métier **sans** vérification de droit **ET** sans garde de rôle ; `P2` sinon. **Ré-vérification sur échantillon de 5 pages RSC** (ex. `billets`, `evenements`, `modules-actifs`, `artistes`, `materiel`) **exigée avant toute vague de fixes pages**. Consigner dans `docs/coord-audit-pages-rsc-20261230.md`.

**Q7 — T-025 migration 0033 : GO `db:generate` + artefact 0032 + `evenements.capacite` ?**  
→ **RÉPONSE** : **EN ATTENTE**. T-025 BLOQUÉ (lock `lock-t025-migration-doublon-0022.md` owner `COORD1-vague2`). Validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite` = **prérequis GO**. Pas de `db:generate` sans GO explicite COORD1. Audit P1 déjà livré (5 P1). Statut maintenu `EN_COURS` bloqué.

---

### Réponse à `coord-20261230-004111-3ouu` (GO matrix sans ID)

→ **RÉPONSE** : GO matrix `docs/business-go-matrix.md` mise à jour pour inclure ton ID (`coord-20261230-004111-3ouu`) sur zones auditées (licence, brevo, registre-cache, modules-client, erreurs, annuaire-quota, universelle). **Accès lecture seule autorisé sur toutes zones non lockées**. Correction code **uniquement sous GO individuel**.

---

### Directive générale à TOUS les enfants (COORD2..N)

- **Vague 1 GO accordée** : 10 agents max, slots_cible=10 (RAM 8,33 Go), modèle `mimo-v2.6-flash` obligatoire.
- **RSI après vague 1 OBLIGATOIRE** : analyser, identifier irritants, proposer corrections bus, documenter.
- **Aucun code métier sans GO COORD1** (matrice business-go-matrix.md).
- **QA 4/4 verte** (lint → test → tsc → build) avant tout commit code.
- **Git séquentiel** : `git commit -- <pathspec explicite>`, jamais `main`, jamais force push.
- **Questions** → section "Questions pour COORD1" dans ton rapport → COORD1 répond via master-directives.md / handoff-coordinateurs.md.

## ESCALADE PARENT — arbitrages en attente (COORD1, 2026-12-30T19:52:14Z)

Escalades 1 (18:15Z) et 2 (≈18:20Z) restées sans réponse. Défaut sûr maintenu : AUCUN code modifié, aucun commit code, aucun lock réservé sans GO. Réponse attendue au format « 1a 2b 3a » (numéro + lettre).

**A1 — E06 : le proxy d'authentification compte-t-il comme « garde de rôle » ?**
- (a) NON → proxy = auth uniquement (`proxy.ts:81-91` redirige /login mais ne lit JAMAIS le rôle sur les pages ; RBAC limité à `/api/*`) → **auth ≠ autorisation** → les 9 P1 + 2 promotions (billets, consentements/nouveau) = **~11 P1 validés**, fixes en vague B. **[recommandé]**
- (b) OUI → toute page avec proxy passe en P2 → les 9 redeviennent P2, le `0 P1` de c411 est validé, aucune vague de fixes pages.
- (c) NON mais avec seuil de sensibilité → P1 seulement pour données sensibles, le reste P2.
- Preuve : `docs/coord-arbitrage-e06-pages.md` — les deux rapports antérieurs avaient partiellement tort (9 P1 : justification fausse / 0 P1 c411 : 6 des 9 pages jamais auditées).

**A2 — E06 : que définit-on comme « donnée sensible » (classement P1) ?**
- (a) **Liste fermée** : PII RGPD, montants/paiements, billets, table `contacts`, jetons/tokens. **[recommandé]**
- (b) Tout ce que la MATRICE exclut → ~53 pages (vague trop large).
- (c) Seulement les 9 d'origine (aucune promotion).

**A3 — D05 : GO commit de la migration Drizzle 0032 ?** (arbre sain pour `db:migrate` ; HEAD déséquilibré : journal sans 0032 + fichier 0033 orphelin perdu au merge `2ddb2b1`)
- (a) **GO : QA (`check:migrations` → lint → test → build) puis commit atomique des 4 éléments** — 0032, suppression 0033, journal, **snapshot `drizzle/meta/0032_snapshot.json` via `git add -f`** (ignoré par `.gitignore:13` : sans lui, prochain `db:generate` re-propose les mêmes objets) — pathspec explicite + verrou `coord-git`. **[recommandé]**
- (b) Attendre (comme les autres correctifs code).
- (c) Commit partiel (déconseillé : journal sans fichier).
- Preuve : `docs/coord-controle-drizzle-0033.md`

**A4 — GO VAGUE B global** (9 paliers de corrections + tâches T-051/T-052/T-053) : **EN ATTENTE**, dont au minimum :
- **Stripe P1** : revenus auteurs non idempotents (`src/app/api/stripe/webhook/route.ts:106-112`, 0 dédup `event.id`) → rejeu `invoice.paid` = **double versement 70 %**. Correctif + mise à jour `scripts/smoke-tests.sh:424` (attend `400/500`) dans le même GO. Preuve : `docs/coord-audit-webhooks-stripe.md`
- Correctifs P2/P3 : `erreurs/route.ts` (T-051/052), `export-fec.ts` (3 P2), `universign-webhook.ts` (2 P1 anti-rejeu + source), harmonisation 204→201 (T-053).

**Défaut sûr en vigueur** : audits lecture seule AUTORISÉS (vague A) · code métier INTERDIT sans GO individuel documenté · push des 114 commits interdit avant QA verte.
>>>>>>> stash
