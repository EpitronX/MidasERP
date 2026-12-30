# Conflits & questions ouvertes (consolidation COORD1 2026-12-30T18:37:32.7774611+01:00)

> Consolidation de **toutes les sections « Questions pour COORD1 »** des rapports `docs/coord-*-report.md` (74 fichiers parcourus, ~60 avec une section exploitable, extractions déléguées en lecture seule).
> **Convention Source** : suffixe d'identifiant du rapport (ex. `161304-23VR` = `coord-coord-20261230-161304-23VR-report.md`, `004111-3ouu` = `coord-20261230-004111-3ouu-report.md`).
> **Dé-duplication** : une question identique relevée dans N rapports = 1 ligne, N sources. État = `ouverte`, ou `tranchée : <décision>` si un fait récent tranche déjà (source : `docs/coord-tasks.md`, `docs/coord-log.md`, commits cités).
> Suite dans les sections « Décisions COORD1 déjà prises » et « Arbitrages en attente d'utilisateur » en fin de fichier.

## Tableau consolidé

| # | Source | Question | Contexte | Recommandation enfant | État |
|---|---|---|---|---|---|
| 1 | 161304-23VR | GO pour corriger P2-1 (try/catch) et P2-2 (fail-closed NODE_ENV) sur `erreurs.ts` ? | T-037 déjà conforme, aucun code sans GO | Appliquer les 2 correctifs | ouverte |
| 2 | 161304-23VR, 160431-c411, 160429-4b17, 160428-7k2m, 160415-eaa3, 144137-efje, 130003-4035, 125747-k3m9, 024941-lcln, 004111-3ouu, 014917-e9ad, 154130-2783, 153132-hdz4, 015455-v0hf, 015111-2qh2, 015321-2983, 015556-9310, 015524-dkfe, 015200-h4d9, 014953-g2xx, 014927-l79q, 014900-w4n7, 014315-Wdr6, 013042-0zyw, 014840-s52k, 014651-r3x9, 010210-cvc4, 011719-310d, 010236-bng9, 005219-77u4, 004853-y9ra, 004816-k7f2, 002801-v8pj, 003650-6135, 013937-LxHq, 025258-k9t4, 025001-9hol, 140008-m7wq, 133014-az2a, 014953-g2xx, K7mQ, 153000-q7z2, 081920-k7q2, 074130-k3m9, 001134-q4t9 | **ACK COORD1 absent** : émettre l'ACK et valider les missions en attente ? | ~45 rapports signalent `EN_ATTENTE_ACK` sans ligne ACK ciblant leur ID ; registre parfois « ACK émis » sans ligne dans le log ; contradiction : q7z2/k3m9 attestent un ACK reçu | Émettre les ACK manquants (1 lot horodaté) | ouverte |
| 3 | 161304-23VR | Faut-il nettoyer l'entrée git parasite `D 0` (fichier nommé « 0 ») ? | Fichier supprimé visible dans git status | Nettoyage dédié | ouverte |
| 4 | 161304-23VR | Fusionner les locks doublons `lock-t033` et `lock-t037` ? | Renumérotation T-033 → T-037, deux locks coexistent | Fusionner / supprimer l'obsolète | ouverte |
| 5 | 161304-23VR, 160428-7k2m | Registres éclatés `coord-registry` et `phase1-coord-registry` : fusionner ? | Deux fichiers de registre coexistent | Fusionner en une source unique | ouverte |
| 6 | 161304-23VR | GO pour corriger P1-1 (promotion silencieuse) sur `creer-administrateur` et `creer-editeur` ? | Même défaut sur les 2 scripts bootstrap | Journal `audit_log` + confirmation avant promotion | ouverte |
| 7 | 161304-23VR | Étendre l'audit aux scripts `creer-editeur` / `sentry/initialiser-plateformes` ? | Candidats éligibles déjà vérifiés | Audit étendu | ouverte |
| 8 | 161304-23VR | GO pour `beforeSend` + `sendDefaultPii: false` sur `sentry.server.config` ? | Aucun filtre `masquerSecrets` côté Sentry | Réutiliser `masquerSecrets` dans `beforeSend` | ouverte |
| 9 | 161304-23VR | GO pour protéger l'init Sentry par try/catch et l'import par catch ? | Une exception d'init compromet le démarrage Next | Dégradation silencieuse | ouverte |
| 10 | 161304-23VR | Injecter `SENTRY_TRACES_SAMPLE_RATE`/`ENVIRONMENT`/`RELEASE` dans compose prod + provisioning ? | Variables absentes des compose, levier documenté mort | Ajouter (règle variables optionnelles AGENTS.md) | ouverte |
| 11 | 161304-23VR | GO pour appliquer T-033 côté client (instrumentation-client, sentry.server, global-error) ? | Même contournement de `masquerSecrets` côté navigateur | `beforeSend` réutilisant `masquerSecrets` sur 3 fichiers | ouverte |
| 12 | 161304-23VR | Arbitrage RGPD : gate de consentement Sentry ou délibération D12 ? | OpenReplay exige consentement, Sentry démarre sans | À trancher avant tout code | ouverte |
| 13 | 161304-23VR | GO `dataCollection: false` + correction commentaires/README Sentry ? | Garantie RGPD affirmée mais non portée par le code | Tous `dataCollection` à faux + corriger README | ouverte |
| 14 | 161304-23VR | Corriger l'ARG Dockerfile sans défaut et retirer le DSN de l'environment compose ? | Build sans argument injecte chaîne vide → 0 % de traces | Repli 0.1 en prod, DSN hors runtime | ouverte |
| 15 | 161304-23VR, 130003-4035 | GO chantier transverse `audit_log` sur les 3 scripts de promotion ? | Même défaut sur creer-admin, creer-editeur, promouvoir-modérateur | Helper `consignerAuditScript` + confirmation + tests | ouverte |
| 16 | 161304-23VR | Documenter `ADMIN_*` et `EDITEUR_*` dans `.env.example` ? | Règle nouvelle variable respectée, homonymes trompeurs | Ajouter en distinguant `EDITEUR_RAISON_SOCIALE` | ouverte |
| 17 | 161304-23VR, 160431-c411, 130003-4035, 133014-az2a, 135708-9swh, 144137-efje, 014917-e9ad, 025258-k9t4, k3m9-30, 3ouu, lcln, 0zyw, s52k, cvc4, bng9, h4d9, w4n7, g2xx, f7e6, y9ra, LxHq, 002801-v8pj | **File saturée / 0 tâche A_FAIRE** : réapprovisionner, affecter un périmètre, ou STOP attendu ? | ~40 CONNECT sans ACK ; toutes les tâches lockées ou réservées COORD1 ; audits sûrs en voie d'épuisement | Ouvrir de nouvelles tâches ou acter la poursuite des audits sûrs | ouverte |
| 18 | 161304-23VR | Documenter `db:creer-editeur` et `promouvoir-moderateur` avec procédure de révocation ? | Scripts absents de README/AGENTS, aucune procédure inverse | Documenter scripts + révocation SQL | ouverte |
| 19 | 160431-c411 | Classer P1 ou P2 l'endpoint `health` sans limiteur ? | Requête DB par appel anonyme public | Maintenir P1 si ressource non bornée | ouverte |
| 20 | 160431-c411 | Monter en P1 la sonde `Promise.race` sans AbortSignal ? | Promesse en vol après délai dépassé | Requalifier en P1 | ouverte |
| 21 | 160431-c411 | Confirmer le Cache-Control de Next sur route `force-dynamic` ? | Comportement par défaut non vérifiable sans npm | Classer Info sinon | ouverte |
| 22 | 160431-c411, 135708-9swh, 025258-k9t4, r9en, 014900-w4n7, 140008-m7wq | **Politique anti-double-comptage des audits** : fusionner les recouvrements ou garder les rapports distincts ? | CH3/CH5, DF11/DF15, S1, pages-publiques/[id], autorisation.ts audités 2× ; 8 P3 r9en recoupent 7 P3 e9ad | Comparer + fusionner les constats, 1 rapport par cible | ouverte |
| 23 | 160431-c411, 160428-7k2m, 140008-m7wq, 025258-k9t4, 135708-9swh, 144137-efje | **Synchroniser `coord-tasks.md` avec l'état réel des locks** (statuts, owners, colonne lock) ? | T-033 FAIT / T-037 A_FAIRE obsolètes, 6 A_FAIRE mais 6 locks actifs, doublons persistants | Synchronisation complète table ↔ locks ↔ registry | ouverte |
| 24 | 160431-c411 | Trancher la règle unique P1/P2 sur ressource non bornée ? | S1 et C6 classés P1 chez moi, P2 ailleurs | Figer la règle dans master-directives | ouverte |
| 25 | 160431-c411 | M1 (échec ouvert questionnaire) : rattacher à quel lot ? | Implique page.tsx + route transactionnelle | Lot questionnaire builder séparé | ouverte |
| 26 | 160431-c411, 135708-9swh, coord-coord-20261230-020354-r9en | **Double chemin d'approbation des modules** : supprimer `[slug]/revue` ou répliquer `valideLe` en transaction ? | 3 chemins d'approbation divergents (revue, PATCH admin statut approuve, réactivation) | Une seule source de vérité | ouverte |
| 27 | 160431-c411 | Quel chiffre de plafond `prixMensuelCentimes` ? | Valeur max nécessaire avant codage | Fixer le plafond | ouverte |
| 28 | 160431-c411 | Renouvellement gratuit voulu ? Webhook : effacer ou prolonger `expireLe` ? | Env absente efface `expireLe` au lieu de prolonger | Définir la règle produit | ouverte |
| 29 | 160431-c411 | GO batch tests modules-capacités + rejet enum validation ? | Seul lot autonome sans décision produit | GO pour le batch de tests | ouverte |
| 30 | 160431-c411 | SB1/SB2 : arbitrage architecture sandbox avant tout correctif ? | `timeout` sans `runInWorker` casse toute exécution | Valider avec @architect, épingler release candidate | ouverte |
| 31 | 160431-c411, 160415-eaa3, 140008-m7wq, 014651-r3x9 | **Chantier pages Server Components sans garde de rôle** (~30 pages, 4 familles confirmées) : vague dédiée ou corrections ponctuelles ? | Diffusion non scopée, `/evenements` sans session, PII/financier/GED exposés | Scoper via `responsableId` + helper `exigerDroitPage` | ouverte |
| 32 | 160431-c411 | TR1 : ajouter `VITRINE_LANGUES_CIBLES` au service app du compose ? | Traductions facturées mais jamais servies | GO immédiat, 1 ligne de compose | ouverte |
| 33 | 160431-c411 | TR7 : `traduireTexte` passe-t-il de throw au retour silencieux ? | Casse un test existant verrouillant le throw | Trancher la règle « jamais d'erreur levée » | ouverte |
| 34 | 160431-c411 | TR5 : cron quotidien `traduire-interface` à 3h15 est-il voulu ? | Re-traduit tout, gaspille le quota DeepL | Décider maintien/arrêt du cron | ouverte |
| 35 | 160431-c411 | CH1/CH6 : quota chatter cumulatif et suppression PJ chatter : dette ou lot ? | Volume chatter saturable, effacement RGPD impossible | Ouvrir un lot dédié | ouverte |
| 36 | 160431-c411, 135708-9swh | CH2/SB5 : limite Content-Length avant formData : fix local ou global ? | Touche tous les uploaders du projet | Sujet global transverse | ouverte |
| 37 | 160431-c411, r9en, 9swh | Convention bornage des GET liste : borne fixe ou pagination ? | Trois routes sans `.limit()` ; r9en/9swh relèvent le même motif | Directive unique à diffuser | ouverte |
| 38 | 160431-c411, 135708-9swh, r9en, 015455-v0hf, 154130-2783 | **Helper transverse `lireCorps` pour `request.json()` protégé (+ validation UUID params)** ? | Défaut 500 au lieu de 400 présent sur 15 à 30 routes | Helper unique dans `validation.ts` + GO | ouverte |
| 39 | 160431-c411, r9en, 135708-9swh | **Règle `responsableId` (création/import/PATCH)** : auto-assignation forcée, libre choix, ou « soi-même ou null » ? | Motif identique contacts/[id], evenements/[id], adherents, v1/evenements | Forcer `responsableId = session.userId` ou valider côté serveur | ouverte |
| 40 | 160431-c411 | Activer `estViolationContrainteFk` dans `creerAvecAudit` ? | 409 FK jamais renvoyé, impact toutes les routes | Brancher le helper | ouverte |
| 41 | 160431-c411 | MT6 : `pilotage` sans aucun droit matériel, oubli ou choix ? | MATRICE incohérente avec lecture seule KPI | Clarifier la MATRICE pilotage | ouverte |
| 42 | 160431-c411 | AD8 : migration additive `unique(contact_id)` sur `adherents` ? | Doublons possibles, aucun index unique | Après audit des doublons existants | ouverte |
| 43 | 160431-c411 | `chatter-tables` : maintenir l'exclusion ou ouvrir un GO dédié ? | Seule cible restante mais importe la table contacts | Statuer sur la zone | ouverte |
| 44 | 160429-4b17 | GO pour corriger P2-1 (`Number.isFinite`) et P2-2 (try/catch) sur `brevo-quota.ts` ? | Contournement de quota par NaN, 500 brut | Correctifs sous GO | ouverte |
| 45 | 160429-4b17 | Aligner `z.string().uuid()` sur `z.uuid` v4 dans la route ? | Route et lib divergent sur la version UUID | Aligner sur la lib | ouverte |
| 46 | 160429-4b17 | Passer T-035 et T-036 en FAIT dans `coord-tasks` ? | Livrées par 5c5e90d ; prérogative COORD1 | Confirmer la mise à jour | tranchée : T-035 FAIT (9758b89), T-036 close (noyau 5c5e90d + 1b70898) — cf. ligne « Décisions » |
| 47 | 160428-7k2m | Log scindé `coord-log` et `phase1-coord-log` : lequel fait foi ? | Ligne CONNECT en double sur les deux fichiers | Désigner un log unique | ouverte |
| 48 | 160428-7k2m | Conflit registre annonçant lock libre alors que locks actifs (lignes bis31/32/33) ? | Contredit par locks hdz4 | Corriger le registre | ouverte |
| 49 | 160428-7k2m | Affecter les correctifs P2-1 `api.ts` (UUID) et validation calendrier ? | Recommandations prioritaires issues des audits | Affecter une tâche dédiée | ouverte |
| 50 | 160427-ff3b | Arbitrage enum SQL ou text TS sur `billets.statut` ? | Divergence SQL vs schéma Drizzle | Trancher le typage | ouverte |
| 51 | 160427-ff3b | `evenements.capacite` : l'ajouter au TS ou la retirer du SQL ? | Colonne dans migration orpheline, absente du schéma | Trancher (cf. GO T-025) | ouverte |
| 52 | 160427-ff3b, 135708-9swh | GO pour journaliser l'existant 0033 en idx 32 (Option A) ? | `check:migrations` rouge tant que l'orphelin existe | Option A (régénérer via drizzle-kit) sous GO | ouverte |
| 53 | 160427-ff3b | Statut T-025 : passer FAIT ou maintenir EN_COURS ? | Ligne déjà EN_COURS avec lock ff3b au moment de la prise | Maintenir EN_COURS jusqu'au GO | tranchée : propriétaire unique = COORD1-vague2/ff3b (arbitrage COORD1), reste BLOQUÉ en attente GO |
| 54 | 160427-ff3b, 154130-2783, 015111-2qh2, 002801-v8pj, coord-coord-20261229-235429-jRke, coord--, do0t, RIAT | **Chantier S2S `x-registre-secret` (licence/verifier + mes-abonnements)** : GO pour le chantier atomique avec clé par client ? | Lecture non authentifiée de données de nimporte quel client ; clientId non déductible ; 500 fail-closed sans secret injecté | Chantier atomique, clé par client (anti-mouvement latéral) | ouverte |
| 55 | eaa3 | GO pour garde de rôle + projection minimale sur `lieux`/`lieux/[id]`, et correctifs P1 lieux + adherents ? | Même motif P1 que /utilisateurs (hdz4) ; PATCH sans `version` | `estAutorise` + redirect + projection minimale | ouverte |
| 56 | eaa3, l79q, r9en | Supprimer le fichier parasite tracké `route.ts.patch` (et le fichier « 0 ») ? | Inerte 389 o commité par 034a0aa ; aussi signalé r9en/l79q | Suppression dédiée (action hygiène, GO requis) | ouverte |
| 57 | eaa3 | Imposer un protocole d'index git contre le staging concurrent ? | Autres agents stageaient mes fichiers entre `add` et `commit` | `git commit -- <paths>` obligatoire | ouverte |
| 58 | eaa3 | GO colonne `version` + `modifierAvecAudit` sur `parametres-financiers` ? | Écritures sans audit ni verrou optimiste | Migration additive | ouverte |
| 59 | eaa3, r9en, 9swh, m7wq | DELETE sans `conditionAcces` (artistes, contacts, evenements, tables scopées) : GO pour `conditionAcces` + `returning`/version ? | Suppression hors périmètre RLS, asymétrie lecture/suppression | Aligner `supprimerAvecAudit` sur `modifierAvecAudit` | ouverte |
| 60 | eaa3 | Audit dédié de `lieux/[id]/page.tsx` ? | Cible explicitement jamais auditée | Audit complet à affecter | tranchée : audit livré (Audit #3) |
| 61 | eaa3 | T-035 : r3x9 poursuit-il et clore-t-il la branche zod ? | Fix zod déjà livré par T-031 + 5c5e90d | Confirmer la clôture | tranchée : T-035 close FAIT (commit 9758b89) |
| 62 | eaa3 | GO garde de rôle sur les 3 pages questionnaires, ou arbitrer avec hdz4 ? | Même motif ouvert sur /utilisateurs | Correctif unique transverse plutôt que parallèles | ouverte |
| 63 | efje | Cible suivante `feature-flags` : valider ou rediriger ? | Repli bootstrap sur périmètre non locké | Valider en attente d'ACK | ouverte |
| 64 | efje, m7wq, 310d | `phase1-coord-log.md` corrompu non-UTF-8 : normaliser, laisser ou recréer ? | Append échoué, ligne ~245 invalide (octets NUL) | Normalisation UTF-8 contrôlée par COORD1 | ouverte |
| 65 | 4035, dkfe, h4d9, w4n7, 2983, 310d, bng9, 77u4, v8pj, LxHq, k9t4, 9hol, m7wq, lcln, 0zyw, 3ouu, 9310, 9swh | **Harmoniser le nommage `phase1-coord-*` vs `coord-*`** : corriger les consignes ou créer des renvois ? | `phase1-coord-bootstrap/tasks` inexistants ; consignes enfants citent des chemins inexistants | Référencer les fichiers réels `coord-*` (source unique) | ouverte |
| 66 | 4035 | Arbitrage périmètres VAGUE 1 vs candidats T-035/T-037 ? | Candidats portent sur les mêmes fichiers que T-031..T-033 | Rester en audits de repli | tranchée : T-035/T-037 clos (9758b89, ded276e) |
| 67 | k3m9-30 | T-007 (`auth.ts`) : qui exécute la correction code (révocation session + validation payload) ? | Hors de ma mission lecture seule | COORD1 exécute ou réaffectation avec QA | tranchée : GO accordé par COORD1 (notes coord-tasks) ; exécution à affecter |
| 68 | k3m9-30, m7wq, LxHq, r3x9, s52k | **Imposer append-only / verrou d'édition sur les rapports & fichiers de coordination** ? | Rapports écrasés (k3m9 : 7 sections perdues), écritures concurrentes sur `coord-tasks`, heartbeats réécrits par des tiers | Append-only + un seul writer (ou verrou fichier) | ouverte |
| 69 | k3m9-30, 9swh, k9t4, LxHq | **Claim atomique systématique à la prise de tâche** (relecture juste avant écriture) ? | Courses récurrentes sur T-010, T-022, T-023, T-017 | Convention reclaim + re-scan locks avant prise | ouverte |
| 70 | k3m9-30, 9swh, l79q, bng9, w4n7, e9ad, m7wq, k9t4, k3m9-29 | **Nettoyage `clean-locks` : critère heartbeat <15 min, arbitrage locks stale/orphelins, fuseau unique** ? | Run 16:06 a libéré des locks encore actifs (T-024, T-030) ; 110 `lock-*` pour 6 lockés ; 9 verrous fantômes | Freiner si heartbeat récent + re-vérifier avant purge TTL | ouverte |
| 71 | k3m9-30 | Motif strict de détection des ACK (faux positif `EN_ATTENTE_ACK` pris pour un ACK) ? | Check de présence de chaîne trop large | Motif « ACK COORD1 » dans les checks | ouverte |
| 72 | k3m9-30, 2783, 9hol | **Séquence/GO du limiteur (T-022 → T-024)** : GO explicite pour l'implémentation ? | Même fichier `limiteur.ts` ; T-022 implémentation à lancer après libération T-024 ; GO vague 1 non explicite | GO explicite après libération de T-024 | ouverte |
| 73 | lcln | Aucune tâche A_FAIRE : ouvrir une ligne ou acter le repli sur `autorisation.ts` ? | Repli retenu en lecture seule | Ouvrir A_FAIRE ou acter le repli | ouverte |
| 74 | 3ouu | Quel schéma de nommage des fichiers de coordination : `docs/coord-*` ou `docs/phase1-*` ? | Aucun `docs/phase1-*` à l'écriture ; artefacts réels = coord-* | (A) conserver `docs/coord-*` | ouverte |
| 75 | 3ouu | `documents-stockage.ts` reste-t-il hors périmètre, rattaché à la zone GED COORD3 ? | Signalé sous T-004 (réserves COORD3), non audité ici | Statuer sur la zone | ouverte |
| 76 | 3ouu | Route remboursement : la corriger (Stripe + abonnement) ou la supprimer tant qu'aucun appelant ? | P1-2 cosmétique sans appel Stripe ; P2-7 contradiction RBAC propriétaire/staff | GO requis ; seul P2-6 sans P1-2 rendrait la route fausse | ouverte |
| 77 | 3ouu | Restaurer locks/heartbeat supprimés par le nettoyage COORD1 ou accepter la suppression ? | Heartbeat 3ouu et locks audits 1-2 introuvables après « NETTOYAGE COORD1 » | (A) restaurer les locks en statut libéré | ouverte |
| 78 | 3ouu | Attribuer T-015 à 3ouu en lecture seule, une autre tâche, ou rester en audit ? | T-015 EN_COURS owner libre, deux locks orphelins ; aucun ACK/GO | (A) T-015 lecture seule + GO explicite pour écriture | tranchée : T-015 FAIT (Wdr6) |
| 79 | 3ouu | T-017 prise sans ACK : GO après ACK, réattribution, ou lecture seule ? | Collision `lock-t017` (owner LxHq), chevauchement périmètre T-016 | Réattribution | tranchée : T-017 FAIT (r3x9), lock supprimé |
| 80 | 3ouu | Qui exécute la recette UAT et sur quel environnement, malgré le lock concurrent k7f2 ? | Lock t018 actif k7f2 ; livrables UAT déjà commités (e94524d) | (A) 3ouu consolide plan+grille puis GO exécution | tranchée : T-018 FAIT (k7f2, 647e191) ; exécution UAT = décision à suivre |
| 81 | 3ouu, 9swh | Autoriser une des trois zones en lecture seule (connecteurs-prospection, recherche-entreprises, consentement-email) ? | Zones ambiguës ; zone interdite prospection non confirmée | (A) `recherche-entreprises.ts` en lecture seule | ouverte |
| 82 | 3ouu | Arbitrer T-030 entre hdz4 et do0t, réattribuer 3ouu, ou clôturer ? | Double lock actif sur `registre-cache.ts` | (A) arbitrer hdz4 vs do0t | tranchée : propriétaire unique = hdz4 (arbitrage COORD1), T-030 FAIT commit 5c5e90d |
| 83 | 3ouu | Émettre l'ACK et ajouter 3ouu au GO, maintenir lecture seule, ou clôturer le tour ? | ACK absent (14 ACK pour 7 autres IDs) ; GO absent de la matrice | (A) émettre ACK + GO pour les P1 relevés | ouverte |
| 84 | e9ad | Après T-023, enchaîner T-024, T-025, ou rester sur audits lecture seule ? | T-024 EN_COURS k3m9 ; T-025 lock disponible | (c) audits, puis (b) T-025 si confirmé | ouverte |
| 85 | e9ad | Réparer Ollama, activer la facturation, ou continuer sur le repli modèle actuel ? | Quotas opencode-go/@architect/Cloudflare épuisés ; Ollama ECONNREFUSED | (c) repli en continu + (a) réparer Ollama en parallèle | ouverte |
| 86 | e9ad | Assumer l'exécution 1 thread à la fois et adapter les règles R1/R3 ? | Sous-agents annulés dès le thread suivant ; parallélisme réel impossible | 1 thread à la fois ; ne plus annoncer de vagues multi-agents | ouverte |
| 87 | e9ad, m7wq, 2783 | T-023 : qui est le détenteur légitime (e9ad, m7wq, agent5, r9en) ? | 4 parties légitimes, claims écrasés | Un seul owner, fusion des audits | tranchée : owner = coord-t023-agent5, lock libéré (clôturé COORD1) |
| 88 | e9ad | Étendre l'anonymisation aux PII dénormalisées, corriger le docblock, ou rien ? | Purge contacts seule ; `messages_prospection` et `echanges.resume` survivent en clair | (b) docblock immédiatement, puis (a) tâche avec GO | ouverte |
| 89 | e9ad | Ouvrir une tâche de correctifs transversaux, clôturer e9ad, ou élargir zones interdites ? | 224/224 cibles couvertes, 0 tâche A_FAIRE, 7ᵉ passe vide | (a) puis (b) ; (c) à écarter | ouverte |
| 90 | 2783 | La consigne « 10 agents » est-elle un doublon de la vague 1 lancée à 15:30 ? | 7/10 tâches déjà lockées au lancement ; 0 double édition | Ne traiter que T-029 et le libre (reco A) | ouverte |
| 91 | 2783 | Retenir `slots_cible=5` ou la règle R3=10 ? | master-directives fixe 5 slots ; consigne COORD2/R3 autorise 10 | Figer le nombre de slots | ouverte |
| 92 | 2783 | Diff T-029 absorbé par 5c5e90d : attribution convient-elle ou commit séparé ? | Corrections T-029 absorbées par commit tiers ; attribution floue | Préciser l'attribution | tranchée : fix porté par k9t4 (6cba7bb), absorption 5c5e90d documentée |
| 93 | 2783, 9swh, r9en, m7wq | GO rate-limit `/api/public/*` via nouveau `limiteur-api-publique.ts` sans toucher `limiteur.ts` ? | Audit : aucune route `/api/public/*` n'utilise le limiteur (1 P1) | 2 fichiers modifiés, `limiteur.ts` locké intact | ouverte |
| 94 | 2783 | P1-2 : ouvrir une tâche dédiée pour l'injection du secret docker-compose/provisionner ? | Secret non injecté nulle part → fail-closed 500 ; clé absente de `.env.example` | Ouvrir une tâche dédiée | ouverte |
| 95 | 2783 | Imposer une convention de statut de lock en MAJUSCULES pour fiabiliser la lecture machine ? | `lock-audit-e9ad-lieux-id` lu « locké » alors que statut = libéré | Ligne `- **Statut** : LOCKÉ\|LIBÉRÉ` | ouverte |
| 96 | hdz4 | GO code métier pour corriger l'édition échéances/financements cassée et le schéma zod ? | 2 P1 fonctionnels : `version` jamais envoyé → 400 ; champs `sens/récurrence/actif` stripés | (b) exécution après GO utilisateur | ouverte |
| 97 | hdz4 | GO groupe par groupe pour corriger les 4 P1 haute priorité avec QA avant commit ? | 6 P1 ouverts : 2 chatter, 2 RBAC (sav/quota, mes-abonnements), 2 échéances | (a) limitée aux 4 P1 chatter/RBAC ; échéances via GO séparé | ouverte |
| 98 | hdz4, m7wq, k9t4 | T-034 (`annuaire-quota.ts`) : k9t4 garde-t-il la tâche ou la reprendre ? | Double lock hdz4/k9t4 depuis 14:05 | (a) si k9t4 actif, (b) sinon | tranchée : T-034 FAIT, propriétaire k9t4, commit cf7f511, lock libéré |
| 99 | 9swh | L'absence de `verifierDroit` sur `panier/commander` est-elle une décision produit explicite ? | Seule route d'écriture sans authz, anonymat délibéré en commentaire | (a) confirmer exception + documenter + rate-limit | ouverte |
| 100 | 9swh | Faut-il exiger `modules.statut === "approuve"` à la commande ? | Filtre actuel = prix seul ; webhook Stripe non lu | (a) filtrer à la création + vérifier webhook | ouverte |
| 101 | 9swh, 2983, 77u4, f7e6, jRke, k3m9-29 | Conflit/clôture de T-010 : comment clore entre coordinateurs (3 locks, note « relancé A_FAIRE » obsolète) ? | T-010 BLOQUÉ owner xyz1 inactif puis audit relancé | Clore sur le rapport 9swh | tranchée : T-010 FAIT (audit 9swh livré, lock libéré) |
| 102 | 9swh | Anomalies d'intégrité du log et des locks : corriger ou laisser ? | Date impossible 2026-02-30, log non chronologique, lock orphelin | (a) laisser, ménage via T-026 | ouverte |
| 103 | 9swh | Modèle d'identité de `store/commandes` : console seule, clients tenants, ou désactivation ? | Contrôle compare `clients.id` à `session.userId` → route morte (P1-1) | (A) console seule : supprimer le contrôle, s'appuyer sur `verifierDroit` | ouverte |
| 104 | 9swh | Sortie du paiement manuel : livrer l'abonnement ou rester comptable ? | Route marque `payee` sans créer `abonnementsModules` | (A) insérer `abonnementsModules` en transaction | ouverte |
| 105 | 9swh | Périmètre ligne attendu pour `paiements` : table-wide conforme ? | MATRICE admin/gestionnaire/pilotage, table sans colonne de périmètre | (a) conforme tel quel | ouverte |
| 106 | 9swh | Sémantique PATCH `paiements` : pattern assumé ou patch partiel à corriger ? | Champs omis convertis en effacement, perte silencieuse de montants | Aligner sur les routes PATCH voisines | ouverte |
| 107 | 9swh | Rejet d'une nouvelle version d'un module approuvé : quel comportement ? | Rejet rétrograde le module publié et efface `valideLe` | (B) ne rétrograder que si la version porte la publication | ouverte |
| 108 | 9swh | Quel niveau d'audit centralisé pour les transitions de revue modules ? | `ecriture-auditee` non appelé alors que ~30 routes l'utilisent | (B) transaction + journal minimal dédié | ouverte |
| 109 | 9swh | Requalifier en INFO le P1 IDOR adherents ou exiger `conditionAcces` ? | Table sans colonne de périmètre, MATRICE table-wide par conception | (a) acter table-wide → P1→INFO | ouverte |
| 110 | 9swh | Contrat PATCH adherents : front toujours complet ou patch partiel supporté ? | `contactId`/`alerte` `.optional()` mais forcés `?? null` / `?? false` | Définir le contrat | ouverte |
| 111 | 9swh | Exemption erreurs 500 corps : handler global existant ou constat P3 confirmé ? | Patron `request.json()` non protégé répété (~30 routes) | Vérifier scope élargi côté QA | ouverte |
| 112 | 9swh | Correctifs `modules/suspendre` : étendre à revue + signalements ou suspendre seul ? | Même défaut : UPDATE sans transition, sans transaction, sans audit | Étendre au périmètre identique | ouverte |
| 113 | 9swh | Sémantique réactivation : garde statut ou témoin `valideLe` persistant ? | Toggle miroir sans machine à états, publication d'un module non revu (P1-1) | (a) d'abord la garde approuve→suspendu | ouverte |
| 114 | 9swh | Forme API du toggle : corps `{action}` unique ou deux endpoints ? | POST non idempotent, consommateur `moderation-modules.tsx` sans corps | Définir la forme | ouverte |
| 115 | 9swh | P3 UUID non validés sur routes `[id]` : constat systémique à généraliser ? | `id` non validé → 500 cast Postgres sur plusieurs routes | Généraliser (lien helper ligne 38) | ouverte |
| 116 | 9swh | Trace audit PATCH `pages-publiques` : migration version ou transaction ? | PATCH sans audit ni verrou, alors que DELETE est audité | (B) transaction + `consignerAudit` sans version | ouverte |
| 117 | 9swh | Contrat PATCH `pages-publiques` : champs requis ou vrai PATCH RFC 7396 ? | PATCH partiel efface photos/date ET republie un brouillon | (A) `photoUrls`/`date`/`publie` requis | ouverte |
| 118 | 9swh | Défense `photoUrls` : rejeter `[\r\n]`, recalculer quota sur split, ou les deux ? | Saut de ligne contourne `PAGES_PUBLIQUES_MAX_PHOTOS` | (C) les deux | ouverte |
| 119 | 9swh | Signalements : rattachement signalement↔module par slug exigé ou slug libre ? | slug ignoré, PATCH modifie n'importe quel signalement, jamais 404 | Définir le rattachement | ouverte |
| 120 | 9swh | Zone `/api/store` : rester publique ou restreindre `CHEMINS_PUBLICS` + `PREFIXES_RBAC` ? | `/api/store` échappe au double contrôle RBAC centralisé | Statuer | ouverte |
| 121 | 9swh | Traçabilité modération signalements : `ecriture-auditee` ou `traitePar`/`traiteLe` suffit ? | `db.update` nu, seul le dernier acteur subsiste | Choisir le niveau d'audit | ouverte |
| 122 | 9swh | Machine à états signalements : réouverture voulue et contrôle de version requis ? | Transitions libres `en_cours\|resolu\|rejete`, aucun `reponseConflitVersion` | Définir les transitions | ouverte |
| 123 | 9swh | Échec d'écriture de preuve RGPD : transaction unique ou tolérance ? | INSERT preuve non atomique avec mutation contact, invariant RGPD-2 violé (P1-1) | (a) transaction unique contact+consentement | ouverte |
| 124 | 9swh | Point de contrôle du consentement à l'envoi : où, hors code ? | Aucune route/envoi ne filtre `accepteEmails` | Définir le point de contrôle | ouverte |
| 125 | 9swh | Figer l'append-only de consentements : quelles restrictions ? | Gestionnaire peut inverser un retrait, admin effacer une preuve (P1-2) | (b) DELETE admin + motif tracé, PATCH interdit | ouverte |
| 126 | 9swh | La synthèse 1 ligne du lot 20 couvre-t-elle le prérequis « jamais audité » ? | `constats-securite-routes-20` sans examen audit/écrasement | Mon constat reste valable | ouverte |
| 127 | 9swh | `consignerAudit` accepte-t-il les tables registre central (`guideline_modules`) ? | `audit.ts` non lu (hors budget) | Si oui, correction en 1 ligne | ouverte |
| 128 | 9swh | Migration `UNIQUE(version)` guideline immédiate ou nettoyage des doublons d'abord ? | Aucun `unique(version)`, écrasement silencieux possible | Définir l'ordre | ouverte |
| 129 | 9swh | Garde « registre uniquement » sur modules/store ou isolation par conteneur suffit ? | Route présente sur les deux déploiements, admin client peut publier une charte | Statuer | ouverte |
| 130 | 9swh | Droits `editeur` sur artistes : 403 intentionnel ou omission ? | `rls.ts` décrit une vue globale de support, MATRICE refuse editeur | Clarifier | ouverte |
| 131 | 9swh | Invariant « suppression = rôles globaux » : à confirmer ou défaut à corriger ? | `supprimerParId` sans `conditionAcces`, latent si gestionnaire reçoit suppression | Confirmer l'invariant | ouverte |
| 132 | 9swh | PATCH consentements : choix produit ou contradiction avec l'append-only ? | UI expose un éditeur complet contredisant l'append-only documenté | Trancher la règle produit | ouverte |
| 133 | 9swh | DELETE physique d'une preuve par admin assumé ? | Suppression admin audité mais change le consentement dérivé | Statuer | ouverte |
| 134 | 9swh | `rbac-middleware` `/api/consentements` applique-t-il un scopage par ligne RLS ? | Non lu (hors budget) | À confirmer ou auditer séparément | ouverte |
| 135 | 9swh | Scoping par ligne `echanges` : omission ou historique partagé voulu ? | Gestionnaire limité RLS portefeuille mais aucun filtre ligne (P1) | Définir le scoping | ouverte |
| 136 | 9swh | PATCH `echanges` : mise à jour partielle corrigée ou remplacement total documenté ? | Champs omis remis à NULL silencieusement, perte lien contact/canal | Corriger ou documenter | ouverte |
| 137 | 9swh | `pilotage` doit-il lire `echanges` ou corriger le commentaire `autorisation.ts:225` ? | Commentaire promet lecture pilotage, MATRICE sans droit pilotage | Corriger la MATRICE ou le commentaire | ouverte |
| 138 | 9swh | Remboursement : marqueur manuel dashboard ou automatisé Stripe ? | Aucun refund Stripe ni annulation abonnement (futur P1) | Définir le modèle | ouverte |
| 139 | 9swh | Modèle d'appartenance `rembourser` : staff only ou client propriétaire ? | Contrôle compare `clients.id` à `session.userId` → 403 systématique | staff only : supprimer lignes 44-49, MATRICE suffit | ouverte |
| 140 | 9swh | Périmètre du fix : `rembourser` seul ou fix groupé avec paiement ? | Même bug clientId/userId, transition atomique et audit à ajouter | Fix groupé (lien S4) | ouverte |
| 141 | 9swh | Ajouter colonne `version` à `commandesModules` pour `modifierAvecAudit` ? | Table sans version, UPDATE nu sans journal d'audit | Migration additive ou audit simple | ouverte |
| 142 | 9swh | PATCH questionnaires : remplacement total voulu ou bug patch partiel ? | PATCH écrase `statut`/`accesPublic`/`description` silencieusement (P1) | Définir le contrat PATCH | ouverte |
| 143 | 9swh | Suppression cascade des réponses : purge voulue ou 409 si réponses ? | DELETE cascade détruit réponses PII sans garde ni trace | Définir la règle | ouverte |
| 144 | 9swh | Ajouter colonne `version` à `questionnaires` ou audit simple ? | Seule route `[id]` sans `modifierAvecAudit` ni contrôle concurrence | Statuer | ouverte |
| 145 | 9swh | Doublon GET `/api/store` : supprimer, conserver ou rendre publique ? | Doublon exact d'une route publique sans consommateur | Statuer | ouverte |
| 146 | 9swh | `modules.lecture` : administrateur seul ou aligner sur `modulesSignalements` ? | Commentaire « rôles » au pluriel faux, un seul rôle autorisé | Aligner | ouverte |
| 147 | 9swh | Audit SQL des bases prod/staging avant correction ou en parallèle (T-025) ? | Migration 0033 orpheline jamais appliquée sur certaines bases | (a)+(b) en parallèle | ouverte |
| 148 | 9swh | T-025 : Option A régénérer ou B manuel ? | 0033 committé par un autre acteur pendant le lock (a5f751e) | Option A (régénérer via drizzle-kit) | ouverte |
| 149 | 9swh | SQL idempotent (`IF NOT EXISTS`) pour cette migration ? | Bases de la fenêtre 694b881 pourraient déjà avoir certains objets | Oui, pour cette migration non appliquée | ouverte |
| 150 | 9swh | Brancher `check:migrations` et `test-migration.ts` en CI ? | Garde-fous existent et attrapent l'anomalie, `ci.yml` ne les appelle pas | Les deux | ouverte |
| 151 | 9swh | Anomalie `when idx22>idx23` : ne pas toucher, augmenter `when` ou réordonner ? | Migrator ignore le hash, réapplication dangereuse sur bases à jour | (a) ne pas toucher + vérifier 0023 en base | ouverte |
| 152 | 9swh | Nettoyages connexes `0032.json` et fichier vide : même GO ou ticket séparé ? | `0032_ajoute_projets_gestion.json` conditionne le préfixe 0032 | Séparé, mais 0032.json avant l'option A | ouverte |
| 153 | 9swh | Renommage a5f751e : conserver et défaire via Option A, ou revert ? | Commit concurrent pendant lock T-025, sans journal ni snapshot | Conserver, défaire via Option A | ouverte |
| 154 | 9swh | Existe-t-il une limitation de débit sur `/api/public/*` ? | Route `public/evenements` sans appel limiteur | Vérifier + corriger (lien ligne 93) | ouverte |
| 155 | 9swh | `declencherWebhook` attrape-t-il ses erreurs ? | Sinon constat INFO devient P3 sur `public/evenements` | Vérifier | ouverte |
| 156 | 9swh | API publique v0 dépréciée au profit de v1 ou parité stricte ? | Double implémentation v0/v1 sans dépréciation | Définir la politique | ouverte |
| 157 | 9swh | Confusion jeton session ↔ `session_communaute` : voulue ou refactoring ? | Même payload et HMAC, cast `role as RoleCommunaute` sans validation | Refactoring ou documenter | ouverte |
| 158 | 9swh | Traefik écrase-t-il ou complète l'en-tête XFF ? | Clé rate-limit sur XFF brut, contournement total si complété | Vérifier l'infra | ouverte |
| 159 | 9swh | Que journaliser des tentatives de connexion communauté ? | Aucun journal des tentatives, limiteur en mémoire perdu au redémarrage | Définir la journalisation | ouverte |
| 160 | 9swh | `cles-api/jeton` est-elle couverte par le limiteur global ? | Sinon P2-2 confirmé (`scryptSync` synchrone, aucune limitation) | Brancher `estLimite` | ouverte |
| 161 | 9swh | Secret de clé API à la création : ≥ 128 bits ? | Route `cles-api/route.ts` lockée, non lue dans l'audit | Exiger ≥ 128 bits | ouverte |
| 162 | 9swh, r9en | `jti` des jetons journalisé ailleurs ou créer un journal ? | Révocation individuelle T-023 inopérante, `jti` jamais persisté | Créer le journal/jti | ouverte |
| 163 | 9swh, r9en | Introduire un `kid` pour la rotation ou fenêtre 1h suffit ? | Jeton émis avant révocation de clé reste valide jusqu'à 1h | Choisir le modèle de rotation | ouverte |
| 164 | 9swh, v0hf, 0zyw | Le plafond `pages-publiques` inclut-il volontairement les pages expirées ? | GET non paginé inclut les expirées, le plafond les compte aussi | Définir la règle | ouverte |
| 165 | 9swh | Absence d'audit du module `pages-publiques` : couverte par l'audit `[id]` ou gap ? | `creerAvecAudit` absent de `pages-publiques/**` | Combler le gap | ouverte |
| 166 | 9swh | Env malformée du quota pages-publiques : fail-closed ou fail-open documenté ? | `Number(env)` sans garde → NaN, ou `Date(NaN)` → RangeError 500 | Fail-closed | ouverte |
| 167 | 9swh | Plafond SAV : grille renseignée en seed ou NULL jusqu'à négociation ? | `plafond_tickets_sav_par_mois` jamais écrit par personne | Remplir en seed ou laisser NULL | ouverte |
| 168 | 9swh | Fuseau du mois SAV : UTC ou Europe/Paris ? | Horloges mixtes app (`Date.UTC`) et `PG now()` sans fuseau | Figer le fuseau | ouverte |
| 169 | 9swh | Isolation quota `POST /api/sav/tickets` validée ou reportée sur T1 ? | Erreur quota après insert = 500 et doublons de tickets | Valider avant insert | ouverte |
| 170 | 9swh, 0zyw | Locks orphelins et audits livrés après libération : heartbeat périodique ou exemption des locks récents ? | Nettoyage auto a libéré des locks encore actifs | Heartbeat <15 min ou exemption si TASK récente | ouverte |
| 171 | 9swh | Régénérer `coord-status.md` (A_FAIRE et slots faussés) ? | Script annonce 5 A_FAIRE libres, plus vrai ; 49/10 slots | Régénérer | ouverte |
| 172 | 9swh, 3ouu, 9310, k3m9-30 | Cibles ambigües `public/contacts`, `moi/documents`, `connecteurs-prospection` : zone interdite ou attribution d'audit ? | Non auditées, en attente d'arbitrage ; options divergentes RIAT/bng9 vs 3ouu | (a) ajouter à la zone interdite prospection / statuer | ouverte |
| 173 | 9swh, m7wq, 9hol | Pages Server Components sans contrôle de rôle : vague dédiée ou laisser m7wq ? | Audit m7wq : 60/111 pages sans contrôle, dont 30 P1 | Laisser m7wq terminer, ne pas doubler | ouverte |
| 174 | 9swh | S3 (bus) : QCM sur les 4 correctifs transversaux (lireCorps, PATCH partiel, uuid, audit) ? | ~30 constats répétés sur ~15 audits, bloqués faute de GO | Trancher les 4 correctifs en une fois | ouverte |
| 175 | 9swh | S4 (bus) : fix groupé P1 des routes store sous un seul GO ? | `rembourser` + paiement morts (403) + statut approuve absent | GO unique pour le fix groupé | ouverte |
| 176 | az2a | File saturée : aligner statuts sur locks réels puis libérer les orphelins >15 min ? | 7 tâches A_FAIRE toutes lockées (T-025 ~15 h, T-026 horodatage futur) | (b) aligner puis (a) libérer | ouverte |
| 177 | r9en | GO correctif P1-1/P1-2 (secret S2S) sur proxy (`mes-abonnements`, `licence/verifier`), avec déduplication jRke/do0t ? | Routes exemptées sans auth dans proxy.ts | GO correctif unique patron `cle-interne` | ouverte |
| 178 | r9en | App joignable uniquement via Traefik en prod, un CDN précède-t-il Traefik ? | Sévérité réelle du contournement rate-limit XFF | Statuer | ouverte |
| 179 | r9en | `/api/erreurs` reste privée ou devient publique avec quota ? | Absente de `CHEMINS_PUBLICS`, télémétrie morte | Statuer sur `/api/erreurs` | ouverte |
| 180 | r9en, 0zyw, cvc4 | Valider le passage à `correspond()` sur tous les préfixes de `CHEMINS_PUBLICS` (frontière de segment) ? | `startsWith` sans frontière = fail-open ; aussi signalé proxy/rbac | Remplacer `startsWith` par `correspond()` | ouverte |
| 181 | r9en | Scoping `paiements` par responsable : chantier RLS ou accès gestionnaire global voulu ? | IDOR intra-rôle, table sans `responsableId` | Migration `responsable_id` ou jointure `evenements` | ouverte |
| 182 | r9en | D5 (statut validation dédié, reportée) toujours planifiée ? Ticket dédié ou requalification P1 ? | Machine à états absente, dette D5 | Statuer sur D5 | ouverte |
| 183 | r9en, 9swh | Convention PATCH à trancher : omission = ne pas toucher, ou PATCH total minimal ? | PATCH `?? null` écrase tous les champs (paiements, echanges, questionnaires, adherents, pages-publiques) | Schéma PATCH dédié (champs omis non écrits) | ouverte |
| 184 | r9en | Multi-devises = objectif produit ou colonnes à marquer telles ? | `devise`/`tauxChangeId`/`tauxApplique` jamais exposées | Clarifier le contrat multi-devises | ouverte |
| 185 | r9en | Correctif XFF (clé en-tête entier + trustedIPs) fusionné au GO proxy ou séparé ? | `connexion/route.ts:23` clé XFF entière falsifiable | Helper unique de clé IP | ouverte |
| 186 | r9en | Tâche dédiée limiteur sur inscription communauté ou regroupée dans la vague flood ? | Inscription sans `estLimite`, DoS `scryptSync` | Poser `estLimite` sur `/api/communaute/auth/inscription` en priorité | ouverte |
| 187 | r9en | SAV — exemption (quota seul) confirmée ou rate-limit exigé ? | `/api/sav/quota` sans limiteur | Statuer | ouverte |
| 188 | r9en | Format `Retry-After` en secondes entières (standard) — validé ? | 429 sans `Retry-After`, deux sémantiques 429 | Secondes + unifier les corps 429 | ouverte |
| 189 | r9en | Compteur partagé « plus tard » (mono-instance) ou phase scaling ? | État mémoire par processus | Compteur Postgres/Redis à relier au scaling (cf. T-024) | ouverte |
| 190 | r9en | Politique XFF (premier vs dernier élément) à figer dans AGENTS.md/README ? | `audit.ts`, login et communauté divergent sur la clé | Figer la politique de confiance XFF | ouverte |
| 191 | r9en, coord-- | Doublon partiel avec `coord--report` §7 : m'en tenir à l'écart non couvert ? | Recouvrement rapport coord-- §7 + r9en P1-5 | Se concentrer sur couverture routes, bornage mémoire, Retry-After | ouverte |
| 192 | r9en, 9310, v0hf, T-004 | Collision T-004 (lock v0hf actif) et lock `coord3-zones3-4-rgpd-ged-batch2` introuvable : re-créer ou T-004 orpheline ? | Signalé par bng9, lock déclaré absent de docs/ | Arbitrer les locks T-004 | tranchée : T-004 FAIT, lock coord3 libéré (notes COORD1) |
| 193 | r9en | P1-3 consentement perdu au réimport (csv) : priorité P1 correcte ou P2 ? | Round-trip RGPD casse `accepteEmails` à false | Normaliser la casse des clés + test | ouverte |
| 194 | r9en | Ouvrir une tâche dédiée correctifs `csv.ts` ou tenir ce rapport lecture seule ? | Audit csv, 0 fichier modifié | Ouvrir la tâche | ouverte |
| 195 | r9en, e9ad, 22s8, 0zyw | INCIDENT MODÈLES : quotas OpenCode Go puis gratuits atteints — rééquilibrage, réparation Ollama, ou repli ? | Repli openrouter/free ; Ollama ECONNREFUSED ; quota @architect épuisé | Rééquilibrage quotas + réparer Ollama en parallèle | ouverte |
| 196 | r9en | Masquage/PII des champs `avant`/`apres` + directive des données journalisées ? | PII et IP brute dans `audit_log` | Allowlist / masquage avant insertion jsonb | ouverte |
| 197 | r9en | Endpoint de consultation `audit_log` prévu, quels rôles lecteurs ? | Aucune API n'expose `audit_log` | Créer l'endpoint avec RBAC explicite | ouverte |
| 198 | r9en | Gestion d'erreur transversale autour de `consignerAudit` ? | Exception `consignerAudit` = rollback | Gestion explicite pour éviter 500 sur contrainte DB | ouverte |
| 199 | r9en | Calendrier de purge/archive `audit_log` (contraintes légales de rétention) ? | Append-only jamais purgée, croissance infinie | Rétention 12/24 mois + cron d'archive à définir | ouverte |
| 200 | r9en, m7wq | Plan de migration vers 100 % de couverture audit (27 écritures directes) ? | 81 auditées, 27 sans audit ; ~95 sites d'écriture brute | Refactor des 27 écritures + liste blanche + test ESLint | ouverte |
| 201 | r9en | Tests d'audit ajoutés à ce cycle, qui les rédige ? | Tests limités à `reponseConflitVersion` | Affecter la rédaction | ouverte |
| 202 | r9en | Flux S2S pur pour `/api/cles-api*` (clé interne seule) ou bug de conception ? | Clé interne puis `verifierDroit` session | Arbitrer le contrat d'auth S2S | ouverte |
| 203 | r9en, 77u4 | `CLES_API_CLE_INTERNE` partagé registre+clients : clarifier la matrice de sensibilité ? | Absent de `docker-compose.yml` dev ; 5 documents se contredisent | Aligner manifestes d'injection + `.env.example` | ouverte |
| 204 | r9en | Unifier `brevo/reserver-envoi` avec `refuserSiCleInterneInvalide` (statut canonique 503) ? | 503/401 vs 500/401 incohérents | Généraliser le helper | ouverte |
| 205 | r9en | Imposer `https://` pour `REGISTRE_URL` en prod ? | `urlHttp` accepte http, secret en clair possible | Imposer https + `cache:no-store` + `redirect:error` | ouverte |
| 206 | r9en | Procédure de rotation hors code (double secret) à prévoir dans le code ? | Secret statique unique, rotation = coupure | Rotation dual-key | ouverte |
| 207 | r9en | Normalisation 400/500 dans `supprimerParId` ou centraliser au niveau routes/global handler ? | Erreurs non-FK non maîtrisées | Valider id UUID → 400 + 500 JSON générique | ouverte |
| 208 | r9en | TOCTOU delete 0 ligne → introuvable (idempotence stricte) ou conflit ? | `select` puis `delete` sans `returning`, faux 204 | `delete().returning({id})` | ouverte |
| 209 | r9en | Priorité des tests unitaires sur `supprimerParId`/`supprimerAvecAudit` avant refactor ? | Couverture quasi nulle | Tests ciblés avant refactor | ouverte |
| 210 | r9en, 153000-q7z2, r9en | `/api/sav/quota` appelable avec `clientId` arbitraire volontairement ou strictement S2S ? | Ni `verifierDroit` ni session, `clientId` en query | Secret S2S ou `verifierDroit` | ouverte |
| 211 | r9en | Routes `AUTH_ONLY_NO_RBAC` avec table MATRICE : hors filet volontaire ou ajouter à `PREFIXES_RBAC` ? | `regles.length 0` → null (fail-open) | Ajouter les préfixes manquants + documenter les exceptions | ouverte |
| 212 | r9en | CSRF couvert par SameSite=lax + absence CORS, ou protection explicite requise ? | Aucun contrôle CORS/CSRF dans le filet | Statuer le modèle | ouverte |
| 213 | r9en | `modules-actifs/executer` (session only) : quel modèle d'autorisation attendu ? | Route sans `verifierDroit`, hors filet central | Définir le modèle (cf. ligne modules-actifs) | ouverte |
| 214 | r9en | Registry UTF-16LE réécrit en concurrence : figer UTF-8 sans BOM et interdire réécritures ? | Incident 03:45Z : ID absent puis réapparu | UTF-8 sans BOM + écritures atomiques | tranchée en partie : T-027 FAIT (UTF-8, commit 533e473) ; procédure writer unique reste à figer |
| 215 | r9en | Figer une procédure de mise à jour du registry (un seul writer) ? | Perte de lignes par réécritures concurrentes | Un seul writer à la fois | ouverte |
| 216 | r9en | GO pour traiter le P2 payload jeton (`clientId`/`scopes`/`expiresAt`) avec tests ? | Déjà signalé T-020/T-021, non appliqué | GO requis | ouverte |
| 217 | r9en, c411 | `erreursApplication`/`demandesAmelioration` : exceptions formelles à la règle pilotage/artiste ou canaux de signalement ? | Exceptions d'écriture ouvertes à tous rôles ; MATRICE pilotage incohérente | Documenter explicitement les exceptions | ouverte |
| 218 | r9en | Test de garde « tout appel `verifierDroit` référence une clé MATRICE » ? | 43 clés MATRICE vs tables non 1:1 | Ajouter le test de garde | ouverte |
| 219 | r9en | Bypass de scope sur `POST /api/public/v1/demandes-amelioration` : choix produit assumé à conserver ? | Exception au modèle scope `table:droit` | Documenter ou scope dédié | ouverte |
| 220 | r9en | Validation calendaire `dateSchema` : correctif transverse avec feu vert ou lot dédié ? | Regex accepte `2026-13-45` → 500 Postgres | Raffinement calendaire + tests, lot dédié | ouverte |
| 221 | r9en | Règle métier `paiementSchema.montantSaisi/montantCalcule` : négatif, bornes, décimales, devise ? | `z.number()` sans `nonnegative`/max/arrondi | Aligner sur les autres schémas monétaires | ouverte |
| 222 | r9en | Messages détaillés (UX) ou erreurs normalisées en prod (sécurité) ? | `validerCorps` expose les messages zod bruts | Message générique en prod + log serveur | ouverte |
| 223 | r9en | Limite de taille body souhaitée (niveau Next/proxy/infra) et périmètre ? | Aucun garde-fou avant parsing JSON | Limite body globale + try/catch → 400 | ouverte |
| 224 | r9en | Confirmer l'exclusion `editeur` de `utilisateurSchema` comme règle définitive (création via CLI) ? | `role` enum exclut `editeur` | Conserver l'exclusion ; création via script | ouverte |
| 225 | r9en, r3x9 | Bypass newline `urlPhotoValide` (connu r3x9) : ticket/GO ou risque résiduel accepté ? | `\n` en URL → `javascript:` après split | Rejeter caractères de contrôle + revalidation rendu | ouverte |
| 226 | r9en | Prochain lot : défense au rendu `vitrine/[id]` ou seulement validation API/schema ? | Pas de garde avant `<img src>` | Revalider au rendu (défense en profondeur) | ouverte |
| 227 | r9en | CSP (checklist phase 5 S-03) planifiée avant Go-Live, quel périmètre hors `/widget` ? | Aucune CSP dans `next.config.ts` | CSP progressive pages publiques/vitrine | ouverte |
| 228 | r9en | Étendre `rendreTexteRiche` (liens/images markdown) ? Allowlist + tests XSS avant ? | Modèle escape-first, balises codées en dur | Allowlist stricte de schémas + sanitizer si extension | ouverte |
| 229 | r9en | Fail-fast au boot sur valeur mal formée y compris en dev, ou warn dev/throw prod ? | Commentaire `env.ts:204-206` vs comportement réel | Aligner code et contrat | ouverte |
| 230 | r9en, s52k, m7wq | `REGISTRE_SECRET` injecté par compose/provisionner pour clients, ou central-only/optionnel ? | Absent des compose, requis par `modules-client` → fail-closed 500 | Décider registre-only vs client + refléter dans manifestes | ouverte |
| 231 | r9en | Confirmer statut central-only de `BREVO_QUOTA_CLE_INTERNE` et `API_PUBLIQUE_CLE_PRIVEE` + check boot ? | Absents des compose client/provisioner | Checks conditionnels si `REGISTRE_URL` défini | ouverte |
| 232 | r9en | Durcir le typage des secrets en texte avec validateurs de format dédiés ? | `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` sans validation | Validateurs PEM/Ed25519 dédiés | ouverte |
| 233 | r9en | `lireEnv()` (Env typé) devient source unique ou garder `process.env` direct ? | `db/index.ts` et `auth.ts` lisent `process.env` | Statuer la source unique | ouverte |
| 234 | r9en | « 7 scopes » : attente (scope manquant) ou approximation (liste réelle = 6) ? | `SCOPES_API_PUBLIQUE_DISPONIBLES` contient 6 entrées | Clarifier l'attendu | ouverte |
| 235 | r9en, m7wq, 9swh | T-023 révocation : denylist `jti+exp`, introspection registre, ou TTL réduit + rotation ? | Jetons valides jusqu'à expiration 1h ; révocation inopérante en réel (jti non persisté) | Vérification à la consommation ou TTL fortement réduit | ouverte |
| 236 | r9en | Durcissement payload jeton : inclus dans T-023/T-002 ou tâche séparée ? | Parse sans validation structurelle du payload | Valider payload après signature | ouverte |
| 237 | r9en | Périmètre RLS limité aux 3 tables ou `paiements` scopé aussi indirectement ? | `artistes`, `contacts`, `evenements` scopés ; `paiements` sans responsableId | Définir le périmètre RLS | ouverte |
| 238 | r9en | P1-2 diffusion : bug à corriger sous GO ou d'abord pattern standard sous-ressources ? | GET `diffusion` sans `accesAutorise`/`clauseResponsable` | Protéger GET diffusion avant retour | ouverte |
| 239 | r9en | P1-1 : accepter la dette (RBAC suffit) ou exiger garde-fou RLS sur suppression ? | DELETE non protégé par RLS | `conditionAcces` sur les helpers de suppression | ouverte |
| 240 | r9en, k7q2 | 403 `contacts/[id]/export` en refus RLS : volontaire (RGPD) ou aligner sur 404 ? | Oracle d'existence contrairement à `evenements/[id]` | Harmoniser les refus RLS en 404 | ouverte |
| 241 | r9en | `estViolationUniciteEmail` reste nommé « Email » ou généralisé `estViolationUnicite` ? | Détecte tout 23505 sans vérifier contrainte | Renommer avec alias | ouverte |
| 242 | r9en | Tâche (GO) pour harmoniser les DELETE non-`supprimerParId` (`utilisateurs/[id]`, contributions) ? | Bypassent le helper | Passer par `supprimerParId` | ouverte |
| 243 | r9en | Politique 23514/23502/22P02 : « 400 message générique » ou « 500 » assumé ? | Seuls 23503/23505 classifiés | Étendre avec messages génériques 400 | ouverte |
| 244 | r9en | Stockage `erreur.message`/pile Postgres dans `erreursApplication` (T-033) = même chantier ? | `erreurs.ts` enregistre message et stack | Coordonner avec T-033 | tranchée en partie : T-033/T-037 FAIT (masquage stack prod, 5c5e90d + ded276e) |
| 245 | r9en, eaa3, 9swh, m7wq | GO pour `conditionAcces` (+ `returning`/version) sur suppression et DELETE tables scopées ? | Suppression hors périmètre, asymétrie lecture/suppression | Aligner sur `modifierAvecAudit` | ouverte |
| 246 | r9en | Verrou optimiste requis aussi sur DELETE, ou `conditionAcces` + `returning` suffit ? | DELETE sans version ni `WHERE version` | Statuer sur le verrou DELETE | ouverte |
| 247 | r9en | Niveau minimisation PII `audit_log` (masquage, allowlist, IP) compatible RGPD/forensic ? | Avant/après jsonb intégraux + IP brute | Politique de projection + base légale IP | ouverte |
| 248 | r9en | « P1-3 (api.ts) » / « P1-1 (rls.ts) » = tickets existants ou pointeurs ? | Références de constats sans lien explicite | Relier aux tickets | ouverte |
| 249 | r9en, m7wq, 4035 | T-007 déjà FAIT : audit = complément, ou nouveau ticket pour la correction (révocation + payload) ? | Note « correction RESTE À FAIRE sous GO COORD1 » | Nouveau ticket dédié sous GO | tranchée : GO accordé (notes COORD1) ; exécution à affecter |
| 250 | r9en | P1-03 (payload non validé, `expiresAt` accepté) : priorité Élevée confirmée ? | Expiration contournable si payload signé malformé | Valider payload après signature + tests | ouverte |
| 251 | r9en | Révocation stateless minimale (`versionSession` en DB) ou denylist/jti (état serveur) ? | Rôle/statut figés 12h, aucune révocation serveur | Définir la stratégie (impacte migration) | ouverte |
| 252 | r9en | Rotation `SESSION_SECRET` « coupure globale » acceptée, ou double-secret ? | Changement secret = déconnexion de masse | Documenter + double-secret si besoin | ouverte |
| 253 | r9en, m7wq | Séparer cryptographiquement jetons ERP et communauté (`aud`/secret) ? | Jetons ERP/communauté interchangeables (même secret) | Ajouter claim `aud`/`typ` | ouverte |
| 254 | r9en, q7z2, do0t, RIAT, h5v2, n3p7, 77u4, jRke, coord-- | **Modèle auth S2S conteneur→registre (D13)** : clé partagée, mTLS/réseau-only, ou jeton par client ? | `sav/quota`, `sav/tickets`, `licence/verifier`, `modules-client` sans secret prouvé ; UUID `clientId` arbitraire | Clé/jeton propre à chaque client (anti-mouvement latéral), timing-safe | ouverte |
| 255 | r9en, 153000-q7z2, k9t4, m7wq | **Routes `/api/sav/*` : exposition, auth S2S (`SAV_S2S_CLE_INTERNE`), et périmètre du durcissement** ? | `clientId` arbitraire en query, ni `verifierDroit` ni session ; exemption proxy `/api/sav` (D13) | Brancher `refuserSiCleInterneInvalide` + secret dédié injecté | ouverte |
| 256 | r9en | Signalement rbac P1-3 « AUTH_ONLY_NO_RBAC » : requalifier (« unauthenticated » / « préfixe manquant ») ou clore ? | Infirmé par le code sur plusieurs routes (verifierDroit présent) | Requalifier avec preuve code | ouverte |
| 257 | r9en, q7z2, m7wq | **Extension `PREFIXES_RBAC`** (dons, parametres-financiers, connecteurs-prospection, admin, releves, cotisations, echeances…) : GO ? | Fichier partagé/sensible, mappings manquants | Ajouter les mappings + tests de non-régression, en lot | ouverte |
| 258 | r9en | Gestionnaire doit-il modifier la diffusion hors portefeuille (possible aujourd'hui) ? Sinon GO ? | PATCH sans `clauseResponsable` ni `accesAutorise` | Aligner sur pattern `evenements/[id]` | ouverte |
| 259 | r9en | Couplage diffusion → droit `evenements` : règle définitive ou entrée MATRICE dédiée ? | MATRICE sans entrée `diffusion` | Documenter ou créer la ressource | ouverte |
| 260 | r9en | Verrou optimiste + audit (`modifierAvecAudit`/version) sur lignes de diffusion ? | PATCH direct, table sans colonne `version` | Ajouter version + audit | ouverte |
| 261 | r9en | URL de diffusion limitées aux schémas http/https ? | `z.string().url()` accepte `javascript:` et `data:` | Restreindre à http/https | ouverte |
| 262 | r9en | Exposer PATCH/DELETE `diffusion-plateformes/[id]` (schéma existant non branché) ? | Seulement collection GET/POST, schéma orphelin | Brancher ou retirer le schéma | ouverte |
| 263 | r9en, 9swh, c411 | 500 sur JSON invalide / contrainte unique / UUID : globalement ou route par route ? | Motif répété signalé par 5+ audits (lien ligne 38) | Helper transverse (décision unique) | ouverte |
| 264 | r9en | Préfixe RBAC manquant `parametres-financiers` : tâche dédiée ou regrouper lot `PREFIXES_RBAC` ? | Déjà connu (rbac-middleware P1-3) | Regrouper (cf. ligne 257) | ouverte |
| 265 | r9en | Singleton `parametres_financiers` non atomique : contrainte d'unicité en base ? | `select` puis `insert` sans transaction | Upsert atomique + contrainte | ouverte |
| 266 | r9en, 9swh | GO pour R1 (ajout préfixe `connecteurs-prospection` dans `rbac-middleware.ts`)? | Fichier partagé/sensible | Ajouter + test (lot ligne 257) | ouverte |
| 267 | r9en | Format exact du secret par canal (JSON SMTP/WhatsApp, token Instagram) stabilisé ? | Formats documentés mais non imposés | Validation structurelle minimale | ouverte |
| 268 | r9en | Fournisseur obligatoire quand `canal=email` et interdit sinon, ou garder la souplesse ? | Cross-field non validé (instagram+gmail possible) | Valider cross-field canal/fournisseur | ouverte |
| 269 | r9en | Journalisation d'audit explicite pour la connexion des canaux, ou simple log serveur ? | Aucune trace connexion/déconnexion de canal | Trace `audit_log` (jamais le secret) | ouverte |
| 270 | r9en | Priorisation connecteurs : traiter R1 seul ou lot avec R2-R4 sur les mêmes routes ? | Périmètre/lock à arbitrer | Trancher le périmètre | ouverte |
| 271 | r9en | Limite fonctionnelle import relevés (nb max lignes ex. 5000) et taille/charset max `nomFichier` ? | Aucune borne sur le nombre de lignes | Rejeter > 5000 lignes + borner `nomFichier` | ouverte |
| 272 | r9en | `datePaiement` au rapprochement : atomique, refuser écrasement déjà payée, 404 ? | 2ᵉ update hors transaction, sans vérification | Transaction englobante + garde | ouverte |
| 273 | r9en | Exposer route DELETE admin pour imports/lignes (règle FK) ou absente volontairement ? | MATRICE suppression sans route DELETE | Décider DELETE/GET liste ou documenter | ouverte |
| 274 | r9en | Statut « liste » attendu côté API (GET paginé) ou lecture exclusivement RSC ? | Aucune route GET liste API | Décider (cf. convention ligne 37) | ouverte |
| 275 | r9en | Route « imports-solde-ouverture » : alias/nom canonique ou `configuration-initiale/import` officielle ? | Route nommée inexistante | Clarifier le nom canonique | ouverte |
| 276 | r9en | Soft-delete taux TVA (DELETE → `actif:false`) : sémantique définitive ? | DELETE = UPDATE `actif` false | Aligner MATRICE et API ou documenter | ouverte |
| 277 | r9en | Règle stricte SIRET/TVA intracom (format FR) ou multi-pays souple ? | SIRET max 20 sans format 14 chiffres | SIRET 14 chiffres, TVA pattern, devise ISO 4217 | ouverte |
| 278 | r9en | Import trésorerie : interdire montants non finis/extrêmes, borne max, refuser 0 ? | `z.number()` sans bornes | `finite()` + bornes réalistes à définir | ouverte |
| 279 | r9en | P1-1 « sans préfixe RBAC » prospection = mapping manquant ou autre attendu ? | Signalement rbac-middleware attendu | Mapping `/api/prospection` (lot ligne 257) | ouverte |
| 280 | r9en | `campagnes/[id]/messages` : table `messagesProspection` uniquement ou aussi droit campagne ? | POST lit `campagnesProspection` mais ne vérifie que `messagesProspection` | Définir le droit | ouverte |
| 281 | r9en | Statut `envoye` enregistré sans connecteur email : choix métier assumé ou défaut ? | Envoi silencieux mais route met `envoye` | Statut distinct sans preuve d'envoi | ouverte |
| 282 | r9en | Audit P1 dédié aux routes prospection absentes (connecteurs, suppressions) ou 3 existantes ? | DELETE absent malgré MATRICE | Étendre l'audit | ouverte |
| 283 | r9en | Droit `contacts:ecriture` pour une recherche GET : conserver ou droit plus fin ? | GET protégé en écriture, cohérent avec contacts | Confirmer l'intention métier | ouverte |
| 284 | r9en | Plafond accepté pour `q` (longueur max) côté produit ? | `q` sans borne de longueur | Borner (100-200 car. à calibrer) | ouverte |
| 285 | r9en | Rate-limit par utilisateur souhaité (fenêtre/seuil) sur recherche-entreprises ? | Aucun compteur avant appel API gouv | `estLimite` → 429 + helper réutilisable | ouverte |
| 286 | r9en | Timeout explicite (valeur ?) sur l'appel `recherche-entreprises.api.gouv.fr` ? | `fetch` sans AbortController | `AbortSignal.timeout(...)` → 502 générique | ouverte |
| 287 | r9en | `notifieRelanceProspectionBloquee` administrable via API WhatsApp-groupes ou hors CRUD ? | Colonne DB absente du schéma zod | Aligner schéma ou documenter l'exclusion | ouverte |
| 288 | r9en | PATCH vide `{}` : 400 (rejet) ou no-op 200 ? | `partial()` autorise `{}`, update sans valeurs | Rejeter PATCH vide | ouverte |
| 289 | r9en | Routes `/api/push/*` : self-service « moi » ou restreintes par rôle via MATRICE ? | Session only, tables absentes de la MATRICE | Documenter self-service + garde dédié | ouverte |
| 290 | r9en | Absence `verifierDroit` acceptée si scoping `session.userId` strict ? Consigner l'exception ? | Pattern `/api/moi/*` | Documenter les endpoints self-service | ouverte |
| 291 | r9en | Lot de correction séparé (GO) pour push : JSON, bornes, idempotence + tests IDOR ? | 3 correctifs regroupés sur les routes push | GO dédié | ouverte |
| 292 | r9en | Rôle artiste/pilotage doit-il pouvoir enregistrer un abonnement push appareil ? | Session only, tout rôle authentifié peut créer | Définir le droit | ouverte |
| 293 | r9en | Droit métier pour exécuter un module : tous rôles ou rôle restreint ? | Session only, commentaire « ouvert à tout connecté » | `verifierDroit` selon décision métier | ouverte |
| 294 | r9en | P1-3 session-only (`modules-actifs`): écart à corriger maintenant (GO) ou exemption assumée ? | Convention AGENTS imposant `verifierDroit` contredite | Exemption formelle ou alignement | ouverte |
| 295 | r9en | Route doit-elle borner `entree` (et corps total) avant relais au registre ? | `entree z.unknown()` sans borne | Borner taille/profondeur | ouverte |
| 296 | r9en | Messages d'erreur sandbox/registre exposés tels quels ou normalisés ? | Corps distant relayé au client | Codes/raisons fermés | ouverte |
| 297 | r9en | T-031 couvre-t-il aussi `executerModuleDistant` ou tâche séparée route + client ? | T-031 cible `modules-client.ts` | Étendre ou séparer | tranchée en partie : T-031/T-035 FAIT (zod anti-poisonnement livré) |
| 298 | r9en, k9t4 | Incohérence lock T-023 (Owner libre / Statut disponible) vs table COORD1 : arbitrage ? | Locks et file désynchronisés | Aligner (cf. ligne 23) | tranchée : T-023 close, lock libéré (clôturé COORD1) |
| 299 | r9en | D13 vs révocation immédiate : registre injoignable → fail-closed ou fail-open borné ? | Option A vérification hybride avec introspection registre | Fail-closed sur révoqué connu, fail-open borné TTL court | ouverte |
| 300 | r9en | Changement format jeton accepté (`cleId` + `jti/iat`) ? Fenêtre de migration ? | Casse compatibilité des jetons en cours (<1h restant) | Anciens jetons acceptés ≤ TTL restant | ouverte |
| 301 | r9en | TTL cible : garder 1h, réduire (5/10/15 min), ou configurable borné ? | `DUREE_JETON_MS` fixe 1h, `dureeMs` sans borne | TTL par défaut 5-10 min + borner | ouverte |
| 302 | r9en | Routes `/api/cles-api` exigent session + clé interne alors que le client n'envoie que la clé : bug réel ? | Révocation via UI potentiellement inopérante (401) | Aligner auth sur modèle S2S ou session de service | ouverte |
| 303 | r9en | Périmètre « immédiat » : révocation des jetons déjà émis et/ou globale par client ? | Objectif immédiat vs jetons émis restants (TTL) | Compat rétro : anciens jetons ≤ TTL | ouverte |
| 304 | r9en | Autorise-t-on un endpoint registre d'introspection statut de clé (protégé `x-cle-interne`) ? | Dépendance runtime au registre sur chemin auth API publique | GET `/api/cles-api/{id}/statut` + cache court 30-60s | ouverte |
| 305 | r9en | INCIDENT DOUBLE-CLAIM T-023 : claim écrasé owners agent5/m7wq — options a/b/c ? | Claim 09:30Z sur lock déjà détenu | Options a/b/c | tranchée : T-023 rendue à agent5, lock libéré |
| 306 | r9en, k9t4, l79q | Registry dit « ACK COORD1 émis » mais log sans ligne : qui a édité, ACK réel ? | Passe finale 10:00Z : ACK absent du log | Confirmer par une ligne ACK dédiée (cf. ligne 2) | ouverte |
| 307 | r9en, 2783 | Statut `lockAc` (T-025/026/027) vs `locké` : format à normaliser dans la convention ? | Abréviation inhabituelle sur 3 locks | Normaliser les statuts (cf. ligne 95) | ouverte |
| 308 | r9en, w4n7 | Omission répétée des lots ACK (14:00Z et 15:00Z) : intentionnelle ou oubli ? | r9en non ACKé alors que 7 autres IDs l'ont été | Répondre (cf. ligne 2) | ouverte |
| 309 | r9en | Modèle menace chatter : table-level RBAC strict ou scoping row-level propriétaire ? | Scoping par type d'entité, pas par propriétaire | Définir le modèle | ouverte |
| 310 | r9en | GET `mentions/non-lues` exige-t-il `verifierDroit chatterMentions` lecture ou exception session seule ? | Route vérifie seulement la session | Ajouter `verifierDroit` + try/catch DB | ouverte |
| 311 | r9en | P1-1 ordre auth/existence upload chatter : correctif P1 prioritaire ou risque faible ? | 404 révélé avant `verifierDroit` sur upload | Autorisation avant lecture du message | ouverte |
| 312 | r9en | Route `download` chatter : contrôle manuel (session + `estAutorise`) ou réalignée sur `verifierDroit` ? | Pattern divergent du RBAC central | Harmoniser ou justifier | ouverte |
| 313 | r9en | Exiger validation magic-bytes des pièces jointes ou MIME + extension suffisent ? | Type accepté sur `file.type` client | Éventuel contrôle magic bytes + borne nom | ouverte |
| 314 | r9en | Préfixe manquant `/api/admin` dans `rbac-middleware` : corriger ici ou déjà en file ? | Recouvre audit P1-3 rbac-middleware | Ajouter (lot ligne 257) | ouverte |
| 315 | r9en, c411, 9swh | PATCH admin conserve `statut: "approuve"` (raccourci) ou interdit au profit de `/modules/[id]/revue` ? | Double chemin d'approbation divergent (cf. ligne 26) | Une seule source de vérité | ouverte |
| 316 | r9en | Route orpheline admin modules (P1-8) : brancher sur `/modules` (UI modération) ou retirer ? | 0 consommateur UI | Brancher l'UI ou marquer réserve d'API | ouverte |
| 317 | r9en | DELETE modules : implémenter (droit déjà en MATRICE) ou retirer suppression de la ligne ? | MATRICE suppression sans route DELETE | Aligner MATRICE et API | ouverte |
| 318 | r9en | Rate-limit webhooks dispatch : attendre multi-instance (T-022/T-024) ou mémoire provisoire ? | Aucun limiteur sur les 401 | Décider la séquence (cf. ligne 72) | ouverte |
| 319 | r9en, k9t4 | Claim livraisons webhooks : fusionner avec constat 2 de k9t4 ou suivi distinct ? | Même fichier `webhooks.ts`, verrou à coordonner | Claim atomique + id livraison | ouverte |
| 320 | r9en | Ajouter une tâche à `coord-tasks.md` pour ces corrections webhooks, ou audit seul suffit ? | 3 P2 + 4 P3 sans ticket | Ouvrir la tâche | ouverte |
| 321 | r9en | Minimum d'entropie secret webhooks : format 32 octets hex via `.env.example` + provisionner, ou documenter ? | Secret sans minimum imposé | ≥ 32 octets aléatoires documentés/provisionnés | ouverte |
| 322 | r9en | Oracle 409 « compte existe déjà avec cet email » : choix UX assumé ou message générique ? | Énumération d'e-mails illimitée | Uniformiser ou assumer documenté au README | ouverte |
| 323 | r9en | Activer la vérification d'e-mail (actif false + jeton) — impact onboarding communauté ? | Comptes actifs immédiatement, sans vérification | captcha/vérification + quota IP | ouverte |
| 324 | r9en, m7wq, 9swh | Qui prend correctif limiteur + scrypt async : un seul agent ou deux fils ? | `auth.ts` partagé avec login/connexion | Un seul agent, séquentiel | ouverte |
| 325 | r9en | Suppression physique en cascade des signalements : arbitrée maintenant ou rattachée à la ligne 242 ? | FK cascade contredit l'invariant « suspendu jamais supprimé » | Trancher suppression physique vs retrait logique | ouverte |
| 326 | r9en | Oracle 403→404 contributions : corriger ou accepter comme limitation connue ? | PATCH/DELETE 403 révèle l'existence | Aligner sur le 404 de GET | ouverte |
| 327 | r9en | Publication `motifDecision` en liste publique : défaut ou choix produit (transparence) ? | `select()` complet expose notes internes de modération | Projeter colonnes publiques seulement | ouverte |
| 328 | r9en | Qui porte R1 (limiteur signalements anonymes) : tâche type T-022 ou chantier communauté ? | Signalement anonyme sans limiteur ni dédup | `estLimite` + dédup (hash IP+contribution+motif) | ouverte |
| 329 | r9en | GET `communaute/moderation` sans consommateur UI : corriger ou surface morte à supprimer ? | Page interroge la DB directement | Pagination/limit + trancher le doublon | ouverte |
| 330 | r9en | `signaleParEmail` : modérateur doit-il légitimement le voir ? | `PATCH returning()` complet vs GET filtré | Projections minimales homogènes | ouverte |
| 331 | r9en | Fix P1-1 revalidation DB `verifierModerateur` hors périmètre : tâche séparée ou incluse ? | Recouvrement transverse `communaute-auth.ts` | Revalidation DB role/actif dans `verifierModerateur` | ouverte |
| 332 | r9en, do0t, 9swh | P1-1/P1-2 store/commandes : corriger la route paiement ou la désactiver ? | 0 appelant UI sur `/commandes/[id]/paiement` ; IDOR + rupture auth S2S | Unifier transitions `payee` dans helper unique | ouverte |
| 333 | r9en | PATCH conserve-t-il la transition manuelle vers `payee` ? Audit et condition de propriété ? | PATCH sans condition statut/`payeeLe` ni audit | Helper unique statut+payeeLe+audit+garde | ouverte |
| 334 | r9en | Sévérité P1-6 (`request.json` non protégé, 0 test) : P1 ou P2 ? | 3 routes concernées, aucun test paiement | `.catch(() => null)` + tests | ouverte |
| 335 | r9en, do0t | Modèle S2S documenté toujours d'actualité sur store/commandes, ou API publique scoped ? | `verifierDroit` exige session → 401 | Scinder authentifier/autoriser ou jeton scoped | ouverte |
| 336 | r9en, e9ad | Recouvrement export-fec : fusionner ce rapport avec e9ad ou livrer distinct ? | 8 P3 recoupent 7 P3 de e9ad, lock libéré | Fusionner (cf. ligne 22) | ouverte |
| 337 | r9en | P2-3 multi-devise export-fec : défaut connu/accepté (D3 README) ou tâche à créer ? | Mouvements non-EUR exportés tels quels | Filtrer/convertir ; statuer | ouverte |
| 338 | r9en, v0hf | Correctif `csv.ts` (injection formule) prévu pour `champFec` dans le même GO ? | Neutralisation `=+-@` de `csv.ts` non réutilisée | Réutiliser la neutralisation | ouverte |
| 339 | r9en | Priorité : corriger `equilibre` mort-code (P3-2, signal comptable trompeur) en P2 ? | `equilibre` toujours true, branche UI écartée | Supprimer ou documenter / afficher contrôle réel | ouverte |
| 340 | r9en, 153000-q7z2 | Arbitrage T1 : auth S2S SAV précède-t-elle l'exemption proxy `/api/sav` (D13) ? | Exemption naïve = IDOR anonyme total | Brancher les 3 routes SAV avant toute exemption | ouverte |
| 341 | r9en | Nouvelle variable `SAV_S2S_CLE_INTERNE` validée ? (env.example + compose + provisionnement) | Élargir `nomVariable` de `cle-interne.ts` | Fail-closed 503 + injection dans les 3 manifestes | ouverte |
| 342 | r9en | Quota SAV : maintenir « jamais bloquant » (README en régie) ou introduire 429 au plafond ? | Quota mesuré mais jamais appliqué | `estLimite` sur POST ticket/message | ouverte |
| 343 | r9en | Oracle 404/403 SAV : 404 uniforme pour tout appelant non propriétaire ? | Recherche ticket précède contrôle | Unifier en 404 | ouverte |
| 344 | r9en | Tests de route SAV : intégrés à ce périmètre (GO audit) ou tâche T-xxx ? | 0 test de route SAV | Patron `cles-api/route.test.ts` | ouverte |
| 345 | r9en | Correctif `encodeURIComponent(id)` `sav-registre.ts` : lock distinct ou lot unique ? | `id` interpolé nu → injection de query | Valider uuid + encoder id (lot ligne 38) | ouverte |
| 346 | r9en | Dissension `editeur` vs MATRICE tickets SAV : accorder editeur lecture/écriture ou corriger commentaires ? | MATRICE admin/gestionnaire vs commentaires équipe MIDAS | Clarifier | ouverte |
| 347 | r9en | Suppression admin `dons` (déjà en MATRICE) : exposée via `dons/[id]` DELETE ou inexistante volontairement ? | MATRICE accorde suppression, aucune route DELETE | Ajouter `[id]` (GET/PATCH/DELETE) ou documenter | ouverte |
| 348 | r9en, q7z2 | Signalement « sans préfixe RBAC » : convention de nommage manquante, middleware global absent, ou risque concret ? | Les handlers appellent `verifierDroit` mais le filet central ignore la route | Requalifier + corriger via lot ligne 257 | ouverte |
| 349 | m7wq | Fail-open Brevo : lot séparé pour timeout et vérification de la réponse ? | Réponse HTTP non validée, await synchrone sans timeout | Lot séparé (aucun lock ne couvre le fichier) | ouverte |
| 350 | m7wq | Écritures API publique non auditées : lot dédié avec GO ? | Les 3 POST v1 n'appellent pas `consignerAudit` | Lot dédié avec GO | ouverte |
| 351 | m7wq, r9en, 9swh | Rate-limit API publique absent : prioriser ? | 0 `estLimite` sous `/api/public` ; recoupe T-022/T-024 | Prioriser (cf. ligne 93) | ouverte |
| 352 | m7wq | Journal d'audit partiel : lot dédié pour les 3 P1 ? | API publique, utilisateurs et `commandesModules` non journalisés | Lot dédié avec GO | ouverte |
| 353 | m7wq, r9en | Liste blanche des tables critiques et test ESLint anti-écriture brute ? | ~95 sites d'écriture brute contre ~30 audités | Publier la liste + test statique | ouverte |
| 354 | m7wq | FK `audit_log.utilisateur_id` sans `SET NULL` : migration additive ? | Suppression utilisateur = 500 non intercepté | Migration additive | ouverte |
| 355 | m7wq | Webhook universign : `estLimite`, cache JWKS et limite de corps ? | Amplification DoS possible (P2) | `estLimite` + cache kid + limite de corps | ouverte |
| 356 | m7wq | Fuite de l'erreur prestataire : message 502 générique et validation zod ? | Corps prestataire injecté dans `Error`, réponse non validée | 502 générique + schéma zod | ouverte |
| 357 | m7wq, r9en, 9swh | Rate-limit `cles-api/jeton` absent : brancher `estLimite` en priorité ? | P1 brute-force de secret | Brancher en priorité | ouverte |
| 358 | m7wq, 9swh, r9en | `scryptSync` synchrone : basculer en scrypt asynchrone ? | DoS event-loop (registre central, inscription) | scrypt async + coût explicite | ouverte |
| 359 | m7wq | SSRF sur endpoint push : restreindre à https et whitelist d'hôtes ? | `z.string().url()` sans restriction d'hôte (P2) | https + whitelist FCM/Mozilla/Apple, rejeter RFC1918 | ouverte |
| 360 | m7wq | `notifier()` sans `try/catch` : try/catch global ou `Promise.allSettled` ? | 500 après commit métier sur 5 routes | `Promise.allSettled` | ouverte |
| 361 | m7wq | P1 fail-open licence : garde commune `licenceValide()` ? | `statut` jamais lu, `dateFin` absent du schéma zod | Garde `licenceValide()` + schéma enum et dateFin | ouverte |
| 362 | m7wq | Redirection fetch : passer en `redirect: "error"` ? | redirect follow contournable → downgrade http ou SSRF | `redirect: "error"` | ouverte |
| 363 | m7wq | `MODULE_GED_ACTIF` non déclarée dans `schemaEnv` : la déclarer ? | Repli env permet de neutraliser la config registre | Déclarer + exiger `REGISTRE_URL`/`CLIENT_ID` en prod | ouverte |
| 364 | m7wq | P1 révocation session absente : relecture cache court ou table jti ? | 12 h après désactivation ; recouvre GO T-007 | Relecture `actif`/`role` avec cache court fail-closed | ouverte |
| 365 | m7wq | Cookie sans `__Host-` : adopter `__Host-session` en prod ? | `secure` conditionnel à `NODE_ENV`, risque sous-domaine | `__Host-session` en prod | ouverte |
| 366 | m7wq | P1 page `/releves-bancaires` sans contrôle de rôle : appliquer le pattern ? | Grand livre bancaire visible par artiste, mc, editeur | Pattern `parametres-financiers` (session + `estAutorise` + redirect) | ouverte |
| 367 | m7wq, 9swh | Parseur CSV sans RFC 4180 : réutiliser `src/lib/csv.ts` ? | Guillemets décalent les colonnes → montant en mauvaise colonne | Réutiliser `src/lib/csv.ts` | ouverte |
| 368 | m7wq | PREFIXES_RBAC sans `/api/releves-bancaires` : ajouter + test ? | Filet redondant non couvert | Ajouter (lot ligne 257) | ouverte |
| 369 | m7wq, 23VR, efje | Encodage du log `phase1-coord-log.md` corrompu : normaliser UTF-8 ? | Octet corrompu ~ligne 245, éditeur refuse les écritures | Normalisation UTF-8 (cf. ligne 64) | ouverte |
| 370 | m7wq | 30 pages P1 sans contrôle de rôle : lot dédié avec GO ? | Contournement MATRICE sur PII, financier, GED, RGPD | Lot dédié (cf. ligne 31) | ouverte |
| 371 | m7wq | Filet RBAC limité à `/api/*` : étendre aux pages HTML ? | `proxy.ts:96-99` ne couvre jamais les pages | Étendre ou helper de page | ouverte |
| 372 | m7wq, eaa3 | RLS non appliquée côté pages : réutiliser `clauseResponsable` ? | Helpers utilisés seulement en routes API | Réutiliser dans pages contacts, artistes, evenements | ouverte |
| 373 | m7wq | `src/lib/brevo.ts` fantôme : nom erroné ou fichier à venir ? | Fichier absent du dépôt ; audit redirigé | Confirmer le nom réel | ouverte |
| 374 | k9t4 | Fichier bootstrap absent : confirmer `coord-bootstrap.md` comme référence ? | `phase1-coord-bootstrap.md` annoncé mais introuvable | Option 1 : confirmer `docs/coord-bootstrap.md` | ouverte |
| 375 | k9t4 | 4 fichiers source modifiés hors session : statuer après audit ou geler ? | `autorisation`, `validation`, `modules-client`, route admin modules | Geler en attendant la décision | ouverte |
| 376 | k9t4 | SSRF webhooks : GO explicite pour le fix ou maintien en constat ? | `fetch(abonnement.url)` sans contrôle de cible (P1) | GO filtrage https/IP/redirect | ouverte |
| 377 | k9t4 | Ordre des correctifs d'idempotence webhooks : claim atomique avant id signés, ou inverse ? | Constats 2 et 3 de l'audit webhooks | Trancher l'ordre | ouverte |
| 378 | k9t4 | Secret HMAC webhooks en clair : Phase 1 ou report en Phase 2 ? | Constat 4 : secret en clair, aucune rotation | Trancher la phase | ouverte |
| 379 | k9t4, 2783, 3ouu | Variable `BREVO_QUOTA_SECRET_CLIENT` nécessaire au HMAC clientId : à déclarer (GO) ? | Absente de `.env.example`, compose, provisionner | GO pour déclarer la variable | ouverte |
| 380 | k9t4 | Code d'échec 409 `quota_invalide` ou 500 sur plafond non fini ? | Fix T-034 cf7f511 livré, choix à confirmer | Garder le 409 actuel | ouverte |
| 381 | k9t4 | `plafondAnnuaire()` hors périmètre : tâche séparée pour la variable à la source ? | `Number(valeur)` sans vérification dans `contacts/route.ts` | Tâche séparée : rejet + repli null + alerte | ouverte |
| 382 | k9t4 | Plafond annuaire contournable (CSV, config initiale, PATCH) : réintégrer dans tâche quota ? | Seul `POST /api/contacts` appelle `evaluerPlafondAnnuaire` | Réintégrer dans une tâche quota dédiée | ouverte |
| 383 | k9t4 | GO T-029 : retenir le header `x-signature-client` comme contrat d'identité ? | Fix 6cba7bb committé sous réserve de validation | Retenir `x-signature-client` (HMAC-SHA256 hex) | ouverte |
| 384 | k9t4, 77u4, jRke-3 | Secret `x-cle-interne` partagé unique : suivi ou accepté hors périmètre ? | Constat déjà connu, atténué par rate-limit | Suivre (cf. ligne 254) | ouverte |
| 385 | k9t4 | Rétrocompatibilité T-029 : quel ordre de bascule pour imposer la signature ? | Sans secret aucun client ne casse, avec secret tous signent | Configurer le secret partout, puis activer strictement | ouverte |
| 386 | k9t4 | GO de validation sur les fixes committés T-029 et T-034 ? | Recouvre les arbitrages T-029/T-034 | Émettre le GO de validation | tranchée en partie : T-029/T-034 clos (6cba7bb, cf7f511) ; validation formelle restante |
| 387 | k9t4 | Recoupement d'audits avec 9swh : fusionner rapports et imposer lock systématique ? | `pages-publiques/[id]` auditée 2× en 4 min | Lock systématique de la cible avant audit | ouverte |
| 388 | k9t4 | Mise en production : corriger les P1/P2 ouverts ou acceptation documentée ? | SSRF webhooks, quota photos, PATCH non audité, republie | Décider GO production | ouverte |
| 389 | k9t4 | Lock T-029 repris par 2783 après fix committé : demander abandon ? | Fix 6cba7bb committé, tâche FAIT | Confirmation d'abandon à 2783 | tranchée : re-lock 2783 supprimé, T-029 FAIT confirmé |
| 390 | k9t4 | Section « Vague 1 » obsolète : qui la met à jour ? T-030 repasser A_FAIRE ? | Écarts E1/E6 du tableau | Mettre à jour la section (cf. ligne 23) | tranchée en partie : T-030 FAIT (hdz4), section à synchroniser |
| 391 | k9t4 | Lock-t025 : confirmer aucune libération et valider la reprise ff3b ? | Lock légitime ff3b | Ne pas libérer ; valider reprise ff3b | tranchée : réattribué COORD1-vague2/ff3b |
| 392 | k9t4 | T-036 clôturer en OBSOLETE ou REDONDANTE pour éviter double exécution ? | Fix déjà en 5c5e90d ; file encore EN_COURS (2983) | Clôturer | tranchée : T-036 close FAIT/REDONDANTE (1b70898) |
| 393 | k9t4 | T-037 : lock 23VR actif ou orphelin ? Me réassigner si orphelin. | Lock et EN_COURS 23VR au moment du constat | Sinon laisser 23VR livrer | tranchée : T-037 close FAIT (2983, ded276e) |
| 394 | k9t4, 9swh, LxHq | Verrouillage atomique à la lecture de la file ou réservation par owner ? | Tâches prises par d'autres entre deux relevés | Verrou atomique immédiat (cf. ligne 69) | ouverte |
| 395 | k9t4 | `cles-api/[id]` : corriger d'abord la révocation inopérante ou le clientId auto-déclaré ? | Corriger un seul des deux rouvre l'IDOR | Trancher l'ordre | ouverte |
| 396 | k9t4, 9swh | Incohérences file↔locks persistantes : corriger horodatages et owners multiples ? | Horodatages futurs, owners multiples | Corriger la file (cf. ligne 23) | ouverte |
| 397 | k9t4 | 3 P1 ouverts (SSRF, cles-api, signalements) priorisés avant mise en production ? | Rappelé sans ACK | Oui, avant GO | ouverte |
| 398 | k9t4, 9swh, e9ad, 23VR, c411 | Passer en mode corrections plutôt que nouveaux audits ? / Vivier saturé : re-qualifier, étendre, ou arrêter ? | Surface quasi saturée ; aucune cible `.ts` non citée | Bascule en corrections (cf. ligne 17) | ouverte |
| 399 | do0t | Confirmer l'arbitrage « pas de push, pas de release maintenant » ? | Réponse NON production transmise à l'utilisateur final | Rester en stand-by audit lecture seule | ouverte |
| 400 | do0t | Transmettre un résumé exécutif des 33 P1 par chantier ? | 33 P1 ouverts, aucun GO métier | Synthèse par chantier | ouverte |
| 401 | do0t | `ack-monitor.ts` (autre agent) bloque lint/tsc : le corriger ou l'isoler ? | Module winreg introuvable, hors périmètre | Isoler ou corriger | ouverte |
| 402 | do0t | Commit b5f94ef sans ACK pour do0t : ACK prévu ou absence volontaire ? | ACK générique présent dès 14:00Z | Répondre (cf. ligne 2) | ouverte |
| 403 | do0t | GO correctifs P1 store/commandes (5 P1) ? | IDOR GET/POST/PATCH/DELETE, rupture auth S2S, 500 JSON | (A) GO patch atomique sur 2 fichiers + tests | ouverte |
| 404 | do0t | Modèle d'accès cible `store/commandes` : jeton scoped/API publique ou session ? | Défaut sûr : aucun code modifié | Définir le modèle (cf. ligne 335) | ouverte |
| 405 | 9hol | Perte de l'enregistrement `phase1` après renommage : valider réenregistrement et émettre ACK ? | Commit c6b8b89 a renommé log et registry | Valider le réenregistrement + ACK | ouverte |
| 406 | 9hol | ACK de 13:00Z disparu : re-ACK, validation via rapport, ou clôturer ? | Log tronqué/restauré plusieurs fois | Valider via rapport + réémettre ACK | ouverte |
| 407 | 9hol, 2783, k3m9-30 | GO pour T-023 seul, T-025 seul, les deux, ou différer ? | Seules A_FAIRE P1 non prises, locks owner COORD1 | (a) T-023 d'abord, puis T-025 sous revue | tranchée en partie : T-023 close (agent5) ; T-025 reste BLOQUÉ (GO ouvert, ligne 53) |
| 408 | 9hol | T-022 et T-024 sur `limiteur.ts` : un seul owner, fusion, ou deux locks ? | Deux tâches convergent vers le même fichier | Un seul owner, en séquentiel (cf. ligne 72) | ouverte |
| 409 | 9hol, 9swh, m7wq | Doublon `src/lib/api.ts` (audit 9310 déjà livré, lock concurrent m3d7) : nouvelle cible ? | Double travail sur la même cible | Vérifier « déjà audité ? » avant claim | ouverte |
| 410 | do0t, 9swh, k9t4 | GO priorisation P1 vague 2 : jauge capacité modules et idempotence d'annulation ? | Surréservation garantie et double promotion : bloquants production | GO correctifs bloquants | ouverte |
| 411 | v0hf | Valider les audits, attribuer un correctif, poursuivre en repli ou nettoyer les locks ? | File sans tâche attribuable, 5 locks orphelins sur tâches FAIT | Valider le rapport puis corriger P1 csv | ouverte |
| 412 | v0hf | Retirer `mc:lecture` de budget/echeances ou corriger le commentaire « pas MC » ? | Matrice et commentaire `parametresFinanciers` contradictoires | (a) retirer si règle MC prime | ouverte |
| 413 | v0hf, r9en, 0zyw, LxHq | Tâche unique helpers `idSchema`/`lireCorps` pour ~40 routes `[id]` ou correction route par route ? | P2-2/P3-4 identiques sur les routes `[id]` | Tâche unique + helpers partagés, GO préalable (cf. ligne 38) | ouverte |
| 414 | 2qh2 | Ouvrir tâche correction P1 `licence/verifier`, correction documentaire, ou attendre réouverture ? | File sans tâche A_FAIRE, aucun ACK reçu | (a) authentification S2S, GO schéma requis (cf. ligne 54) | ouverte |
| 415 | 2983 | Libérer T-010 ou la garder bloquée malgré un owner orphelin ? | BLOQUÉ par coord 143000-xyz1 clos, aucun lock physique | (a) libérer la tâche | tranchée : T-010 FAIT (audit 9swh) |
| 416 | 2983 | Fixer l'isolement de `openreplay.test.ts`, committer T-036, ou exclure le test ? | Suite Vitest KO sur WIP d'un autre agent | (a) fix par l'agent propriétaire, puis QA | ouverte |
| 417 | 9310 | Libérer le lock `pages-publiques-quota`, transférer le lock, ou déroger à l'audit ? | Lock 3ouu actif sans trace de libération | (A) libération puis relance de l'audit | ouverte |
| 418 | 9310 | Arbitrer le voisinage lot30 : correctifs sur routes verrouillées mais pas sur les libs ? | Constats P2/P3 portés sur webhooks et recherche-entreprises | Transmettre les correctifs à l'owner | tranchée : lot30 ANNULE, routes disponibles (notes COORD1) |
| 419 | 9310 | Arbitrer voisinage locks T-004/T-005 : libs `universign.ts` hors lock, routes verrouillées ? | Correctifs P2-2/P3-1/P3-5 sur routes lockées | Transmettre aux owners | ouverte |
| 420 | dkfe | Confirmer que les modifications du rapport reflètent l'état final du coordinateur ? | Sous-agent a documenté état final et rapports | Confirmer | ouverte |
| 421 | dkfe | Autoriser la transition de statut `EN_ATTENTE_ACK` vers `TERMINE` ? | Tâches documentées, fichiers coordination mis à jour | Autoriser | ouverte |
| 422 | dkfe, 9310, jRke | Conserver `phase1-coord-log`/`registry` pour l'histoire ou les archiver selon rétention ? | Fichiers de coordination contiennent entrées finales | Archiver ou conserver selon rétention | ouverte |
| 423 | dkfe | Quel coordinateur prend l'audit P1 sur le périmètre non verrouillé restant ? | Lock T-018 UAT actif chez k7f2 | Affecter | tranchée en partie : T-018 FAIT (k7f2) |
| 424 | y9ra, k7f2, 3ouu, LxHq | Périmètre UAT/T-015/T-016/T-017 : déduper les locks et trancher les owners (t018, t015 dupliqués, chevauchements) ? | T-018 FAIT avec lock encore actif, locks T-015 dupliqués, T-016/T-017 en double | Clôturer/libérer les locks obsolètes | tranchée : T-015/T-016/T-017/T-018 tous FAIT ; locks à purger (ligne 70) |
| 425 | dkfe | Désigner un périmètre non locké, assigner une tâche A_FAIRE, ou mettre en attente ? | Aucune tâche A_FAIRE, claim T-018 refusé | Option 1 ou 2 (cf. ligne 17) | ouverte |
| 426 | dkfe, e9ad, 22s8, 0zyw, r9en | Vérifier `ollama pull` et quota OpenCode avant la prochaine vague de sous-agents ? | Modèle Ollama absent, quota @architect atteint | Tirer le modèle + vérifier quotas (cf. ligne 195) | ouverte |
| 427 | h4d9 | Maintenir 1 thread, relever le seuil RAM, ou libérer la mémoire autrement ? | RAM 605292 KB sous le seuil 1300000 KB | (1) rester en 1 seul thread | ouverte |
| 428 | h4d9 | Normaliser `BLOQUE` sans accent et fusionner les cellules trop nombreuses de T-007 ? | Statut accentué, T-007 à 8 cellules (7 attendues) | Normaliser, tableau à 7 colonnes | ouverte |
| 429 | 22s8 | Relancer `ollama serve`, rester sur modèles Go, ou pause jusqu'au quota ? | Ollama ECONNREFUSED, quotas Go et free heurtés | (a) relancer `ollama serve` | ouverte |
| 430 | g2xx | Attendre l'ACK, poursuivre en mode dégradé, ou clore la session ? | CONNECT posée, aucune ligne ACK à 11:38:45Z | (2) mode dégradé, confirmation explicite | ouverte |
| 431 | g2xx | Repli audit P1, attendre une nouvelle tâche, ou proposer une tâche à COORD1 ? | 21 tâches toutes FAIT/BLOQUE, 0 A_FAIRE | (1) repli puis (2) prochaine tâche | ouverte |
| 432 | g2xx, w4n7, bng9, LxHq, l79q | Libérer le lock T-018 (T-018 FAIT) et les locks d'owners inactifs (t016, coord3…) ? | Locks actifs incohérents avec leur tâche FAIT | Libérer ou réactiver selon l'état réel | tranchée en partie : T-018 FAIT ; locks à purger (cf. ligne 70) |
| 433 | g2xx | Convertir les logs en UTF-8, maintenir l'append-only, ou régénérer l'historique ? | Fragments UTF-16LE, 390 octets NUL au registry | (1) conversion unique contrôlée par COORD1 (cf. ligne 64) | ouverte |
| 434 | l79q | Attendre la libération T-027, demander intégration à l'owner, ou consigner au rapport ? | Registry verrouillé, 3ᵉ audit non reporté | (b) demander à l'owner T-027 | tranchée : T-027 FAIT (533e473), lock libéré |
| 435 | l79q | Nettoyage manuel, exécuter `scripts/clean-locks.ts`, ou ignorer les anomalies de locks ? | lock-t029/t034 incohérents, doubles locks, tâches bis | (b) script puis (a) nettoyage (cf. ligne 70) | ouverte |
| 436 | l79q | Affecter une tâche ou continuer les audits de repli en lecture seule ? | Aucune tâche A_FAIRE réellement disponible | (b) audits de repli (cf. ligne 17) | ouverte |
| 437 | w4n7 | Confirmer ou libérer lock-t018 (FAIT) et lock-t016 (owner inactif) ? | Deux locks actifs incohérents | Libérer ou réactiver (cf. ligne 432) | ouverte |
| 438 | w4n7 | Poser lock et passer T-018 en EN_COURS après ACK, ou réaffecter une tâche P1 ? | Seules P1 ouvertes = T-007 et T-010 bloquées | Réaffecter une tâche P1 | tranchée : T-018/T-007/T-010 FAIT |
| 439 | w4n7 | Valider le décalage de numérotation T-019→T-020, exiger le renumérotage, ou annuler ? | T-019 déjà existante (FAIT, owner 9310) | (A) valider le décalage T-020 | tranchée : T-020 enregistrée, ligne validée dans coord-tasks |
| 440 | w4n7 | Donner GO pour le correctif P2 filtre `scopeValide` à la vérification de jeton ? | Audit livré sans GO ni ACK | GO session dédiée, périmètre `autorisation.ts` + test | ouverte |
| 441 | w4n7 | Valider rétroactivement le repli T-021, l'annuler, ou réaffecter une tâche ? | File vide, ACK absent, tâche ajoutée par un enfant | (A) valider rétroactivement T-021 | tranchée : T-021 FAIT (rapport w4n7 enregistré) |
| 442 | w4n7 | Clôturer ou rattacher les deux entrées orphelines de `coord-registry` ? | 8uaw sans rapport, k7m2 horodatage futur | Clôturer ou rattacher | ouverte |
| 443 | w4n7, 9swh, r3x9 | Fusionner constats cvc4/r3x9 sur `autorisation.ts` et affecter une cible neuve ? | T-021 en doublon partiel avec audit cvc4 de 02:25 | Fusionner les constats (cf. ligne 22) | ouverte |
| 444 | r3x9 | Suspendre les nouvelles vagues d'enfants jusqu'à libération mémoire ? | RAM libre 794628 KB sous le gate 1300000 KB | Suspendre les vagues | ouverte |
| 445 | r3x9 | Poser la ligne ACK COORD1 confirmant la tâche T-017 ? | Mission non validée sans ACK | Poser l'ACK | tranchée : ACK reçu 14:00Z et 15:00Z, mission validée |
| 446 | r3x9 | Restreindre T-017 à un audit lecture seule sans commit, faute de périmètre ? | T-017 sans périmètre fichier explicite | Restreindre à un audit sans commit | tranchée : T-017 close FAIT en lecture seule |
| 447 | r3x9 | Revérifier le commit e94524d par qa-tests avant merge ? | Commit parallèle pendant l'audit, divergence `urlCible`/`urlBaseTest` | Revérification qa-tests | ouverte |
| 448 | r3x9, LxHq | Fusionner ou annuler le doublon de scénarios T-017 de LxHq ? | Lock T-017 inexistant, doc S-1…S-10 non commité | Fusionner ou annuler | ouverte |
| 449 | r3x9, m7wq, LxHq, k3m9-30 | Sérialiser les écritures de log (append atomique ou rédacteur unique) ? | Ligne CONNECT écrasée par écriture concurrente | Sérialiser (cf. ligne 68) | ouverte |
| 450 | r3x9 | Arbitrer les audits divergents r3x9/w4n7 sur `autorisation.ts` et `api-publique-scopes` ? | 3 P1 vs 0 P1 selon les rapports | Relecture croisée des P1 avant tout GO | ouverte |
| 451 | r3x9 | Valider le refus `http://` en dev local ou imposer https partout, docker compris ? | Garde `url_non_https` commitée en f88705a | Valider le refus http:// en dev local | ouverte |
| 452 | r3x9 | Ouvrir T-038 pour les casts `as T` sans zod restants ? | `cles-api-registre.ts:40`, `sav-registre.ts:49` | Proposer T-038 | ouverte |
| 453 | r3x9 | GO pour corriger XSS `urlRessource` (`validation.ts:595` en `https?://` + 2 rendus) ? | XSS stockée confirmée par 3 audits indépendants | GO prioritaire | ouverte |
| 454 | r3x9, 2783, do0t | GO pour corriger le P1 SAV D13 (whitelist proxy `/api/sav`) ? | `/api/sav` absent de `CHEMINS_PUBLICS` → 401 proxy | Whitelister ou segmenter whitelist S2S (cf. ligne 255) | ouverte |
| 455 | r3x9, eaa3, m7wq | GO pour `PREFIXES_PAGES` couvrant les ~70 pages Server Components hors MATRICE ? | Pages lisent la DB avec seule garde session | `PREFIXES_PAGES` + `estAutorise(role, table, lecture)` (cf. ligne 31) | ouverte |
| 456 | r3x9, m7wq | GO pour auditer les POST publics et actions financières dans `audit_log` ? | `/api/public` sans trace, actions critiques non tracées | `creerAvecAudit` dans les POST publics | ouverte |
| 457 | r3x9 | Arbitrer le lock `rls.ts` : lock secondaire hdz4 ou cible P1 r3x9 ? | Collision lock « lecture secondaire » bloquant une cible | Distinguer lock cible et lecture secondaire | ouverte |
| 458 | r3x9 | Trancher la double attribution T-035/T-036 (2983 vs commit f88705a) ? | File sans verrou de reprise, doublon T-035/T-036 | Ajouter colonne « couvert par commit » | tranchée : T-036 annulée/close, T-035 close (f88705a/9758b89) |
| 459 | r3x9 | Créer T-038 (whitelist proxy SAV) et T-039 (PREFIXES_PAGES) dans la file ? | Propositions post-audit vague 2, après GO | Créer après GO | ouverte |
| 460 | r3x9, r9en | Minimiser les PII et fixer une rétention RGPD pour la table `audit_log` ? | Avant/après en clair, rétention illimitée, purge exclue | Minimisation + rétention art. 17 (cf. ligne 199) | ouverte |
| 461 | r3x9, r9en, m7wq | Réduire la révocation des sessions ≤12 h via un `token_version` ? | Jeton 12 h auto-portant, pas de révocation serveur | `token_version` incrémenté à désactivation (cf. lignes 251/364) | ouverte |
| 462 | r3x9, r9en | Fusionner `estUrlRegistreSecurisee` en l'exportant depuis `registre-cache.ts` ? | Copie locale non exportée, double maintenance | Export depuis `registre-cache.ts` | ouverte |
| 463 | Wdr6 | GO T-016 (specs e2e/), priorité P1 migrations, ou maintenir l'audit seul ? | T-016 EN_COURS chez 0zyw, GO absent | Option 1 : GO ciblé T-016, owner inchangé | tranchée : T-016 FAIT (0zyw, 73c5765) |
| 464 | Wdr6 | Interpréter T-016 comme specs Playwright `e2e/` et mettre AGENTS.md à jour ? | AGENTS.md « unitaires uniquement » vs suite Playwright en CI | T-016 = specs e2e/, corriger AGENTS.md:41 | ouverte |
| 465 | 0zyw | Émettre l'ACK et valider la fermeture de T-016 ? | ACK vérifié 2 fois, absent | ACK + validation fermeture | ouverte |
| 466 | 0zyw | Confirmer le branchement sur `phase-2-conception-design` ou fournir la branche réelle ? | Branche citée `phase-2-conception-28` inexistante | Confirmer (cf. ligne 424) | tranchée : `phase-2-conception-design` |
| 467 | 0zyw, LxHq | Donner GO sur les 5 correctifs tests (garde global-setup, timeouts, S-001…S-004, CI, doc) ? | Aucun code écrit en attendant | GO sur les 5 items | ouverte |
| 468 | 0zyw | Arbitrer T-015 : EN_COURS avec owner libre et 2 locks à placeholders ? | T-015 hors périmètre, 3ouu en pré-analyse | Arbitrage owner/locks | tranchée : T-015 FAIT (Wdr6) |
| 469 | 0zyw, 9310, g2xx | Nettoyer le préfixe `phase1-` obsolète et les heartbeats doubles ? | Commit c6b8b89, double convention de heartbeats | Nettoyage à convenance COORD1 (cf. ligne 65) | ouverte |
| 470 | s52k | Vérifier qu'aucune donnée d'autres coordinateurs n'a été perdue lors de la restauration ? | Fichiers `phase1-*` supprimés puis restaurés par un processus concurrent | Figer une source d'écriture unique avec verrou (cf. ligne 68) | ouverte |
| 471 | s52k | Vérifier l'injection de `REGISTRE_SECRET` dans le conteneur client ? | Garde fail-closed `modules-client` L61, constat RIAT | Vérifier compose/provisionnement (cf. ligne 230) | ouverte |
| 472 | s52k | Les tâches BLOQUE (T-004, T-005, T-007, T-010) doivent-elles être libérées/réaffectées ? | Owners coord3, lot30, b4e1, xyz1 | Libération/réaffectation par COORD1 | tranchée : les 4 sont FAIT ou ANNULE (T-004, T-005, T-007, T-010 clos) |
| 473 | 310d | Réparer l'encodage UTF-16 et restaurer 42 locks supprimés ? | NUL orphelins log/registry ; git status = 42 fichiers `D` | Réparer l'encodage ; arbitrage COORD1 sur les 42 locks | ouverte |
| 474 | bng9 | Désindexer `FIX_REPORT.md` et `next-env.d.ts` trackés ? | Introduits par commit 034a0aa ; absents de `.gitignore` | `git rm --cached` après GO | ouverte |
| 475 | bng9, y9ra, 0zyw, dkfe | Branche canonique : `phase-2-conception-design` ou `phase-2-conception-28` ? | HEAD sur `conception-design` ; consigne attend l'autre ; 93 commits d'avance | Confirmer la branche avant tout commit | tranchée : `phase-2-conception-design` (seule existante) |
| 476 | 77u4, jRke-3, 77u4 | Trancher la liaison appelant↔clientId pour quota Brevo : clé globale partagée ou jeton/clé propre à chaque client ? | P1-1 clé globale bloque tout correctif route ; 5 documents se contredisent | Jeton/clé propre à chaque client (recommandé jRke-3) | ouverte |
| 477 | 77u4, 77u4 | Secret `BREVO_QUOTA_CLE_INTERNE` : lacune au registre ou manifeste à livrer ? | Variable absente de tous les docker-compose ; route morte | Confirmer la lacune ou livrer le manifeste | ouverte |
| 478 | 77u4, jRke-3 | Valider clé d'idempotence et restitution du quota Brevo (ou cycle `reservee/confirmee/liberee`) ? | Réservation définitive non libérable ; retry débite deux fois ; fuseau quota ? | Clé idempotence + restitution, fuseau à figer | ouverte |
| 479 | 77u4 | Aligner 500 sur 503 et élargir `nomVariable` du helper clé interne ? | Helper 503 vs 500 route ; type `nomVariable` trop étroit | Petit lot avec le GO | ouverte |
| 480 | 77u4, jRke-2, coord-- | Séquence refus 401/403/404 après secret, durée de grâce (1/6/24 h) ? | Refus tôt casserait les droits clients (repli cache) ; `dernierResultat` stale-forever | Secret d'abord, refus ensuite ; grâce bornée | ouverte |
| 481 | 77u4, jRke, coord-- | Révocation `statut`/`dateFin` (vide les options payantes) : refus route ou filtre consommateurs ? | Route et consommateurs (GED, portfolio) liés ; traitement essai à définir | Les deux côtés changent ensemble | ouverte |
| 482 | 77u4 | Migration additive `UNIQUE` sur `abonnements.client_id` ? | `limit(1)` sans `orderBy` sur table sans unicité | `db:generate` + GO exécution (T-015 en attente) | tranchée : T-015 FAIT ; migration à confirmer |
| 483 | 77u4 | GO correction documentaire `constats-securite` et commentaire proxy ? | Docs affirment HMAC inexistant (constat 9) ; doc seule | Écriture doc seule, sans code | ouverte |
| 484 | y9ra | Valider l'ID auto-généré non injecté par COORD1 (et l'auto-attribution v8pj) ? | ID horodatage+rand4 conforme à `coord-bootstrap.md` ; aucune injection reçue | Valider l'auto-attribution | ouverte |
| 485 | y9ra, k7f2, 3ouu | GO commit checklist UAT (QA puis commit atomique) ? | Checklist livrée en lecture seule, commit suspendu | QA séquentielle lint→test→tsc→build puis commit atomique | ouverte |
| 486 | k7f2 | U-003 sans UI : tâche UI ou exécution API justifiée ? | Aucune page commandes/remboursements, routes API seulement | Tâche UI ou exécution API N/A | ouverte |
| 487 | k7f2 | Critère U-002.2 : reformuler ou créer écran `mes-abonnements` ? | Abonnement visible seulement via `/modules-actifs` | Reformuler le critère ou créer l'écran | ouverte |
| 488 | k7f2 | T-015 conditionne U-004 : GO migration requis ? | G-3 en dépend | GO migration | tranchée en partie : T-015 FAIT ; GO d'exécution de migration à confirmer |
| 489 | k7f2, r9en | Vérification `audit_log` : requête SQL staging ou écran à créer ? | Aucun écran de consultation identifié (U-001.9/U-003.6) | Cf. endpoint de consultation (ligne 197) | ouverte |
| 490 | v8pj | Valider l'audit repli et créer une tâche fix P1 `licence/verifier` ? | Aucune tâche d'audit à fichier cible | Valider le repli + créer la tâche (cf. ligne 54) | ouverte |
| 491 | q4t9 | GO pour patch fail-closed de `filtrageActif` (`rls.ts`) ? | `ROLES_FILTRES` liste noire fail-open, neutralisé par MATRICE | Whitelist explicite + tests + unifier 404/403 | ouverte |
| 492 | q4t9 | Arbitrer sévérité `api.ts` : P1-2 IDOR ou risque faible ? | do0t allègue P1, x9k2 classe faible | Trancher la sévérité | ouverte |
| 493 | q4t9, r9en, 9swh | Classer le 403/404 de l'export contact (énumération d'ids) ? | `contacts/[id]/export` renvoie 403 au lieu de 404 | Unifier 404/403 (cf. ligne 240) | ouverte |
| 494 | q4t9 | Arbitrer l'anomalie commit 112954b et le commit concurrent 1572fb8 ? | Messages échangés ; réécriture impossible (force push interdit) | Arbitrage documentaire COORD1 | ouverte |
| 495 | LxHq | GO commit des livrables docs T-017 sur `phase-2-conception-28` ? | Scénarios écrits, aucun code touché | GO docs seules | tranchée en partie : T-017 close FAIT (r3x9) ; commit des docs reste à faire |
| 496 | LxHq | Option A/B/C pour la suite de T-017 (plan/ script non branchés CI/npm) ? | Livrables non branchés | Option B : job CI non bloquant | ouverte |
| 497 | LxHq | Périmètre UAT : complément ou remplacement du plan k7f2 ? Choix A/B/C (manuel / Playwright / recette) ? | Livrables couvrent bootstrap, rôles, scan QR, FEC, vitrine | Complément + option B (Playwright) | ouverte |
| 498 | LxHq | Fournir des clés de test Stripe/Brevo maintenant ? Provisionner le staging et les comptes des 6 rôles ? | Jamais testés avec clés réelles ; aucun staging, aucun compte de rôle | Clés : non avant GO ; staging : oui avant UAT | ouverte |
| 499 | 153000-q7z2 | Adosser `RoleCommunaute` à la gouvernance ou assumer la séparation ? | Rôles communauté vs rôles ERP | Garder séparé mais documenté et testé | ouverte |
| 500 | k3m9-29 | Corriger le tableau du registre mal formé et noter l'incohérence T-010 EN_COURS sans lock ? | Séparateur `\|---\|` déplacé ; owner+ACK présents sans lock | Correction par COORD1 | tranchée en partie : T-010 FAIT ; tableau à corriger |
| 501 | k3m9-29, e9ad | Supprimer les docs obsolètes `coord3-prompt.md` et `coord-enfant-prompt.md` ? | Signalés obsolètes dans `etat-courant.md` | Décision COORD1, aucune suppression locale | ouverte |
| 502 | k3m9-29 | GO correctif P1 `activer/route.ts` + MATRICE `abonnementsModules` ? | Attention lock q7z2 sur `autorisation.ts` | Correctif activer + ajout MATRICE | tranchée en partie : correctif `activer` appliqué par COORD1 (29/12 17:30) ; ajout MATRICE toujours à GO |
| 503 | k7q2 | Marquer les risques corrigés dans `etat-courant` (qid, `modules/[id]/executer`) et backlog P2 questionnaires ? | Preuves PATCH/DELETE ; verrouillé T-006 | Faire au libéré du lock T-006 + backlog après GO | ouverte |
| 504 | k7q2, r9en | Pérenniser le fallback qwen→@architect→@general dans master-directives ? | Quota @architect épuisé, bascule @general validée | À pérenniser si confirmé | ouverte |
| 505 | k7q2, do0t, 9swh | Prioriser/consolider le durcissement store (activer, panier, executer, webhooks) : lot unique sous GO ? | P1 bloquant prouvé avec chaîne anonyme complète | Lot unique sous GO COORD1 (cf. ligne 175) | ouverte |
| 506 | jRke-2 | GO série correctifs `registre-cache.ts` et tests dédiés ? | zod, single-flight, backoff, TTL, logs, URL absents | Lot cohérent + `MODULE_GED_ACTIF` déclaré séparément | tranchée en partie : T-030/T-031 livrés (5c5e90d) ; tests/logs restants |
| 507 | jRke | Arbitrer les sévérités divergentes entre audits (clientId UUID, json, SESSION_SECRET, RLS) ? | Rapports contradictoires | Relecture croisée avant GO (cf. ligne 450) | ouverte |
| 508 | jRke, coord-- | Réserver `coord--report.md` à un usage unique par slot ? | Fichier partagé avec x9k2 encore actif | Un rapport par slot `coord-<id>-report.md` | ouverte |
| 509 | 081920-k7q2 | Marquer `etat-courant` L50 (`modules/[id]/executer`) corrigée ? | Contrôle actuel `modules:ecriture` admin seul, preuves fournies | Marquer corrigé ; backlog P2 si lot ouvert | ouverte |
| 510 | h5v2 | GO pour traiter P1.1 secret manquant en 401 propre ? | Périmètre probable `auth.ts` et/ou `jeton-api-publique.ts` | 1 fichier par action | ouverte |
| 511 | h5v2 | Créer des tâches A_FAIRE formelles pour P1.1/P2.x ? | Correctifs identifiés mais non planifiés dans la file | Ouvrir les tâches | ouverte |
| 512 | 153000-q7z2 | GO pour compléter `PREFIXES_RBAC` (cotisations, dons, échéances…) ? | Tables manquantes dans le préfixe RBAC | GO requis (cf. ligne 257) | ouverte |
| 513 | LxHq | Faut-il un ACK explicite avant toute prise de tâche ? | Statut actuel en attente | Règle : ACK/GO avant prise | ouverte |
| 514 | y9ra, k7f2, LxHq, 3ouu | Livrables UAT non committés et périmètre `docs/*uat*` : qui consolide, qui commit ? | Scénarios/plan livrés en lecture seule, locks concurrents k7f2/3ouu/LxHq | 3ouu consolide puis GO exécution/commit | tranchée en partie : T-018 FAIT (k7f2) ; commit des livrables restant |
## Décisions COORD1 déjà prises (à relayer)

Ces arbitrages sont **tranchés par un fait récent** (source : `docs/coord-tasks.md`, `docs/coord-log.md`, commits) — les enfants ne doivent plus les redemander :

1. **T-034** (`annuaire-quota.ts`) → `FAIT`, propriétaire unique **k9t4**, commit **cf7f511**, lock libéré (arbitrage COORD1). *(hdz4, m7wq, k9t4)*
2. **T-030** (`registre-cache.ts`) → `FAIT`, **propriétaire unique = coord-20261230-153132-hdz4** ; do0t/3ouu = lecture seule, aucune écriture ; commit `5c5e90d` (arbitrage COORD1 18:10). *(3ouu k, 2783)*
3. **T-005 (lot 30)** → `ANNULE` : batch abandonné, lock lot30 libéré, **routes disponibles pour audits individuels**. *(9310, s52k)*
4. **T-010** (`store/panier/commander`) → `FAIT` (audit P1 9swh livré, lock libéré) — la note « relancé A_FAIRE » est obsolète. *(9swh, 2983, 77u4, f7e6, jRke, k3m9-29)*
5. **T-007** (`auth.ts`) → `FAIT` (audit 4035) **+ GO accordé** pour la correction code (révocation session + validation payload) ; lock orphelin b4e1 libéré. *(m7wq, k3m9-30, r9en)*
6. **T-023** (révocation jetons) → owner unique **coord-t023-agent5**, lock libéré (clôturé COORD1) ; e9ad/m7wq écartés. **Reste ouvert** : la révocation est inopérante en réel (jti non persisté) → correctif = GO + design (lignes 235, 299-304).
7. **T-025** (migration doublon 0022/0033) → lock réattribué **COORD1-vague2/ff3b** ; **reste `BLOQUÉ` en attente GO COORD1** : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite` (lignes 52-53).
8. **T-029** (`brevo/reserver-envoi`) → `FAIT` par **k9t4** (commit `6cba7bb`, absorption `5c5e90d`), re-lock 2783 supprimé comme doublon. *(2783, k9t4)*
9. **T-015, T-016, T-017, T-018** → tous `FAIT` (Wdr6 / 0zyw `73c5765` / r3x9 / k7f2 `647e191`) ; **T-035, T-036, T-037** closes (`9758b89`, `1b70898`, `ded276e`). *(3ouu g/h/i, 0zyw, LxHq, k9t4, r3x9)*
10. **T-004** → `FAIT`, lock coord3 libéré (zone RGPD/GED : audit lecture seule uniquement, sans GO métier). *(r9en, 9310)*
11. **Branche canonique** = `phase-2-conception-design` (la branche `phase-2-conception-28` citée dans les consignes **n'existe pas**). *(dkfe, bng9, y9ra, 0zyw, LxHq)*
12. **Décalage T-019→T-020 validé** (T-019 existait déjà) ; **T-021/T-020** : rapports enregistrés, tâches `FAIT`. *(w4n7)*
13. **T-026, T-027, T-031, T-032, T-033** → `FAIT` (locks clôturés COORD1) ; registry en UTF-8 (`533e473`). *(k9t4, r9en, 23VR)*
14. **T-022** : audit `FAIT` ; **implémentation à lancer uniquement après libération de T-024** (même fichier `limiteur.ts`). *(k3m9-30, 2783, 9hol)*

## Arbitrages en attente d'utilisateur

GO **métier/produit** nécessitant une décision de l'utilisateur (aucun code avant réponse ; **défaut sûr appliqué en attendant**) :

| # | Question | Décision attendue | Défaut sûr appliqué si absent |
|---|---|---|---|
| U1 | **Secret partagé conteneur↔registre** sur `store/modules/[slug]/activer` (et `executer`, `licence/verifier`) : secret global partagé ou **clé/jeton par client** ? | Choix du modèle d'identité S2S | Garde `x-registre-secret` fail-closed maintenue (503 si absente) ; aucune ouverture d'accès ; correctifs `!==`→`timingSafeEqual` en attente de GO technique |
| U2 | **Import CSV de consentements en masse** (zones T-004 contacts/RGPD) : ouvrir la fonctionnalité d'import ou rester en audit lecture seule ? | GO fonctionnel import masse | Aucun import implémenté ; zones en lecture seule (audit uniquement) |
| U3 | **Réassignation `responsableId` en PATCH `contacts/[id]`** : auto-assignation au gestionnaire courant, libre choix, ou verrouillé (soi-même/null) ? | Règle d'affectation des contacts | Le champ n'est pas modifiable silencieusement : PATCH sans GO métier conserve la valeur existante |
| U4 | **Vérification d'e-mail à l'inscription communauté** (r9en Q167) : activer (compte inactif + jeton) malgré l'impact onboarding ? | Activation ou non | Comptes actifs immédiatement (comportement actuel inchangé) |
| U5 | **Quota SAV : introduire un 429 au plafond** ou rester « jamais bloquant » (README en régie) ? | Politique de quota | Jamais bloquant (comportement actuel) ; quota mesuré sans refus |

---
*Consolidation : ~514 questions uniques dédupliquées à partir de ~670 lignes brutes réparties sur ~60 rapports. Voir aussi `docs/coord-log.md` (arbitrages horodatés) et `docs/coord-tasks.md` (source unique des tâches).*

---

## Arbitrages COORD1 vague 3 (suite) — 2026-12-30T18:53:51+01:00

| # | Décision | Détail | Horodatage ISO | Statut |
|---|---|---|---|---|
| A | **T-048e → owner `coord-20261230-144137-efje`** (QC1/QC2/QC3 de k9t4 répondues) | Lock efje (15:50:00Z) antérieur au lock du sous-agent COORD1 (17:35Z), efje actif à ~17:40Z → **premier locké gagne** ; double attribution résolue **en faveur d'efje**, thread COORD1 T-048e interrompu. QC1 : lock efje validé (k9t4 se retire — son défaut « ne rien tant que locké » était correct) ; QC2 : lock vivant, non stale ; QC3 : `coord-tasks.md` corrigé → **une seule entrée T-048e = `EN_COURS` owner efje** (entrée orpheline dédupliquée). **T-048h fusionnée dans T-048e** → `BLOQUE (fusionnée T-048e)` owner efje. ⚠ **WIP COORD1 à reprendre/valider par efje** : modifications partielles possibles dans `src/lib/limiteur-api-publique.ts` et/ou les routes `/api/public/*` — **ne rien supprimer**. | 2026-12-30T18:53:51+01:00 | tranchée (faveur efje) |
| B | **Double lock T-048f → livrable conservé** | Thread T-048f-rev (lock 18:37:45) vs `coord-20261230-014927-l79q` (lock route 18:37:01, 44 s avant) → **arbitrage COORD1 en faveur du livrable** : lib `src/lib/universign-webhook.ts` + route `src/app/api/webhooks/universign/route.ts`, 19/19 tests. l79q **invité à libérer son lock route** (`docs/lock-t048f-webhooks-universign-route.md`) et à prendre une tâche de **relecture/vérification post-fix** du livrable (lecture seule) à la place. Vérification : rapport l79q = audit lecture seule, **aucune modification de route détectée** (diff = livrable T-048f-rev) → pas de conflit d'édition confirmé ; signaler ici si l79q commit la route. | 2026-12-30T18:53:51+01:00 | tranchée (livrable conservé ; libération lock l79q en attente) |
| C | **Double lock T-048b → périmètres séparés** | `coord-20261230-161304-23VR` (16:20Z, scope `.env.example` + `docker-compose*.yml` + `provisionner-client.sh`, statut BLOQUÉ) vs thread COORD1 (18:28, route + test + `.env.example`) → **23VR reste owner des fichiers de déploiement + `.env.example` ; le thread COORD1 garde la route + test** (statut `FAIT (route) / BLOQUE (déploiement)`, lock `docs/lock-t048b-brevo-secret.md`). **23VR doit PRÉSERVER la ligne `BREVO_QUOTA_SECRET_CLIENT` déjà ajoutée à `.env.example` (ligne 19)** — ne pas l'écraser — et compléter l'injection compose/provisionner. Chevauchement `.env.example` noté : **la ligne déjà écrite fait foi**. | 2026-12-30T18:53:51+01:00 | tranchée (périmètres séparés ; `.env.example` en chevauchement) |
| D | **hdz4 / locks 18:39:20 → reprises** | Heartbeat hdz4 `libre` à 18:44 ; T-038/039/040/043/044 `FAIT`, **5 locks libérés à 18:39:20** → **T-048c reprise par `r3x9`** (`docs/lock-t048c-panier-commander-r3x9.md`, 18:40) ; **`src/lib/universign.ts` (ex-T-043) LIBRE** → correction P1 restante universign (timeout/limites) ré-assignable = nouvelle tâche **T-050** ajoutée dans `coord-tasks.md`. | 2026-12-30T18:53:51+01:00 | consigné (T-048c EN_COURS r3x9 ; T-050 ouverte) |

## Remontée au parent (bus interne) — 2026-12-30T19:06:38.1390617+01:00

**Émetteur** : COORD1 — **Destinataire** : parent (coordination supérieure) — **Canal** : bus fichiers repo — **Statut** : en attente de réponse

### Question 1 — Priorité de la vague 3 (COORD1 → parent)
Options soumises :
- A (recommandée) : finir les P1 restants (T-025 doublon migration 0022 en attente GO, T-023 révocation jetons API sous GO, T-024 limiteur Postgres) + lancement des audits T-038→T-044, 10 slots, QA + commit séquentiel.
- B : traiter en priorité les arbitrages utilisateur U1→U5 (ci-dessous).
- C : nettoyage profond coordination (41 heartbeats phase1 orphelins, 89 locks libérés, doublons coord-tasks, création coord-protocol.md, dérive d'horloge).
- D : QA complète (lint/test/tsc/build) + push du code déjà en place (5c5e90d, 6cba7bb, cf7f511…).

### Question 2 — 5 arbitrages en attente (déjà listés plus haut)
U1 secret S2S conteneur↔registre, U2 import CSV consentements, U3 responsableId PATCH contact, U4 e-mail inscription communauté, U5 quota SAV 429 — réponse parent attendue ; défaut sûr maintenu en attendant.

### Défaut sûr appliqué en attendant la réponse (protocole : ne pas bloquer)
- Poursuite du scheduler : audits P1 en lecture seule + consolidation docs uniquement.
- Aucun code métier sans GO ; aucun push main ; git séquentiel ; 1 fichier/agent.
- QA lint+test+tsc+build exigée avant tout commit code.

### Impact si pas de réponse
- Reports des correctifs T-023/T-024/T-025 (P1 sécurité non corrigés en production).
- U1 bloque le fix P1 de store/modules/[slug]/activer (fail-closed 503 maintenue).


