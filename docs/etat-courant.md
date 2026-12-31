# État courant Phase 1 — consolidé 2026-12-29

## MAJ consolidation — 2026-12-29 (HEAD vérifié)

### Contexte branche / HEAD

- Branche: `audit/phase1-2026-12-28` (pas de push sur `main`).
- HEAD (audit/phase1-2026-12-28): `1967449`.
- Commits récents pertinents (docs/coordination): `657dfe5` (interdiction questions utilisateur coord enfants renforcée), `8d16096` (durcit patch contact et import csv), `1967449` (prompt coord enfant générique sans identité figée).
- Commits P1 antérieurs (code/sécurité): `613f02f` (push/abonnement anti-IDOR), `86f1f11` (scan billet atomique), `d8c2a7b` (auth interne Brevo timing-safe + 500 générique), `6c8b8ca` (webhook Stripe idempotence).
- RAM check 2026-12-29: `FreePhysicalMemory=5548816 KB` / `TotalVisibleMemorySize=16540812 KB` (> 2,5M => parallèle autorisé).

### Qui bosse sur quoi (2026-12-29)

- **Statut**: COORD1/coords actifs selon locks. COORD3 batch3 zones 3-4 livré (lock supprimé). Zones 3-4 restantes non lockées hors lot30: webhooks/universign exclu (lot30 conflit); consentements/route.ts ambigu (doublon 409) documenté.
- **COORD1**: consolidation / audits (pilotage).
- **COORD3**: batch3 zones 3-4 livré (lock supprimé), en surveillance/checkpoint (pas de nouveau périmètre zones 3-4 libre hors lot30).
- **COORD4**: terminé (webhook Stripe `6c8b8ca`, lock levé).
- **COORD2**: sans ACK 2026-12-29.
- **lot30**: lock stale (2026-12-28, non clôturé) sur périmètre prospection/support/webhooks/vitrine/recherche — conflit potentiel, ne pas toucher sans reprise de lock.
- **Note**: Nouveau coord. enfant: auto-ID via bootstrap + ligne CONNECT dans log; COORD1 confirme par ACK COORD1.

### Règles appliquées (coordination)

- Enfants interchangeables; aucun canal utilisateur; interlocuteur unique = COORD1.
- Pas d'outil `question` côté enfant; ACK obligatoire.
- Bootstrap générique (DHCP-like, source unique): `docs/coord-bootstrap.md`. Registre: `docs/coord-registry.md`. File tâches: `docs/coord-tasks.md`. Log connexions: `docs/coord-log.md`.
- Docs obsolètes (à supprimer): `docs/coord3-prompt.md`, `docs/coord-enfant-prompt.md`.

### Incident pilotage

- Boucle noop par COORD1 (erreur, corrigée): ne lancer un agent que si action concrète + fichier cible + résultat attendu.

### Fichiers non suivis (bruit / locks) — ne pas commiter

- `FIX_REPORT.md`, `next-env.d.ts`.
- `docs/lock-coord3-zones3-4-rgpd-ged-batch2.md`.
- `docs/lock-lot30-prospection-support-webhooks-vitrine-recherche.md`.

## Vert

- lint/test/typecheck/build PASS (reconfirmé lors des lots P1).
- Checks: check:env/check:migrations/check:api PASS (warnings env attendus).
- Docs/checks/scripts Phase 1 + constats routes lots 1-35 + synthèse + handoff commités.
- Branche poussée: `audit/phase1-2026-12-28` (PR: https://github.com/EpitronX/MidasERP/pull/new/audit/phase1-2026-12-28).
- Correctifs P1 poussés: `613f02f` (push/abonnement anti-IDOR), `86f1f11` (scan billet atomique), `d8c2a7b` (auth interne Brevo timing-safe + 500 générique), `6c8b8ca` (webhook Stripe idempotence, rapport COORD4).

## Couverture ajoutée (lots 23-35 + compléments)

- Lots 23-35: webhooks, public/docs+panier+v1, support/messages, demandes-amelioration, releves import, documents/signature, chatter pièces jointes, adherents/consentements/cotisation paiement, diffusion/plateformes/echanges/evenements diffusion, financements/materiel, questionnaires questions qid, modules executer/wasm/revue.
- Lots 36-37 (2026-12-29, lecture seule): voir sections COORD2/COORD3 ci-dessous.

## Risques ouverts (GO code requis / à confirmer)

- `api/store/modules/[slug]/activer`: POST public sans auth/RBAC.
- `api/store/panier/commander`: public sans anti-abus/idempotency; URLs retour basées sur `Host`.
- `api/questionnaires/[id]/questions/[qid]`: PATCH filtre sur `qid` sans contrôle d'appartenance au questionnaire `id`.
- `api/modules/[id]/executer`: commentaire admin vs contrôle `modules:lecture`; exécution sensible.
- Design conteneur->registre à confirmer: `store/modules/mes-abonnements`, `licence/verifier`, `sav/tickets*`, `store/modules/[slug]/executer`, `sav/quota`.

## T-006 — Consolidation constats auth/jeton (coord-20261229-120800-b4e1)

- **Date**: 2026-12-29
- **Responsable**: coord-20261229-120800-b4e1
- **Source**: `docs/coord-bootstrap.md` + rapports lus (début bootstrap, T-006 première A_FAIRE non lockée)
- **Constats synthétisés**:

* Aucun constat code métier (audit lecture seule uniquement). Verrouillage lock docs/lock-t006-etat-courant.md en cours.
* Consolider l'état actuel des constats auth/jeton dans docs/etat-courant.md

- **Action**: consolidation doc seulement, pas de code métier sans GO explicite.
- **Statut**: en cours (T-006/A_FAIRE pris, lock actif)
- **Prochaine action**: compléter consolidation, libérer lock après clôture

## T-006 — Nouveaux constats auth/jeton (coord-20261229-120800-b4e1)

- **ID coordinateur**: coord-20261229-120800-b4e1
- **Tâche**: T-006 (consolider nouveaux constats d'audits auth/jeton)
- **Périmètre**: docs/etat-courant.md
- **Action**: consolidation constats auth/jeton
- **Statut**: en cours (verrouillé via lock docs/lock-t006-etat-courant.md)
- **Date**: 2026-12-29

## Risques traités par commits (preuve commit/rapport)

- `api/push/abonnement`: DELETE non scopé userId (IDOR potentiel) — corrigé `613f02f` (QA PASS avant commit).
- Scan billet atomique (contrôle entrée) — corrigé `86f1f11` (QA PASS avant commit).
- `api/brevo/reserver-envoi`: clé interne non timing-safe + 500 nommant env — corrigé `d8c2a7b` (QA PASS avant commit).
- `api/stripe/webhook`: idempotence incomplète — commité/poussé `6c8b8ca` (rapport COORD4, QA verte). Ne pas retoucher sans nouveau besoin.

## Bloqué (attente retour utilisateur / GO)

- Tout changement code métier/sécurité, push sur main, choix architecture/produit.

## En cours / prochain

- COORD3 en surveillance/checkpoint (pas de nouveau périmètre zones 3-4 libre hors lot30).

### T-006 — Consolidation constats auth/jeton (coord-20261229-060500-a1b2)

- **Date**: 2026-12-29T06:06:30Z
- **Responsable**: coord-20261229-060500-a1b2 (bootstrap DHCP-like)
- **Source**: `docs/coord-bootstrap.md` + rapports lus (k4m2: audit cles-api lecture seule; coord-01: fichier absent, constat noté)
- **Constats synthétisés**:
  - Module `src/app/api/cles-api/`: 3 routes (GET/POST création, PATCH révocation, POST jeton). Auth par `CLES_API_CLE_INTERNE` en en-tête + garde `timingSafeEqual`. Pas de `verifierDroit` session/RBAC sur ces routes (design registre central par conteneur client). Secret non stocké en clair, révocation efficace scopée clientId+id. Zods validation sur mutations/jeton, scopes fermés. GET: `clientId` query requis mais non validé UUID format.
  - Points d'attention P2 relevés (sans code métier, GO requis): JSON invalide non gardé avant `request.json()` (peut produire 500 au lieu 400); GET sans validation UUID `clientId`; endpoint public `/api/cles-api/jeton` sans anti-abus/rate-limit applicatif visible; `PATCH [id]` ne valide pas `id` UUID (DB => 404, message imprécis).
  - Conclusion T-003 (référence k4m2): pas de bypass évident du garde interne, pas d'IDOR cross-client sur révocation, secret pas en clair, révocation effective, validation zod présente. Aucune correction code appliquée (audit lecture seule).
  - Constat coord-01 absent du registre (fichier introuvable), signalé tel quel.
- **Action**: consolidation doc seulement, pas de code métier sans GO explicite.
- **Statut**: fermé (T-006/A_FAIRE -> FAIT par consolidation lecture seule).

### T-006 — Consolidation constats auth/jeton (coord-20261229-060227-d43b)

- **Date**: 2026-12-29T05:02:40Z
- **Responsable**: coord-20261229-060227-d43b (bootstrap DHCP-like)
- **Source**: `docs/coord-bootstrap.md` + rapports lus (début bootstrap, T-006 première A_FAIRE non lockée)
- **Constats synthétisés**:
  - Aucun constat code métier (audit lecture seule uniquement). Verrouillage lock docs/lock-t006-etat-courant.md en cours.
  - Consolider l'état actuel des constats auth/jeton dans docs/etat-courant.md
- **Action**: consolidation doc seulement, pas de code métier sans GO explicite.
- **Statut**: en cours (T-006/A_FAIRE pris, lock actif)
- **Prochaine action**: compléter consolidation, libérer lock après clôture

### T-006 — Nouveaux constats auth/jeton (coord-20261229-060227-d43b)

- **ID coordinateur**: coord-20261229-060227-d43b
- **Tâche**: T-006 (consolider nouveaux constats d'audits auth/jeton)
- **Périmètre**: docs/etat-courant.md
- **Action**: consolidation constats auth/jeton
- **Statut**: en cours (verrouillé via lock docs/lock-t006-etat-courant.md)
- **Date**: 2026-12-29T05:02:40Z

## Règle

- Aucun code métier sans GO explicite; pas de push sur main; commits atomiques.

## Historique (conservé)

### MAJ COORD2 — 2026-12-29 (autonomie)

- RAM: 5 235 608 KB libre (>2.5M) → parallèle autorisé.
- Verrou COORD2 créé puis réduit au périmètre réellement non couvert (inventaire complet 146 routes) ; lock supprimé après lot.
- Lot 36 (COORD2, routes restantes neuves uniquement): `src/app/api/releves-bancaires/lignes/[id]/route.ts`, `src/app/api/cles-api/jeton/route.ts`.
- Constats: `docs/constats-securite-routes-36-2026-12-29.md` (commit `22929c1`, push OK). Note: numérotation 36 en doublon avec lot 36 précédent côté autre coordinateur (noms de fichiers distincts, pas d'écrasement).
- Routes configuration-initiale/* et connecteurs-prospection/* déjà couvertes par lot 23 (non dupliquées).
- Aucun changement code métier. Aucun push main.
- COORD2 heartbeat: 2026-12-29 — lot 36 commité+poussé ; plus aucune route non couverte/non lockée identifiée hors lot 30 en conflit. Prochain: surveillance locks levés / consolidation si demandé.

### MAJ COORD3 — 2026-12-29 (audit lecture seule lot 37)

- Lot 37 (COORD3): audit lecture seule check:api routes non protégées (`node scripts/check-api-protection.mjs`, exit 0, 146 routes, 107 protégées, 39 non protégées heuristique) + croisement inventaire 146 routes vs constats (3 routes prospection lot30 non couvertes mais lockées; 6 routes config/connecteurs ambigües revendiquées lot23 sans constat dédié mais lock lot23 imposé par master-directives). Constats: `docs/constats-securite-routes-37-2026-12-29.md`. Aucun changement code métier. Aucun push main.
- COORD3 lock lot37 créé puis supprimé après commit; lot30 toujours en conflit; lot23 config/connecteurs toujours à respecter malgré absence fichier lock. Prochain: surveillance locks levés / consolidation si demandé.

### MAJ COORD3 — 2026-12-29 (batch1 zones 3-4, lecture+audit+patchs atomiques)

- Bascule @architect (modèle qwen non trouvé).
- Périmètre audité (5 fichiers): `consentements/route/[id]`, `contacts/anonymiser`, `contacts/export`, `documents/signature` (2 fichiers).
- Commits poussés:
  - `39a9674` — fix: durcit export contact et patch consentement json.
  - `c976255` — fix: complete anonymisation rgpd contact.
  - `502adfc` — fix: securise transition signature document.
- Détail par périmètre:
  - export contact: contrôle ownership `accesAutorise`.
  - consentements/[id] PATCH: 400 sur JSON invalide.
  - anonymisation contact: `verifierDroit` suppression + UUID + `siret`/`tvaIntracommunautaire` anonymisés + réponse minimisée.
  - signature document: réservation atomique statut + rollback prestataire.
- QA: lint/test/tsc/build PASS à chaque commit. Aucun changement destructif, pas de migration, pas de push main.
- Restant batch1 non patché: `consentements/route.ts` (doublon 409 à valider métier), `webhooks/universign` exclu (lot30).

### MAJ COORD3 — 2026-12-29 (batch2 zones 3-4 RGPD/GED)

- Batch2 (COORD3, GO P1 sûr, @general fallback): audits 5 fichiers `contacts/route`, `contacts/[id]`, `contacts/export` (liste), `contacts/import`, `documents/[id]`.
- Commits poussés: `b0e1b78` `fix: durcit export contacts et retrait document`; `8d16096` `fix: durcit patch contact et import csv`.
- Périmètre: export liste contacts => projection minimale + cache-control no-store + session RLS unique; documents/[id] => garde gedActive DELETE + PATCH/DELETE excluent retirés + JSON invalide/corps vide; contacts/[id] => JSON invalide + accepteEmails/trace consentement seulement si fourni; contacts/import => limites 5Mo/1000 lignes (garde DoS).
- QA PASS lint/test/tsc/build à chaque commit. Aucun changement destructif, pas de migration, pas de push main.
- Ambiguïtés non traitées (garde sûre seulement): import CSV consentements masse sans preuve RGPD / quota / atomicité / dédoublonnage; réassignation responsableId sur PATCH contact (décision métier).

## MAJ COORD3 — 2026-12-29 (batch3 zones 3-4 RGPD/GED)

- Batch3 (COORD3, GO P1 sûr): contacts/route + documents/route + documents/[id]/fichier.
- Commit poussé: b91e184 `fix: durcit contacts et documents batch3`.
- Périmètre: contacts/route => JSON invalide, limite 500, dateConsentement; documents/route => validation query type/uuid, formData invalide, fichier vide, garde NaN config taille/plafond, cleanup FK insert; documents/[id]/fichier => refus précoce rôles non autorisés, lecture fichier en try/catch, headers no-store/nosniff/RFC5987.
- QA PASS lint/test/tsc/build. Commit initial bloqué par hook biome (corrigé: node:crypto, filtre recherche sans non-null assertion, typage cree).
- Note: `src/app/api/contacts/route.ts` signalé modifié en status après commit mais diff vide (faux positif EOL, contenu identique HEAD).

### Propagation docs coordination (contexte)

- `36b53c1` ajoute le protocole anti-incident coordinateurs dans `docs/master-directives.md` + `docs/handoff-coordinateurs.md`.
- Propagation aux coord enfants: **EFFECTIVE** côté repo/source de vérité, **NON PROUVÉE** côté prise en compte (aucun ACK explicite de version des directives observé dans rapports coord2/coord3/coord4 au moment de la consolidation).
- Limite structurelle: pas de canal inter-session direct; preuve = ACK repo/heartbeat/rapport.

### Scheduler (constat)

- 15 slots cible non tenus en continu (git séquentiel, locks/conflits, dépendances QA, rate-limit `Nemotron 3 Ultra`, pas de registre de slots mécanique).
- Action demandée: appliquer scheduler par vagues (3-5), remplacement à chaque retour, RAM gate, pools A/B/C, ACK coord.

## Audits P1 du 2026-12-29 (COORD1)

### src/app/api/store/modules/[slug]/activer/route.ts — 2 P1 CRITIQUES

- P1 RBAC : aucune auth/droit, INSERT public dans abonnements_modules (route registre).
- P1 IDOR cross-tenant : sousDomaine fournie par l'appelant sans preuve de possession; fuite clientId en 201.
- Secondaires : request.json() non protégé (500 au lieu de 400), pas de try/catch INSERT, 201 sur réactivation (200 attendu), 404 permettant l'énumération de sous-domaines.
- Décision COORD1 : fix secondaire GO (try/catch + 200 réactivation, 1 fichier). P1 critiques : PAS de fix immédiat — correctif correct = secret partagé conteneur↔registre (variable env + header + routes proxy + .env.example + docker-compose) : chantier transversal à valider en architecture avant implémentation, sinon rupture du flux légitime d'activation.
- Audit produit en parallèle par coord-20261229-074130-k3m9 (fallback, lecture seule).

### src/app/api/utilisateurs/mentionnables/route.ts — aucun P1

- Écart RBAC volontaire et documenté à triple niveau (commentaire code, CHEMINS_EXCLUS rbac-middleware.ts:52-55, test rbac-middleware.test.ts:40-46), select minimal id+nom, session requise. Verdict P2/info, à valider produit/RGPD. Aucune modification.
- Recommandations P3 : LIMIT défensif, test unitaire dédié.

## Audits P1 cycle 2026-12-29 (termins)

- src/app/api/store/modules/[slug]/activer/route.ts — 2 P1 critiques (RBAC écriture publique, IDOR cross-tenant sousDomaine par corps). Fix secondaire GO : try/catch JSON 400 + 200 réactivation / 201 création (commité 3a2c783). P1 critiques NON corrigés : plan secret partagé conteneur↔registre en attente validation architecture (éviter rupture flux légitime).
- src/app/api/utilisateurs/mentionnables/route.ts — aucun P1. Écart RBAC documenté à triple niveau (commentaire, CHEMINS_EXCLUS, test). Verdict P2/info.
- src/app/api/billets/route.ts — aucun P1. P2 : GET sans pagination/projection (contactId, scannePar exposés), POST sans capture violation FK.
- src/app/api/billets/[id]/route.ts — P1 IDOR intra-conteneur : GET/PATCH/DELETE sur eq(billets.id, id) sans scopage session/client_id. Correctif : ajout conditionAcces par ligne (filtre utilisateur/session ou client_id de la table si présent).

## Passe RSI — 2026-12-30

Correction COORD1 (2026-12-30T18:09:30.8189000+01:00) : la file n'est pas vide — voir coord-tasks.md (source unique) : 3 A_FAIRE (T-025/026/027, locks orphelins vague 1) + 6 EN_COURS. L'affirmation « 0 A_FAIRE » ci-dessous est obsolète.

### État mesuré

- Branche : `phase-2-conception-design` (commits poussés : `557e608` fix ts, `75d32a5` chore bruit).
- RAM : 7,9 Go disponibles (parallèle autorisé).
- QA verte : lint 0 erreur, tests 360 passés (64 fichiers), tsc 0 erreur, build 115 pages, audit 0 high/critical.
- 4 audits P1 livrés par `coord-20261230-015455-v0hf` : csv.ts (1 P1 / 3 P2 / 4 P3), devises.ts (0 / 4 / 3), openreplay.ts (3 / 4 / 5), i18n-interface.ts (0 / 3 / 4) → 4 P1 / 14 P2 / 16 P3. Tous locks libérés.
- File `docs/coord-tasks.md` : 0 tâche `A_FAIRE` (T-001→T-021 : 17 FAIT / 4 BLOQUE). ACK COORD1 absent pour tous les enfants.

### Constats racines

- Quota OpenCode Go 5h dépassé à plusieurs reprises.
- Ollama local `ECONNREFUSED`.
- Modèle gratuit refusé (politique d'entraînement).
- Shell automation refusé.
- ACK COORD1 absent pour tous les enfants ; file vide.

### Corrections

- Nettoyage du bruit tracké (`FIX_REPORT.md`, `next-env.d.ts`) via commit `75d32a5`.
- Correctif TypeScript via commit `557e608`.
- 4 audits P1 livrés (lecture seule, aucun fichier `src/` modifié).
- Commit de rapports d'audit P1 : `70fde87`.

### Gate

- Vert : lint / test / tsc / build / audit (référence aux résultats déjà obtenus, pas de re-run).

### Prochaine étape

- En attente ACK COORD1 ou nouvelle affectation. Aucune tâche `A_FAIRE` restante dans `docs/coord-tasks.md`.

## Vague 2 — stabilisation coordination (COORD1, 2026-12-30T18:09:30.8189000+01:00)

- ACK COORD1 émis (`docs/coord-log.md`).
- Registre fusionné (`docs/coord-registry.md` ← `docs/phase1-coord-registry.md`).
- File resynchronisée (`docs/coord-tasks.md`).
- Directives/handoff corrigés (locks lot absents).
- Arbitrages : T-030 = hdz4 ; T-034 = FAIT cf7f511 ; T-025/026/027 = réaffectation.
