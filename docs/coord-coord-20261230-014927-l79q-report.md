# Rapport coord-20261230-014927-l79q

- ID : coord-20261230-014927-l79q
- ISO création : 2026-12-30T01:56:18Z
- Statut : actif — en attente ACK COORD1
- Mission : Enregistrement + audit P1 lecture seule (file à 0 tâche A_FAIRE)
- Lock : –
- Gate RAM : 7546012 KB → palier 15 slots
- Prochaine action : attendre ACK COORD1, audit périmètre non locké

## Enregistrement (étapes 1-5 bootstrap)

1. Heartbeat créé : `docs/phase1-heartbeat-coord-20261230-014927-l79q.md` (statut actif, lock –, gate RAM 7546012 KB → palier 15 slots).
2. Ligne `CONNECT` ajoutée en fin de `docs/phase1-coord-log.md` (séparateur `|`, statut `EN_ATTENTE_ACK`).
3. Entrée ajoutée au tableau de `docs/phase1-coord-registry.md` (7 colonnes : ID, horodatage, statut, mission, rapport, lock, dernier update).
4. Rapport ouvert : `docs/coord-coord-20261230-014927-l79q-report.md` (le présent fichier).
5. Relecture des 4 fichiers après écriture : aucun contenu existant écrasé, écritures en ajout seul (append), encodage UTF-8 préservé.

## Faits et preuves — Audit P1 lecture seule (périmètre sûr, file = 0 tâche A_FAIRE)
Périmètre : src/app/api/cotisations/route.ts (création/liste). Lecture seule, aucun code modifié, aucun lock posé.
Récap : 3 P1 / 1 P2 / 3 P3 (total 7).

P1-1 — Concurrence / absence d'idempotence sur la création (P1). src/app/api/cotisations/route.ts:25-31 (POST) + src/db/schema-metier.ts:337-346 (table cotisations). Preuve : `creerAvecAudit(request, cotisations, "cotisations", { adherentId, annee, ... })` insère sans vérification préalable d'existence d'une cotisation pour le même (adherentId, annee). Aucune contrainte unique au niveau DB (migration 0000_neat_darkstar.sql:124-131 sans clause unique ; aucune migration ultérieure n'en ajoute). Impact : un double clic / requête répétée crée deux cotisations pour un même adhérent/année → double comptabilisation financière, rapprochement bancaire ambigu, statistiques membres faussées. Reco : ajouter une contrainte d'unicité DB sur (adherent_id, annee) (migration additive) + gérer le conflit d'unicité dans la route (409) ou vérifier l'existence avant insertion dans la transaction.

P1-2 — Contrainte d'unicité absente au niveau DB (P1). src/db/schema-metier.ts:337-346 (définition cotisations) et drizzle/0000_neat_darkstar.sql:124-131. Preuve : la table ne déclare pas unique().on(table.adherentId, table.annee) (contrairement à diffusion ligne 191 ou pagesPubliquesTraductions ligne 498). Le schéma Drizzle cotisations n'a pas de second argument de contraintes. Impact : aucune protection contre les doublons même en cas de race condition ; l'intégrité repose uniquement sur l'application. Reco : ajouter dans schema-metier.ts `(table) => [unique().on(table.adherentId, table.annee)]` et générer une migration additive.

P1-3 — request.json() non gardé → 500 sur corps invalide/absent (P1). src/app/api/cotisations/route.ts:20. Preuve : `const validation = validerCorps(cotisationSchema, await request.json());` — si le corps est vide ou JSON mal formé, request.json() lève et la route renvoie 500 au lieu de 400 { error }. Impact : fuite d'info (stack trace possible), contrat d'erreur violé, mauvaise UX client. Reco : envelopper dans try/catch et renvoyer { error: "Corps de requête invalide" } en 400, comme pattern attendu par le projet.

P2-1 — FK violée (adherentId inexistant) → 500 non géré (P2). src/app/api/cotisations/route.ts:25-31. Preuve : creerAvecAudit insère directement ; si adherentId référence un adhérent supprimé/absent, la contrainte FK cotisations_adherent_id_adherents_id_fk (migration 0000) lève une erreur non catchée → 500. Impact : erreur serveur brute plutôt qu'un 400 clair. Reco : valider l'existence de l'adhérent (ou catcher la violation FK et renvoyer 400).

P3-1 — GET sans pagination ni filtre (P3). src/app/api/cotisations/route.ts (GET). Preuve : `db.select().from(cotisations)` sans pagination ni filtre ; avec beaucoup de cotisations, payload volumineux. Non bloquant.

P3-2 — Aucune route /api/moi/cotisations pour accès scopé artiste (P3). Cohérent avec la matrice (cotisations non accessible à artiste), mais à confirmer côté UI que les artistes ne sont pas censés voir leurs cotisations.

P3-3 — Aucun test unitaire dédié à la route cotisations (P3). Aucun fichier cotisations*.test.ts.

Points conformes : RBAC verifierDroit présent aux lignes 9 et 17 ; matrice cotisations définie (admin/gestionnaire écrire, pilotage lecture) — deny-by-default respecté. Pas de vérification de rôle ad hoc. Validation zod cotisationSchema (validation.ts:187-192) valide adherentId (uuid), annee (int 2000-2100), montant (nonnegative), datePaiement (date AAAA-MM-JJ nullable optional). Contrat d'erreur { error: validation.erreur } status 400 sur échec validation. Suppression déléguée à supprimerParId dans [id]/route.ts:58 → 204/404/409 FK. La FK releves_bancaires_lignes.cotisation_id (migration 0025) déclenchera bien 409 si lignes rattachées.

Points non vérifiables en lecture seule : comportement réel de estViolationContrainteFk / erreurs-postgres.ts (non lu dans ce périmètre) pour confirmer la détection de la violation d'unicité si ajoutée ; existence d'un index partiel ou d'une contrainte non déclarée dans le schéma Drizzle mais présente en base (pas de connexion DB pour inspecter) ; tests d'intégration HTTP réels (le projet n'en a pas, cf. AGENTS.md : unitaires uniquement, environnement node sans Postgres) ; présence éventuelle d'un garde request.json() dans un middleware global (non trouvé dans le périmètre audité).

## Questions pour COORD1
Q1 — ACK COORD1 absent. Contexte : CONNECT 2026-12-30T01:56:18Z, relecture phase1-coord-log.md (îlots UTF-16) et coord-log.md : aucun ACK à quiconque. Options : (a) émettre ACK, (b) affecter une tâche, (c) laisser audit lecture seule. Reco : (a) puis (b). Impact : mission non validée, audits sûrs seulement.
Q2 — File 0 tâche A_FAIRE (T-004 lock coord3, T-005 lock lot30 stale, T-007/T-010 bloquées). Options : (a) débloquer T-007/T-010, (b) nouvelles tâches, (c) repli audit lecture seule. Reco : (c) puis (a). Impact : pas de prod sans GO.
Q3 — Fichier parasite src/app/api/questionnaires/[id]/questions/[qid]/route.ts.patch (bruit, ne pas committer). Options : (a) suppression par un dédié, (b) ignorer, (c) gitignore. Reco : (a). Impact : risque commit bruit.
