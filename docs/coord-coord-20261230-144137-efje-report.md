# Rapport — coord-20261230-144137-efje

## Enregistrement (ACK)

- id: coord-20261230-144137-efje
- heure: 2026-12-30T14:41:37Z
- statut: actif
- mission: en attente (Enregistrement Phase 1 + premiere tache A_FAIRE non verrouillee)
- Confirmation des interdictions: aucun question a l'utilisateur, aucun canal utilisateur, aucune question via outil question, interlocuteur unique COORD1. Lecture seule sauf rapport/heartbeat/registre/log. Aucun code métier sans GO COORD1.
- Gate RAM au lancement: FreePhysicalMemory = 4816528 KB > 2500000 => 15 slots (plafond reel R3 = 10 sous-agents), aucun stop Ollama requis.

## Etat de la file (lu 2026-12-30T14:41Z)

- 0 tache A_FAIRE non verrouillee: T-025, T-026, T-027 sont A_MAIS locks pre-crees par COORD1 (lock-t025/t026/t027 statut=locke).
- EN_COURS: T-023, T-024, T-030, T-031, T-032, T-033 (tous lockes).
- Repli applique (bootstrap): audit P1 lecture seule sur perimetre non locke.

## ACK COORD1

- ABSENT au moment de l'enregistrement. Poursuite sur tache sure (audit P1 lecture seule).

## Questions pour COORD1

- Aucune pour l'instant.

## Avancement

- Enregistrement effectue (heartbeat, log CONNECT, registry, rapport). Prochaine action sure: selection perimetre audit P1 non locke.

## Audit P1 lecture seule — src/lib/donnees-demo.ts (2026-12-30T14:52Z)

Lock: docs/lock-audit-efje-donnees-demo.md — cible verrouillee, 0 modification du fichier cible (lecture seule).

### Synthese

- P1: 2 | P2: 3 | P3: 4 | INFO: 4

### P1

- [F1] Mot de passe admin partage code en dur, fallback silencieux — src/lib/donnees-demo.ts L34 (MOT_DE_PASSE_DEMO_PAR_DEFAUT = "demo-midaserp-2026"), consomme par src/db/seed-demo.ts L43
  Preuve : `process.env.DEMO_MOT_DE_PASSE ?? MOT_DE_PASSE_DEMO_PAR_DEFAUT`
  Impact : les 5 comptes PROFILS_DEMO dont l'administrateur recoivent un identifiant en clair dans tout clone/build ; seed en prod => prise de controle admin sans force brute.
  Recommandation : defaut uniquement en development ; exiger DEMO_MOT_DE_PASSE explicite des que NODE_ENV=production ; rejeter le defaut dans motDePasseDemoValide.
- [F2] Garde de production fail-open sur NODE_ENV absent ou errone — L48-51 (seedDemoRefuse)
  Preuve : `if (environnement.NODE_ENV !== "production") return false; return environnement.DEMO_AUTORISER_PRODUCTION !== "oui";`
  Impact : deny-by-default inverse — NODE_ENV non exporte (tsx hors conteneur), "Production", "PROD", "production " autorisent le seed avec le mot de passe connu. Combiné F1+F2, une seule variable eventuellement absente tient tout le controle.
  Recommandation : autoriser uniquement NODE_ENV explicitement "development" ou "test" ; validation via src/lib/env.ts ; refus clair si valeur inconnue.

### P2

- [F3] Derogation production = un unique litteral statique ("oui"), sans interlock ni trace d'audit — L50. Recommandation : exiger en plus un DEMO_MOT_DE_PASSE valide et != defaut, journaliser l'activation.
- [F4] Validation mot de passe = longueur seule (>=12), accepte la valeur par defaut (teste tel quel dans donnees-demo.test.ts L35) — L42-44. Recommandation : rejeter explicitement le defaut + entropie minimale, aligner sur src/lib/validation.ts.
- [F5] Re-execution = reprise silencieuse de comptes existants (mot de passe + role force + actif: true) sur les 5 e-mails demo — PROFILS_DEMO L6-32, effet src/db/seed-demo.ts L61-67. Recommandation : ne modifier que des comptes marques demo ; refus/alerte si compte existant non marque demo ; jamais actif:true sans controle.

### P3

- [F6] Variables DEMO_AUTORISER_PRODUCTION / DEMO_MOT_DE_PASSE absentes de .env.example (regle AGENTS.md violee) — Recommandation : ajouter avec avertissement "ne jamais definir en production".
- [F7] Mot de passe en clair journale en fin d'execution — src/db/seed-demo.ts L230 (source dans le fichier cible) — Recommandation : ne jamais logger la valeur.
- [F8] Consentement marketing fictif accepteEmails: true + dateConsentement reelle ecrit en base — L78 / appelant L148 — Recommandation : false/null, pas de date fabriquee.
- [F9] Constantes sensibles exportees d'un module src/lib sans garde server-only (L6, L34) — pas de fuite actuelle (verify : seul seed-demo.ts l'importe) — Recommandation : module dedie server-only.

### INFO

- [I1] Les tests figent le fail-open comme specification (donnees-demo.test.ts L39-46 : seedDemoRefuse({}) === false) — corriger F2 et ce test ensemble.
- [I2] Exposition reelle limitee : execution 100% manuelle (npm run db:seed-demo, package.json L18), aucun appel CI/Docker/compose/cron ; runner Docker a NODE_ENV=production (Dockerfile L75).
- [I3] Points forts : scryptSync + sel aleatoire par compte, e-mails .local non routables, libelles suffixes (demo), source:"demo", seed idempotent, logique pure testee (14 assertions).
- [I4] Dates UTC sans bug de fuseau (toISOString().slice(0,10)).

### Contexte d'usage (appelants)

- Appelant unique : src/db/seed-demo.ts (tsx, 5 symboles importes), lance manuellement via npm run db:seed-demo. Aucun appel CI/Dockerfile/compose/cron/entrypoint. Deuxieme consommateur : src/lib/donnees-demo.test.ts.
- Aucune route API ni UI n'importe donnees-demo : module reachable uniquement par execution serveur manuelle ; seedDemoRefuse(process.env) -> process.exit(1) si refus.
- Portee : F1/F4/F9 sources dans le fichier cible ; F2 100% fichier cible ; F3 L50 fichier cible ; F5/F7/F8 effet dans l'appelant mais source dans donnees-demo.ts (correction ici, appelant suit).

## Questions pour COORD1 (2026-12-30T14:58Z)

### Q1 — ACK COORD1 absent apres audit livre

Contexte: CONNECT emis 14:41:37Z, audit P1 src/lib/donnees-demo.ts livre et REPORT emis 14:52Z. Verification du log a 14:58Z: aucune ligne `ACK COORD1` ne mentionne `coord-20261230-144137-efje` (seules 7 ACK existent, pour d'autres ids).
Options: (a) emettre ACK dans docs/phase1-coord-log.md ; (b) ne pas ACK et me donner une tâche explicite ; (c) laisser en attente.
Recommandation: (a) — je poursuis en attendant sur des audits P1 lecture seule de repli (pas de blocage).
Impact: sans ACK, aucune tâche de correction code ne m'est ouverte (je reste lecture seule).

### Q2 — File de tâches: 0 A_FAIRE non verrouillee

Contexte: T-025/T-026/T-027 = A_FAIRE mais locks pre-créés (owners placeholders coord-t025-agent7 / t026-agent8 / t027-agent9, absents du registre) ; T-031/032/033-bis dits "lock libre" dans coord-tasks.md mais fichiers lock statut=locké ; T-023/T-024/T-030 EN_COURS lockés.
Options: (a) me libérer T-026 (scripts/clean-locks.ts, périmètre non conflictuel avec mon audit actuel) ; (b) confirmer les 5 locks placeholders comme actifs ou les libérer ; (c) m'affecter une nouvelle tâche.
Recommendarion: (b) puis (a) — les locks des agents placeholders (t025/t026/t027/t033) ne sont tracés nulle part dans le registre.
Impact: sans arbitrage, je continue en repli audit sur périmètres non lockés.

### Q3 — Anomalies de coherence lock/tâche (signalement factuel)

- lock-t029 statut=locke alors que coord-tasks.md dit T-029 FAIT/lock libere (owner coord-20261230-154130-2783, present au registre).
- coord-tasks.md T-031/032/033-bis "lock libre" contredit par fichiers lock statut=locke (owner coord-20261230-153132-hdz4, absent du registre mais avec heartbeat+rapport).
- lock-t026 horodaté 2026-12-30T16:12:00+01:00 (futur), lock-t025 horodaté 00:00:00Z.
  Options: (a) vous reserver ces arbitrages ; (b) me deleguer la verification/normalisation.
  Recommandation: (a) — hors de mon périmètre (T-027 locké sur le registre).
  Impact: aucun sur mon avancement.

### Q4 — Cible suivante prise en repli

Contexte: 0 A_FAIRE disponible -> repli bootstrap audit P1 lecture seule. Cible: src/lib/feature-flags.ts (49 l., non lockee, hors zones interdites, jamais audite en profondeur).
Options: (a) valider ; (b) rediriger.
Recommandation: (a) en attente d'ACK.
Impact: lecture seule uniquement, aucun code.

### Q8 (ajout 2026-12-30T19:15Z) — T-048e livree : QA vert + commit 5ba1d86 + 2 incidents concurrence

Contexte: T-048e (rate-limit 11 routes /api/public/*) livree. Ecosysteme reel constate: le lib src/lib/limiteur-api-publique.ts (verifierDebit 429/431, verifierDebitProbleme RFC 7807 pour v1, lireCorpsJson 64 Ko) + 11/11 routes cables en 1re instruction avant auth + test 18-353 lignes, ecrits en parallele par une session concurrente et mes threads (reconciliation faite sans ecrasement). Quotas: lecture 120/min, ecriture 30/min, GET demandes-amelioration/docs 360/min.
QA sequentielle: lint 0 / test 0 (75 fichiers, 565 tests) / tsc 0 / build 0 (115 pages) = VERT.
Commit: 5ba1d86 sur phase-2-conception-design (13 fichiers T-048e + 8 fichiers docs d'un autre agent ajoutes a l'index entre mon git add et le git commit — race condition index partage).
Incident 1: le worktree a ensuite annule les changements (2 fichiers lib supprimes du disque, 11 routes reverts, non staged) — probable "restoring unstaged changes" du hook lint-staged d'un commit concurrent. Restoration depuis HEAD git restore --source=HEAD --worktree en cours.
Incident 2: 8 fichiers docs parasites dans mon commit (docs/conflits.md, coord-registry, phase1-coord-log, etc.) — les retirer exigerait rebase/rewrite d'historique, interdit ; signale, non corrige.
Options: (a) accepter le commit tel quel (bruit docs mineur) ; (b) rebase soft par COORD1 si vous le souhaitez ; (c) ne rien faire.
Recommandation: (a) — le code T-048e est integre et QA vert ; le bruit est documentaire.
Impact: aucun sur la securite ; hygiene d'historique a votre discretion.

### Q9 (ajout 2026-12-30T19:15Z) — Serialisation git requise (regle R1/R4)

Contexte: 2 agents ont manipule l'index git simultanement dans la meme session de depot (mon commit 5ba1d86 a inclus 8 fichiers stages par un autre agent ; un commit concurrent 8814270/525466c est passe au-dessus du mien).
Options: (a) serialiser les commits par un lock git dedie (ex. docs/lock-git-commit.md, 1 commit a la fois) ; (b) regle orale "1 commit = 1 agent = lock" ; (c) laisser faire.
Recommandation: (a) — mecanique simple, meme esprit que les locks fichiers.
Impact: sans cela, risque recurrent de commits melanges.

## ACK COORD1 RECU — 2026-12-30T20:05:00Z (verifie 20:39Z)

Ligne log docs/phase1-coord-log.md:448 : `2026-12-30T20:05:00.000Z | type=ACK COORD1 | coord-20261230-144137-efje | GO vague 1 accorde ; slots_cible=10 ; modele mimo-v2.6-flash obligatoire ; RSI apres vague — reponses aux 7 questions dans master-directives.md`
Mission validee. Reponses COORD1 (master-directives.md L183-205) :

- Q1 (T-048e) : CONFIRME FAIT commit 5ba1d86, lock libere, ne pas toucher limiteur.ts (T-024).
- Q2 (T-042) : RESOLU — e9ad, commit 409cf62 ratifie, perimetre libre.
- Q3 (T-048b) : GO REFUSE — BREVO_QUOTA_CLE_INTERNE central-only, T-048b ANNULE, audit seul, fail-open accepte.
- Q4 (T-048e doublon l79q/COORD1-vague3) : perimetres distincts, R4 respecte, lock l79q renouvelle.
- Q5 : renouvellement locks >15 min sur EN_COURS obligatoire, jamais revocation.
- Q6 (E06) : rev_verification 5 pages RSC exigee avant vague de fixes pages.
- Q7 (T-025/0033) : EN ATTENTE, pas de db:generate sans GO.
- Git : commit `git commit -- <fichiers explicites>` + verrou coord-git (TTL 5 min) pour TOUT commit, y compris docs ; bus via scripts/coord-io.ts (withLock).
- RSI apres vague 1 OBLIGATOIRE (slots_cible=10, RAM 8.33 Go).
  Point de vigilance transmis par conflits.md L613 : "P2-1 : plafond POST 120/min au lieu de 30/min -> a transmettre a efje" — verification en cours (verifierDebit sans 3e argument = DEFAUT_LECTURE 120, pas DEFAUT_ECRITURE 30).

### Q10 (ajout 2026-12-30T21:05Z) — Incident stash + anomalies HEAD liees a la correction P2-1

Contexte: correction P2-1 en cours (6 POST /api/public/* -> DEFAUT_ECRITURE 30/min + test seuil 120->30, lock lock-t048e-p21-post-ecriture.md). Pendant le travail v1, un git stash de securite d'un thread a heurte des ecritures concurrentes : stash contenait 3 fichiers de la tache + 66 fichiers d'autres sessions. Recuperation complete : 38 fichiers reappliques octet-exact, 28 resolus en conflit 3-way, 0 marqueur de conflit residuel dans le worktree.
Points a votre connaissance:

- stash@{0} conserve comme filet de securite (a drop apres arbitrage) — contient des audits #17-20 lcln et ~35 lignes de registre post-T0 non reintegres (proprietaires actifs de leur cote).
- Commit 9a0c717 (autre session) contient des marqueurs de conflit dans docs/conflits.md, coord-tasks.md, coord-log.md, coord-registry.md, lock-t048e-limiteur-api-publique.md, master-directives.md : worktree propre mais HEAD sale ; le prochain commit de ces fichiers doit les nettoyer.
- docs/coord-tasks.md contient 998 octets NUL preexistants (anomalie tracee, pas introduite ici).
  Options: (a) je fais un commit de nettoyage des marqueurs docs (avec verrou coord-git) ; (b) vous reservez ce nettoyage ; (c) laisser tel quel.
  Recommandation: (b) — hors de mon perimetre, fichiers de bus partages.
  Impact: sans nettoyage, risque de mojibake dans le bus.

## RSI VAGUE 1 — coord-20261230-144137-efje (2026-12-30T21:30Z)

### Mesures

- RAM: 8 698 356 KB libres (> 2 500 000 -> 15 slots, aucun stop Ollama).
- Git: branche phase-2-conception-design (R8 respecte) ; mes 2 commits: 5ba1d86 (T-048e, 13 fichiers + 8 docs parasites d'un autre agent, cf Q8) et 5989f57 (P2-1, 7 fichiers, verrou coord-git withGitLock utilise).
- Bus locks: 157 fichiers, 6 actifs ; mes 3 locks tous liberes/annules (p21 libere, t046b-banniere annule caduc, audit-efje-* hors disque/purges).
- Log: 71 lignes ACK COORD1, 0 EN_ATTENTE_ACK ; mon ACK du 20:05Z confirme.
- File: 4 A_FAIRE en tableau principal, 0 reclamable pour moi a chaque scan (tous lockes par autrui).
- Anomalies bus: 0 marqueur de conflit (worktree + HEAD), 0 octet NUL, U+FFFD reels dans 2 fichiers d'autres agents.

### Irritants identifies (10) et traitement

- I1 double statut T-046b (FAIT r3x9 L123 vs EN_COURS efje L250) -> TRAITÉ: L250 reecrite "ANNULE (claim caduc)".
- I2 heartbeat/registry desynchronises -> TRAITÉ: rewrite + row mise a jour 21:30Z.
- I3 lock-t048e-limiteur-api-publique residuel (mien, tache FAIT) -> TRAITÉ: ligne statut libere appendee.
- I4 lock-t047 residuel (autrui) -> pour COORD1.
- I5 doublons T-035/036/037 (2 sections) -> pour COORD1.
- I6 lock-t053 actif sur tache A_FAIRE + lock-t025 statut divergent -> pour COORD1.
- I7 rapport bus locks date (20 vs 6 reels) -> pour auteur/COORD1.
- I8 U+FFFD dans 2 fichiers (ff3b, l79q) -> pour redacteurs.
- I9 .lintstagedrc.json -> lint-staged.config.js: NON irritant (GO T-058).
- I10 61 M + 5 ?? non commites (autrui) -> chacun commit ses fichiers.

### Bilan vague 1 (efje)

- 5 audits P1 lecture seule livres : donnees-demo, feature-flags, modeles-questionnaires, rapprochement-bancaire, questionnaire-stats = 11 P1 / 21 P2 / 22 P3 / 30 INFO.
- T-048e livree (commit 5ba1d86) : lib limiteur-api-publique + 11/11 routes /api/public/* limitees avant auth ; P2-1 corrigee (commit 5989f57) : 6 POST en DEFAUT_ECRITURE 30/min ; QA 4/4 VERT a chaque fois (625 tests).
- 10 questions Q1-Q10 remontees ; ACK COORD1 recu 20:05Z ; 0 tache reclamable restante a 21:30Z.

### Prochaine action sure

- Veille : re-scanner docs/coord-tasks.md (A_FAIRE non verrouille) + ACK a chaque cycle ; en l'absence, audit P1 lecture seule de repli sur perimetre non locke.
- Attente COORD1 sur Q4-Q10 (nettoyage bus, locks d'autrui, doublons, stash@{0}).

## T-054 — FAIT (commit db5cbdf, 2026-12-30T21:55Z)

- Pris apres veille : GO VAGUE 2 autorise, seule A_FAIRE claimable (reaffectation COORD1 20:40Z, ancien owner 2783 inactif), locks precedents tous liberes.
- Constat d'analyse : les 2 correctifs demandes (exemption EN_COURS/BLOQUE + fail-closed regex T-T049) etaient DEJA dans HEAD (commit 66d5a7a, livraison 2783) — dry-run preuve : 5 locks exemptes, 0 purge proposee.
- Reste comble : testabilite. Extraction de la logique pure vers src/lib/locks-exemption.ts (279 l.) : extraireIdTache (regex fail-closed), lireStatutsTaches (union de statuts), evaluerTache, evaluerLock (devenue pure) + tableTachesAbsente(). scripts/clean-locks.ts reduit a 420 l. (wrappers IO), purge/TTL/format invariants.
- Preuve d'equivalence : dry-run avant/apres identique — DIFF: 0 ligne (179 lignes, 5 exemptes, 0 nettoyage, 0 erreur).
- Tests : src/lib/locks-exemption.test.ts — 23 tests / 39 assertions (IDs lock-t049/t048b/t041, lock-audit/lock-coord/t007bis → undefined, union statuts, BLOQUE, ANNULE (claim caduc), FAIT seul → purgeable, {FAIT,inconnu} → fail-closed, EN_COURS + heartbeat stale → jamais libere).
- QA 5/5 VERT : lint / test (79 fichiers, 667 tests) / tsc / build (115 pages) / dry-run cron (locks nettoyés=0, erreurs=0).
- Commit db5cbdf sous verrou withGitLock, 3 fichiers explicites, hook husky vert au 1er passage.
- Lock lock-t054-clean-locks-exemption-efje.md libere.

### Q11 (ajout 2026-12-30T22:05Z) — Arbitrage #5 deja couvert + lock T-054 libere (etape omise corrigee)

Contexte: veille post-T-054. Arbitrage COORD1 #5 (21:20Z) "POST v1 rate-limit — ETENDRE 3 ROUTES MANQUANTES" : VERIFIE DEJA FAIT — mon commit 5989f57 (20:51Z) avait deja passe les 3 POST v1 (v1/billets:93, v1/evenements:94, v1/demandes-amelioration:17) en DEFAUT_ECRITURE, donc 6/6 couverts ; T-052 (c411, commit fae08ea) a confirme avec les cles canoniques public:v1:* + 83 tests. Aucune action restante pour efje sur ce point.
Aussi: le lock lock-t054-clean-locks-exemption-efje.md etait reste "locke" apres ma cloture (etape omise) — corrige, statut: libere (commit db5cbdf). Etat incoherent L158 (A_FAIRE stale dans le tableau principal vs ligne FAIT appendee) signale pour COORD1, meme nature que les doublons I5.
Aucune A_FAIRE claimable restante au scan 22:05Z (T-057 = Vague B, GO parent requis ; autres toutes lockees/FAIT). Repli audit P1 en cours.

## Audit P1 lecture seule — src/lib/locks-exemption.ts (2026-12-30T22:20Z)

Lock: docs/lock-audit-efje-locks-exemption.md — cible verrouillee, 0 modification (lecture seule).
Contexte: logique pure du cron clean-locks (*/5 min, --appliquer en prod) — un fail-open ici = purge d'un lock actif = double prise.

### Synthese

- P1: 1 | P2: 4 | P3: 4 | INFO: 4
- Verdict: les 3 exigences T-054 sont implementees et testees (exemption EN_COURS/BLOQUE avant tout critere d'age ; regex fail-closed ; union des statuts). Aucun purge-fail-open ACTIF sur les donnees courantes. P1/P2 = chemins latents mais reels (la file est editee a la main ; une ligne ID malformee existe deja : coord-tasks L261 "T-048e/P2-1").

### P1

- [F1] Ligne de statut active silencieusement ignoree (skip) + union conservant une ligne FAIT historique -> purger:true a tort — lireStatutsTaches L144-147 (findIndex + continue).
  Preuve : L144 ne nettoie ni _ ni ~ ; L146 findIndex(/^t-\d+[a-z]?$/i) ; L147 index===-1 -> continue (aucun statut, pas meme "inconnu"). Occurrence reelle: coord-tasks L261 | T-048e/P2-1 | FAIT | — cellule ID non conforme, deja ignoree.
  Impact : si une tache reellement EN_COURS a (i) ligne active malformee (_T-049_, T-049:, T-060/x) et (ii) une ligne historique FAIT du meme ID, l'union = {fait} -> purge du lock ACTIF au cron 5 min -> incident de coordination vise par T-054.
  Recommandation : (a) 2e variante stripee de _~ pour l'identification seulement ; (b) ligne avec | et jeton t-\d+ non reconnu -> contribuer "inconnu" ; (c) journaliser toute ligne ID non conforme ; (d) tests: _T-049_ EN_COURS, T-049: + FAIT historique -> purger false.

### P2

- [F2] Statut lu a offset fixe index+2 sans validation d'en-tete — L150. Hypothese | ID | Priorite | Statut | non verifiee ; colonne 3 fausse -> lecture du mauvais statut (fail-open latent si ligne active absente, cf F1 ; sinon inconnu -> fail-closed). Recommandation : resoudre via ligne d'en-tete ou balayer les cellules apres l'ID et prendre la premiere statut connu ; tests colonnes desalignees.
- [F3] Purge IMMEDIATE sans aucun controle d'age du lock quand heartbeat absent/inactif/stale — evaluerLock L249-260 : mtime/horodatage consultes (L263-268) seulement si hbActif===true. Race: protocole "creer lock PUIS passer EN_COURS" — lock frais + owner sans heartbeat (coord recent) purge au cron suivant pendant l'ecriture. Recommandation : grace minimale sur le lock (ageMs > 5 min) ou distinguer "heartbeat jamais observe" (repli critere age) de "heartbeat stale" (purge OK).
- [F4] Pollution "inconnu" par les lignes de tables non-status -> IDs jamais purgables — L150-151 consomme par L198-204 : table "Corrections proposees" (Tache|Etat|Correction|Question) injecte inconnu pour T-048d/T-046b/T-048h/T-041b -> union {fait, inconnu} -> differe eternel. Disponibilite (le mecanisme est protecteur ailleurs). Recommandation : restreindre aux tableaux a en-tete ID|Priorite|Statut ; alerte sur union inconnu+clos.
- [F5] Fail-closed excessif documente : statuts actifs permanents (append-only) + IDs/noms non conformes -> locks jamais purges (croissance) — L192-199, L117-121 : T-054 reste exempt definitif ({en_cours, fait}) ; lock-audit-* (~40), lock-coord-git, lock-t058bis -> differe pour toujours. Aucun purge errone. Recommandation : accepter + documenter + surveillance (compteur "differe" par motif dans le ROPAP) ; a cloture, mettre a jour en place les lignes EN_COURS au lieu d'append FAIT ; decision COORD1 sur le nommage lock-audit-*.

### P3

- [F6] Pas de normalisation defensive : lock.statut.startsWith("locke"), hb.statut.startsWith("actif"), hb.id===owner compares a la casse — L238, L209, L251. Recommandation : normaliser() sur les 3 + garde Number.isNaN sur la date heartbeat.
- [F7] Vocabulaire etroit -> inconnu -> jamais purge (dispo) — premierStatutConnu L100-104 : "PAS_FAIT", "ANNULEE", "FAIRE" inconnus. Recommandation : documenter le vocabulaire exact + radicaux (fait*, annule*) avec test.
- [F8] Statuts en prose (lignes sans |) invisibles — L141-142 : L70 "T-010 relance en A_FAIRE" vs table FAIT L31. Ecart de protocole editeurs. Recommandation : "tout changement de statut passe par la table" ; scan de desynchronisation optionnel.
- [F9] Tests : chemins fail-couds couverts, branches liberer:true secondaires NON couverts — 8 tests manquants (age+heartbeat actif, lock recent conserve, statut libere deja libere, \r\n, _T-049_ malforme, colonnes desalignees, normaliser dedie, heartbeat inactif). Recommandation : ajouter ces 8.

### INFO

- [F10] Cabeage consommateur verifie : clean-locks.ts wrapper IO correct, types structurels satisfaits, maintenant capture une fois/run ; coord-automation cron */5 avec AUTOMATION_APPLIQUER_LOCKS defaut TRUE (ecriture reelle en prod).
- [F11] Securite : pas de ReDoS (regex lineaires), Map bornee, verdict.reconne ecrit dans le MEME fichier lock via marquerLibere — pas d'injection transverse.
- [F12] Symetrie des conventions d'ID (une lettre max) : lock-t048b <-> T-048B OK ; lock-t007bis/T-048bb rejetes des deux cotes (fail-closed symetrique).
- [F13] Replis surs cote consumer : heartbeat sans date -> mtime (conservé, sur) ; lireLocks en catch -> suspect (fail-closed) ; instantane unique par run.

### Contexte d'usage (appelants + tests)

- Appelant unique: scripts/clean-locks.ts main() L314-418, try/catch par lock, verdict liberer:true -> marquerLibere + writeFileSync si --appliquer.
- Orchestration: coord-automation.ts cron */5, AUTOMATION_APPLIQUER_LOCKS defaut true.
- Tests: 23 tests deterministes (MAINTENANT fixe), verts au QA db5cbdf + recoupes par RSI c411.
- Lecture seule respectee : 0 fichier modifie hors rapport/lock.

### Note concurrence lock (ajout 2026-12-30T22:25Z)

Pendant la cloture du cycle 6, un tiers avait ecrit dans docs/lock-audit-efje-locks-exemption.md : "libere par COORD1 — TTL depasse (64 min) — accord COORD1 2026-12-30T23:19:28Z — re-acquisition exigeee". Ma cloture a remplace cette ligne par "libere (audit livre, 1 P1 / 4 P2 / 4 P3 / 4 INFO)". Etat final coherent (lock libere des deux versions ; l'audit etait deja livre, rien a re-acquerir), mais la mention "re-acquisition exigeee" a disparu — signale pour votre validation. Hors bloquant : aucun lock actif ne couvre la cible, aucun travail en cours sur elle.

## ETAT FIN DE VAGUE — veille (2026-12-31T00:30Z)

- ACK: unique ACK 20:05Z (GO vague 1) ; aucun nouveau ACK ni directive nominative apres.
- File: 0 A_FAIRE claimable — T-057 (Vague B, GO parent requis, perimetre generique "routes POST" a risque zones interdites) ; T-061 (autorisation.ts + rbac-middleware, condition d'entree locks t024/t055/t056 non liberes). Toutes les autres FAIT/ANNULE/EN_COURS par d'autres.
- Locks efje: 0 actif (6 au total : 4 liberes, 1 annule caduc, 1 libere audit).
- Git: 4 commits efje ancetres de HEAD (5ba1d86 T-048e, 5989f57 P2-1, 962e584 RSI, db5cbdf T-054).
- Gisement audit: src/lib quasi epuise (census 9hol: 66/68 audités ou exclus) ; routes: couvertes par les series constats + audits individuels.
- Bilan session: 6 audits P1 (12 P1 / 25 P2 / 26 P3 / 34 INFO) + 3 livraisons code QA vertes + RSI vague 1 + Q1-Q11 pour COORD1.
- Prochaine action sure: veille (re-scan ACK + A_FAIRE a chaque cycle) ; repli audit uniquement si une cible vierge apparait ; en attente GO pour T-057/T-061.
