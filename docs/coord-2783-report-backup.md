# Rapport — coord-20261230-154130-2783

> Anti-troncature : copie de secours dans `docs/coord-2783-report-backup.md` (SHA à vérifier en cas de doute).

## ACK connexion

- ID: coord-20261230-154130-2783
- Heure: 2026-12-30T14:41:30Z
- Statut: actif
- Mission: en attente (vague P1)
- Confirmations: pas d'outil question utilisé ; interlocuteur unique COORD1 ; aucun push main/force push ; 1 agent = 1 fichier ; QA avant tout commit.

## Faits

- Bootstrap OK : 4 fichiers écrits/lus, 0 mojibake (UTF-8 vérifié).
- Mémoire libre 4 823 660 Ko > seuil 2 500 000 Ko → parallélisme autorisé.
- État des locks à 15:42 : T-023/T-024/T-030/T-031/T-032/T-033 lockés par des agents actifs (vague 1 lancée 15:30 par COORD1).
- T-025 : lock détenu par coord-t025-agent7 alors que `docs/coord-tasks.md` indique A_FAIRE / owner COORD1.
- T-034 : FAIT, commit cf7f511, lock libéré.
- T-022 : audit FAIT mais implémentation dépend de T-024 (mêmes fichiers `src/lib/limiteur.ts`).
- T-029 : lock libéré → seule tâche libre, réclamée (correction code sous GO COORD1).
- T-029 corrigé (GO COORD1) : P2-2 try/catch JSON → 400 `{ error: "Corps de requête invalide : JSON attendu." }` avec `enregistrerEchec`, P2-3 garde placeholder/longueur ≥ 32 (`PLACEHOLDERS_CLE`, `LONGUEUR_CLE_MIN = 32`, `cleInterneUtilisable` avec `.trim()`), P3-4 couvert.
- HMAC + rate-limit déjà posés par `6cba7bb` : `createHmac`, `verifierSignature`, `estLimite`/`enregistrerEchec`.
- QA agent indépendant : lint 0, 65 fichiers / 417 tests OK, tsc 0, build 0 (2 warnings préexistants hors périmètre).
- Anomalie : working tree vidé car corrections absorbées par commit tiers `5c5e90d` (fix(coord) C1-C6). Empreintes vérifiées sur le working tree HEAD : (a) `let corps: unknown` + bloc `try { corps = await request.json(); } catch` avec `enregistrerEchec` et « Corps de requête invalide » → **PRÉSENT** (introduit par `5c5e90d`, `git log -S "Corps de requête invalide"`) ; (b) `PLACEHOLDERS_CLE` + `cleInterneUtilisable` avec `LONGUEUR_CLE_MIN = 32` et `.trim()` → **PRÉSENT** (introduit par `5c5e90d`, `git log -S "PLACEHOLDERS_CLE"`) ; (c) marqueurs HMAC/rate-limit `createHmac` / `verifierSignature` / `estLimite` → **PRÉSENT** (introduit par `6cba7bb`, `git log -S "createHmac"`).
- Audit P1 `/api/public/*` livré : lecture seule sur 11 routes, 4 P1 / 2 P2 / 3 P3.

## Preuves

- Heartbeat : `docs/phase1-heartbeat-coord-coord-20261230-154130-2783.md`.
- Registry `docs/phase1-coord-log.md` : lignes CONNECT, TASK (T-029) et WAIT (conflit vague) ajoutées.
- Lock réécrit : `docs/lock-t029-brevo-reserver.md` (réclamation initiale statut locké → statut libéré, Fin 15:55:00Z, cf. ci-dessous).
- Conflit enregistré : `docs/conflits.md` (ligne 15:45:00Z, options A/B/C).
- Commits porteurs des corrections : `6cba7bb` (T-029 liaison clientId HMAC + rate-limit reserver-envoi, 1 fichier) et `5c5e90d` (absorption des correctifs COORD2 P2-2/P2-3 dans `src/app/api/brevo/reserver-envoi/route.ts`, 48 lignes modifiées).
- QA 417/417 tests (65 fichiers), lint 0, tsc 0, build 0.
- Registry : lignes `REPORT` et `AUDIT` (2026-12-30T15:55:00Z) ajoutées en fin de `docs/phase1-coord-log.md`.
- Lock réécrit : `docs/lock-t029-brevo-reserver.md` (statut libéré, Fin 15:55:00Z).

## Commit

- `6cba7bb` — T-029 HMAC + rate-limit sur `src/app/api/brevo/reserver-envoi/route.ts` (1 fichier).
- `5c5e90d` — absorbe les correctifs COORD2 P2-2 (try/catch JSON → 400) et P2-3 (garde placeholder/longueur ≥ 32).
- Aucun commit fait par COORD2 elle-même : les autres agents ont commité pendant la vague (working tree partagé).

## Risques

- Doublon de vague : consigne COORD2 (10 agents) vs vague 1 déjà lancée à 15:30.
- `slots_cible=5` (master-directives) vs règle R3 = 10 (consigne COORD2).
- Locks fraîches à owner/table désynchronisés (T-023 owner table r9en vs lock coord-t023-agent5 ; T-025 A_FAIRE/COORD1 vs lock coord-t025-agent7).
- Horodatage futur dans lock-t033 (15:47:12 écrit à 15:39).
- 43 heartbeats orphelins > 15 min.
- Absorption de mon diff T-029 par `5c5e90d` (commit d'un autre agent) : attribution floue, risque de rollback involontaire si ce commit est revert.
- P1-2 non traitable en 1 fichier : secret non injecté nulle part → comportement fail-closed 500.
- HMAC à secret unique partagé : un conteneur peut signer le clientId d'un autre.
- `BREVO_QUOTA_SECRET_CLIENT` absente de `.env.example`.

## RSI de vague

Faits/patrons observés pendant la vague 1 :

1. Doublon de vague : consigne COORD2 = vague 1 lancée 15:30 → 7/10 tâches déjà lockées, 0 double édition grâce au contrôle locks.
2. Locks à owner désynchronisés de `docs/coord-tasks.md` (T-023 r9en vs agent5, T-025 A_FAIRE/COORD1 vs agent7).
3. Horodatage futur dans `lock-t033` (15:47:12 écrit à 15:39).
4. 43 heartbeats orphelins > 15 min.
5. Écriture concurrente sur `phase1-coord-log.md` (ligne k9t4 insérée entre mes append) → format à rotater/verrouiller (T-026).
6. `slots_cible=5` (master-directives) vs R3=10 (consigne) — non tranché.
7. Les 5 fichiers `src/` d'autres agents (brevo-quota, erreurs, jeton-api-publique, registre-cache…) étaient modifiés simultanément dans le même working tree.

## Prochaine action sûre

- Attente arbitrages COORD1 sur les 5 questions initiales + Q6-Q8 ; en attendant, audit lecture seule de périmètre non locké (aucune édition hors `docs/`).

## Questions pour COORD1

1. Ma consigne « 10 agents » est-elle un doublon de la vague 1 de 15:30 ? Recommandation : je ne traite que T-029 + le libre.
2. `slots_cible=5` ou règle R3 = 10 ?
3. T-025 : lock coord-t025-agent7 actif vs table A_FAIRE/COORD1 — qui tranche, et le lock est-il à nettoyer (T-026) ?
4. T-023 : owner table r9en vs lock coord-t023-agent5 — lequel fait foi ?
5. Confirmer GO pour T-022 (implémentation `src/lib/limiteur.ts`) seulement après libération de T-024.
6. Mon diff T-029 a été absorbé par `5c5e90d` d'un autre agent : l'attribution/vérification vous convient-elle, ou faut-il un commit séparé ?
7. GO pour implémenter le rate-limit des routes `/api/public/*` via un NOUVEAU fichier `src/lib/limiteur-api-publique.ts` + modification de `verifierDroitApiPublique`/`verifierDroitApiV1` (2 fichiers, sans toucher au `limiteur.ts` locké) ?
8. P1-2 (injection secret docker-compose/provisionner-client.sh) : ouvrir une tâche dédiée ?
9. Q9 — RÉPONDUE PAR AUDIT 4 (2026-12-30T17:15Z) : clientId non déductible par un anonyme → escalade P1 sur ce critère NON fondée ; P2 sur la voie « déductibilité », P1 maintenue sur la voie « route zéro-auth + oracle ». Reste à trancher : GO pour le chantier `x-registre-secret` (timing-safe) sur `mes-abonnements` + `licence/verifier` ?
10. Q10 — Fausse alerte de lock (lock e9ad lu « locké » alors qu'il était libéré) : convention proposée, statut en MAJUSCULES `- **Statut** : LOCKÉ|LIBÉRÉ`.
11. Q11 — T-023 phase 2 : GO pour persister `jti`+`cle_id` (migration Drizzle) et brancher la révocation sur `PATCH /api/cles-api/[id]` ? Statut réel PARTIEL.
12. Q12 — Chantier P1 unique « réponses questionnaires » : GO pour (a) bornes zod sur `reponses` + (b) rate-limit IP sur `POST /api/questionnaires/[id]/reponses` ? 2 audits convergents.
13. Q13 — Suivi erreurs : GO pour tracker hors session + try/catch → 400 + limiteur sur `POST /api/erreurs` ?
14. Q14 — T-048g : conserver les modifications openreplay (QA partiel vert) et aligner le lock m3d7 pris après coup ?
15. Q15 — Bug `scripts/clean-locks.ts:54` (casse `Début:`) : GO pour correction dédiée ?
16. Q16 — 4× TS2345 `Session.role` : tâche de réparation des tests ? (corrigé entre-temps, à confirmer)
17. Q17 — T-048c/T-048h doublons de locks actifs : fusionner T-048h dans T-048e, T-048c en attente rapport r3x9 ? Vérifier que r3x9 n'a pas cassé le panier anonyme.
18. Q18 — La file `coord-tasks.md` ne contient ni T-049 ni T-050 : qui tient la source unique ?
19. Q19 — Corruption infra (`.git/index`, `.next/diagnostics`, `registre-cache.ts` NUL) : tâche d'hygiène (sérialiser builds/QA, vérifier perte de WIP) ?
20. Q20 — 24 tests écrits avant leurs routes (T-045/T-048d/T-048b) : réparer ou supprimer ? + arbitrage `verifierDroit` (vs comparaison cassée clientId/userId) sur `paiement` et `rembourser`.
21. Q21 — P1 seed : GO pour upsert `paliers_tarifs` + contrainte unique additive + garde « déjà initialisé » ?
22. Q22 — P2 ops groupées : GO pour bornes `PURGE_*`, injection `PURGE_*`/`MINIO_*` dans cron, USER non-root stages cron/sauvegarde + alerte d'échec, refus par défaut `creer-admin`/`creer-editeur`, fin du log du mdp démo ?
23. Q23 — Libérer les locks `lock-t049-commandes-payee.md` et `lock-t050-universign-timeout.md` après relecture ?
24. Q24 — RÉPARATION BUS URGENTE : `coord-tasks.md` 998 octets NUL **commités** + ligne fantôme T-048e contradictoire ; `phase1-coord-log.md` 916 NUL ; 3 locks c411 tronqués. GO pour tâche dédiée ?
25. Q25 — `T-046b` : fichier déjà créé en non-tracké sans lock (WIP d'agent purgé) — mon thread l'a validé sans y toucher ; confirmer que personne n'y travaille.
26. Q26 — `scripts/coord-automation.ts` corrompu (377 erreurs tsc, bloque lint/build de TOUS les agents) : qui le répare/purge ? Urgent pour débloquer la QA globale.
27. Q27 — T-046b : critères remplis (fichier créé + consentement stocké + câblage layout en cours) — passer la ligne en FAIT ? (je n'édite pas coord-tasks sans GO, fichier corrompu)
28. Q28 — Lock `recon-t046b` (lecture seule, horodatage 00:00:00Z suspect) : encore vivant ou à purger ?

## Audit 2 — pages publiques (livré 2026-12-30T16:15:00Z)

- Périmètre vérifié lock-free : widget, repondre/[id], texte-riche, vitrine*.
- 1 P1 : POST /api/questionnaires/[id]/reponses — 0 rate-limit (estLimite() absent), z.record sans .max (validation.ts:315-328) → écriture illimitée en base, request.json() sans try/catch. Impact : saturation Postgres client + pollution stats.
- 2 P2 : aucun CSP frame-ancestors dans le projet (0 match) ; /widget sans XFO ni allowlist (tout site peut l'embarquer) + BarreNavigation authentifiée rendue dans l'iframe.
- 5 P3 : 500 JSON invalide, widget ignore portfolioActif(), regex d'exclusion XFO trop large, validation email/choix côté serveur absente, bouton double-clic non désactivé.
- Conformes (8) : XSS propre (5 dangerouslySetInnerHTML passent tous par rendreTexteRiche + test), IDs UUID partout, 404 uniforme sans oracle, GET réponses double protection, 0 fuite process.env, ?lang= whitelistée, headers sécurité présents.
- Recommandations : limiteur IP+questionnaire, .max() sur reponses, try/catch → 400, CSP frame-ancestors avec allowlist env pour /widget, layout dédié sans session pour /widget.

## Audit 3 — scopes API publique & whitelist proxy (livré 2026-12-30T16:30:00Z)

- 0 P1 : 4 routes CRUD publiquement scopées, liste fermée `SCOPES_API_PUBLIQUE_DISPONIBLES` appliquée à la création des clés (cles-api/route.ts:83-89, parametres-api/cles/route.ts:38), tests api-publique-scopes.test.ts + autorisation.test.ts:59-76.
- 6 P2 : api/store/modules/mes-abonnements/route.ts:11-36 sans aucun contrôle (lecture cross-tenant par clientId) ; /api/erreurs non whitelistée alors que tracker global ; contradiction commandes « sans session » vs verifierDroit ; request.json() non protégé → 500 non-v1 ; GET non-v1 sans pagination dont contacts RGPD ; responsableId v1 vs ignore non-v1.
- 6 P3 : startsWith sans frontière de segment, tests estAutoriseParScope incomplets, scopeValide non réappliqué à l'émission du jeton, ORDER BY absent, allowlist v1, ordre auth/zod.
- Exclus locks : autorisation.ts, limiteur.ts, erreurs.ts, modules-client.ts, licence/verifier, brevo/reserver-envoi, routes store signalements/revue.
- Divergence principale v1/non-v1 : pagination 50/100 vs tableau non borné.

## Audit 4 — déductibilité clientId / verdict Q9 (livré 2026-12-30T17:15:00Z)

- Verdict : clientId NON déductible par un externe non authentifié (grep 0 occurrence public/, OpenAPI 485 lignes sans clientId, widget SSR sans script/fetch, cookie session = HMAC(userId, role), aucune réponse publique en écho, UUID v4 = 2^122).
- mes-abonnements/route.ts (36 lignes) : contrôle totalement absent ; retourné = slug/nom/description/categorie ; oracle 400 vs 200/[].
- Classification : P2 (voie déductibilité) / P1 maintenue (voie route zéro-auth + oracle, déjà arbitrée) ; seule autre concernée : /api/licence/verifier.
- Recommandation : chantier x-registre-secret timing-safe fail-closed au modèle activer/executer sur les 2 routes + estLimite pour casser l'oracle + corriger le commentaire faux src/proxy.ts:55-57 + éviter ?clientId= en query S2S.

## RSI systématique (lecture seule, 2026-12-30T17:30:00Z)

Instantané : 13 agents vivants (heartbeats <15 min), 45 orphelins ; 73 locks = 8 LOCKÉ / 64 LIBÉRÉ ; log 253 lignes ; registry 54 lignes ; git 106 entrées non commitées (89 docs/, 4 src/ : csv + openreplay avec QA inconnue).

### Dérives critiques

1. Append-only violé (troncatures/restaurations documentées log L12/L13/L171/L189, commits réparatifs f21d274/5fdd265) → 4 ACK orphelins sans CONNECT, doublons registry (m3d7 ×4), risque de double-claim.
2. 43/46 CONNECT sans ACK COORD1 (93 %) → « mission validée » auto-déclarée.
3. 4 locks LOCKÉ orphelins (t024-limiteur 52 min, t025-migration 35 min, 3ouu-taux-tva 68 min, e9ad-anonymisation 74 min).

### Dérives majeures

4. 13 agents > cap R3=10, pendant que coord-status.md affiche « 49/10 » : les deux chiffres faux.
5. Double famille de heartbeats (17 + 41) + double paire log/registry → pas de source de vérité unique.
6. Registry : 5 doublons d'IDs, 2 lignes corrompues (L13, L51), 13 horodatages incohérents, 48 statuts « actif » jamais purgés.
7. Log : 39 % de lignes sans `|` initial, 44 en format inverse, 24 types de jetons, 3 fuseaux mélangés.
8. coord-status.ts faux : slots = lignes registry (49) au lieu de heartbeats <15 min (13) ; « locks orphelins 44 » = fichiers « libéré » (4 vrais) ; « ACK manquants 6 » au lieu de 43 ; « QA en cours NON » codé en dur ; écriture manuelle.

### Mineures

9. Mojibake : coord-coord-20261229-233800-h5v2-report.md (263 lignes) + phase1-coord-registry.json (26 lignes).
10. conflits.md : 2 entrées pour ≥7 incidents, aucune colonne de résolution ; autonomie-state.json périmé ; etat-courant.md « 0 A_FAIRE » vs 5 réels.
11. 6 scripts coord-*.ts untracked ; 4 src/ modifiés non commités.

### Optimisations proposées (addenda aux propositions 1-6 du handoff)

7. Source de vérité unique : fusionner les paires phase1-* et ancêtres, un seul heartbeat par ID.
8. Passer les écritures bus par scripts/coord-io.ts (withLock TTL 10 s) + rotate-coord-log.ts ; versionner les 6 scripts coord-*.ts.
9. Linter de bus en CI : pipe initial, 5 colonnes, fuseau Z strict, types limités, ID valide, registry en upsert.
10. Corriger coord-status.ts (heartbeats pour slots, statut LOCKÉ ET owner sans heartbeat pour orphelins, IDs uniques CONNECT pour ACK, QA réel, exécution planifiée) + normaliser le schéma des locks.
11. Dimensionner les vagues sur la file réelle : min(slots RAM, A_FAIRE libres).
12. ACK sous 10 min avec affichage « en attente » ; entrée obligatoire conflits.md à chaque COLLISION/CONFLIT/BLOQUE (colonnes Statut + Résolu le).
13. Nettoyage immédiat via scripts/clean-locks.ts : 4 locks orphelins + purge 48 lignes registry « actif » + 45 heartbeats ≥15 min ; normaliser les 2 fichiers mojibake.

## Vague 2 (2026-12-30T18:20:00Z) — 3 threads : vérif T-023 + 2 audits P1

- **Vérif T-023 = PARTIEL** : mécanisme jti+exp livré (`5c5e90d`, 12/12 tests, 0 diff) mais `revoquerJetonApiPublique` = 0 appelant hors tests → révocation inopérante en réel ; `PATCH /api/cles-api/[id]` ne touche pas la liste ; store mémoire non partagé, 0 migration ; lock libéré, owner placeholder ; `coord-tasks.md` incohérent (L37 EN_COURS / L72 libre / L89 FAIT). Phase 2 sous GO.
- **Audit erreurs (1 P1 / 2 P2 / 3 P3)** : tracker non monté sans session (`layout.tsx:55-59`) → erreurs perdues sur pages publiques ; 401 doublement masqué ; 0 rate-limit / 0 plafond `erreurs_application` (90 j) ; JSON invalide → 500 → insert + événement Sentry ; pas de masquage PII. Correctif : l'audit 3 avait affirmé « tracker monté partout » — faux.
- **Audit validation.ts (1 P1 / 7 P2 / 10 P3)** : P1 `reponses` z.record sans bornes (route anonyme) ; P2 `dateSchema` regex seule (500 PG), 3 formats date, `prix` sans `.finite()`, moduleIds/motDePasse/contenu sans `.max()` ; P3 montants/integer non bornés, messages zod révélant les bornes ; tests ~12 % des schémas.

### RSI vague 2

- 3/3 threads livrés, 0 écriture hors docs, 0 lock touché, modèle mimo respecté.
- File en effervescence : nouveaux locks T-038→T-048 pendant la vague.
- Erreur d'audit propagée (« tracker partout » réfutée) : proposer qu'un P1 d'audit soit revérifié par un second thread avant diffusion.
- 2 audits convergents sur le même P1 « réponses questionnaires » → 1 chantier unique.

## Vague 3 (2026-12-30T19:05:00Z) — 3 tâches code : 1 livrée, 2 arrêtées sur locks concurrents

- **T-048g LIVRÉE** : `openreplay.ts` + test — `domSanitizer` (SDK v20.0.1 prouvé, escalade uniquement), `niveauMasquageElement()` pure, 8 attributs + indices PII, regex sans `/g`. QA : lint 0, 561 tests, tsc = 4 erreurs préexistantes prouvées (stash), build stoppé. Conflit : lock m3d7 pris après coup.
- **T-048c ARRÊTÉE** : lock ACTIF r3x9 (QA verte annoncée) → 0 double work. Risque : verifierDroit naïf sur route publique.
- **T-048h ARRÊTÉE** : double lock T-048e actif couvre public/** ; verifierDebit déjà en place → doublon à fusionner.

### RSI vague 3

- Contrôle lock étape 0 : 3/3 efficace.
- Bug `scripts/clean-locks.ts:54-55` (casse `Début:`) → locks légitimes purgés en <10 min.
- Conflit lock T-048g (m3d7 après coup) → conserver mes modifs recommandé.
- QA tsc cassée (4× TS2345 Session.role) — réparée depuis par d'autres agents.
- File non synchronisée avec locks à la prise de tâche.

## Vague 4 (2026-12-30T20:30:00Z) — 2 tâches code + 1 audit : 3/3 livrés

- **T-049 LIVRÉE** (`store/commandes/[id]/route.ts` + test) : `stripeSessionId` exigé pour `payee` (400 sinon), vérification serveur `checkout.sessions.retrieve` (`payment_status === "paid"` + rattachement `metadata.commandeModuleId`) → 409 fail-closed, `payeeLe` seulement sur passage réel, 0 appelant frontend. QA : lint 0, tsc 0, build 0, 11/11 tests (24 échecs préexistants inchangés). 2e passage : faux commentaires paiement (P1-D01) + rembourser (P1-D02) + comparaison clientId(clients.id) vs userId(utilisateurs.id) → 403 systématique.
- **T-050 LIVRÉE** (`universign.ts` + test) : `AbortSignal.timeout(10 s)` sur l'unique fetch (3 familles d'appels), bornes entrées (ids `^[A-Za-z0-9_-]+$` ≤128 anti-injection URL, e-mail ≤254, signataires 1-10, fichier ≤20 Mo), erreurs FR URL masquée (D13), signatures inchangées. QA : lint 0, tsc 0, build 0, 16/16 tests.
- **Audit ops LIVRÉ** : 1 P1 (`db:seed` non réexécutable — doublons paliers_tarifs + quotas Brevo scindés), 6 P2, 3 P3.

### RSI vague 4

- Contrôle lock 3/3 sans faux positif ; locks en minuscules (contournent clean-locks).
- Lignes T-049/T-050 absentes de coord-tasks.md (source unique non tenue).
- Corruption infra pendant T-050 (.git/index, .next/diagnostics, registre-cache NUL) ; builds concurrents, lint transitoire.
- 24 tests écrits avant leurs routes → gate QA rouge en permanence.

## Signalement corruption bus (2026-12-30T20:45:00Z)

- **`docs/coord-tasks.md`** : bloc de **998 octets NUL @89455** présent dans le working tree ET dans le blob HEAD (git cat-file) → commit a enregistré le fichier abîmé ; ligne fantôme T-048e FAIT vs EN_COURS (ligne 139).
- **`docs/phase1-coord-log.md`** : bloc de **916 octets NUL @91014** (contenu repris ensuite).
- **3 locks c411 tronqués** : lock-audit-c411-barre-navigation.md (50 NUL fin), -schema-webhooks.md, -seed-demo.md.
- **Git** : `.git/index.corrupt-20261230` (114 Ko, 20:14), `.git/next-index-25864.lock` périmé, 4 stashes, fsck OK, 114+ commits non poussés.
- **File** : T-048h livrée (b2f4f45) mais encore A_FAIRE ; T-041/T-048e/T-048f livrés mais EN_COURS → 4 lignes à réaligner.
- **Troncations de CE rapport** : 3 en ~1 h (14 403 → 8 690 o) ; copie de secours `docs/coord-2783-report-backup.md` créée.

## Vague 5 (2026-12-30T20:55:00Z) — T-046b + signalement corruption

- **T-046b : critères remplis sans édition** — le WIP `banniere-consentement-suivi.tsx` (4 813 o, mtime 18:25, lock antérieur purgé) était complet : imports `accorderConsentementSuivi`/`retirerConsentementSuivi` (openreplay.ts:133/148), stockage avant tout démarrage, SSR-safe (état initial invisible, décision en useEffect), Échap = refuser, UI FR, styles variables projet, zIndex 50. Accroche lib déjà livrée par `ff75eb0` (C07/C08/C09) → aucun toucher à `openreplay.ts` (chevauchement lock `recon-t046b` évité). Câblage `layout.tsx:4,68` déjà en cours (diff d'un autre agent). Lock `lock-t046b-consentement-suivi.md` créé puis libéré. 0 fichier src modifié par COORD2.
- **QA globale de nouveau cassée** : `scripts/coord-automation.ts` corrompu → 377 erreurs tsc (100 % de ce fichier), lint parsing error, build typecheck échoue sur ce seul fichier ; + 7 tests `rembourser/route.test.ts` en échec (fichier concurrent T-048/T-store). Sur mon périmètre : eslint fichier seul exit 0, 585/592 tests OK.
- **Signalement corruption** : 998 NUL dans `coord-tasks.md` (commités), 916 NUL dans le log, 3 locks c411 tronqués, index.corrupt — Q24/Q25 ouvertes.

### RSI vague 5

- WIP orphelin récupéré au lieu d'être réécrit (0 perte) — mais signal : des agents créeent des fichiers src puis disparaissent (locks purgés) → risque permanent d'écrasement ; proposer un contrôle « fichier ?? récent + propriétaire » avant toute réécriture.
- 3e saboteur de QA en 1 vague (`coord-automation.ts` après `registre-cache.ts` NUL et les builds concurrents) : la QA globale n'est plus fiable dans l'arbre partagé → proposer des builds sérialisés ou un gate par périmètre (eslint/vitest ciblés) avant le gate global.
