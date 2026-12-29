# Rapport Coordinateur Enfant — coord-20261229-233800-h5v2

- ID: coord-20261229-233800-h5v2
- Heure: 2026-12-29 23:38:30
- Statut: actif
- Mission: audit P1 lecture seule autorisation.ts (fallback, aucune tâche A_FAIRE)
- Interdictions confirmées: pas de question utilisateur ; aucun canal utilisateur ; pas d'utilisation de l'outil `question` ; interlocuteur unique COORD1 ; jamais `main` ; jamais force push ; pas de code métier sans GO COORD1 ; QA avant commit code.

## ACK bootstrap
- Heartbeat créé: `docs/heartbeat-coord-20261229-233800-h5v2.md`
- Registry mis à jour: `docs/coord-registry.md`
- Rapport créé: `docs/coord-coord-20261229-233800-h5v2-report.md`
- Log CONNECT ajouté: `docs/coord-log.md` (2026-12-29 23:38:40)
- ACK COORD1: absent au moment du bootstrap et au check log (CONNECT ajouté; ACK COORD1=absent). Pas de blocage, poursuite tâche sûre.

## Contexte / contrôle mémoire
- `FreePhysicalMemory=2275824` KB (~2.22 Go) => mode SÉQUENTIEL (pas de nouveau thread parallèle).
- Commande de contrôle: `wmic OS get FreePhysicalMemory /Value`

## Tâches
- Lecture `docs/coord-tasks.md`: aucune tâche `A_FAIRE` non verrouillée.
- T-004 BLOQUÉ (coord3, zone RGPD/GED) ; T-005 BLOQUÉ (lot30, webhooks/prospection/support/vitrine) ; T-007/T-010 EN_COURS.
- Action appliquée (fallback bootstrap): audit P1 lecture seule sur périmètre non locké, hors zones interdites (contacts, documents, prospection, support, webhooks, vitrine).

## Audit P1 (lecture seule) — `src/lib/autorisation.ts`
Périmètre: fichier unique `src/lib/autorisation.ts` (329 lignes). Aucune modification. Preuves par lecture de `autorisation.ts`, `auth.ts`, `jeton-api-publique.ts`, `api-publique-scopes.ts`, `rbac-middleware.ts`, `api.ts` et échantillon routes `src/app/api/**/route.ts`.

### Synthèse
- Cœur deny-by-default confirmé. Aucun bypass direct dans le fichier.
- Risques principaux: secrets manquants -> 500 au lieu de 401, typage faible (clés table `string`, cast `as Role`), couverture MATRICE incomplète sur certaines tables.

### Constats (preuves)
- **C1 (OK, P3 info)** Deny-by-default effectif: `estAutorise` (l.255-257) retourne `MATRICE[table]?.[role]?.includes(droit) ?? false`; `verifierDroit` (l.264-280) => 401 si session absente/invalide (l.271-273), 403 si droit refusé (l.275-277), `null` si autorisé.
- **C2 (OK)** Cohérence 6 rôles (`administrateur, gestionnaire, mc, artiste, pilotage, editeur`, l.5-6) alignée avec `rbac-middleware.ts`. `artiste` sans lecture table-wide (écriture limitée `erreursApplication`/`demandesAmelioration` l.158,223). `pilotage` lecture seule. `editeur` limité erreurs/demandes.
- **C3 (OK)** Tables sensibles protégées: `clesApi` admin seul (l.187-189), `webhooksAbonnements` admin seul (l.192-194), `utilisateurs` admin seul (l.119-121), `paiements`/`mouvements` admin+gestionnaire écriture, pilotage lecture (l.54-63). Export FEC s'appuie sur `mouvements:lecture`.
- **C4 (P2)** Tables absentes de MATRICE: `abonnements` (registre), `devises`, `tauxChange`, `traductionsInterface`, `abonnementsPush`, `chatterMessages`, `chatterPiecesJointes`, `pagesPubliquesTraductions`, `vitrineInformationsTraductions`, tables de jointure (`diffusion`, `evenementsArtistes`, `questionsQuestionnaire`, `reponsesQuestionnaire`, `reponsesValeurs`). Impact sécurité faible (deny-by-default si appelé), mais risque de régression/403 silencieux ou oubli de contrôle.
- **C5.1 (P2)** Cast rôle non gardé: `session.role as Role` (l.275). `verifierJetonSession` ne valide pas le rôle contre les 6 rôles; rôle inconnu => 403 (pas de bypass direct) mais fragilité masquée.
- **C5.2 (P2)** Clés table non typées (`Record<string,...>` l.12): faute de frappe => 403 silencieux/régression fonctionnelle.
- **C5.3 (P3)** Redondance `rbac-middleware.ts` (PREFIXES_RBAC) pouvant diverger des appels réels.
- **C5.4 (P3)** Incohérence format erreur API publique (`{error}`) vs API v1 (`problem+json`).
- **C6.1 (P1)** **Secret manquant => 500 possible**: `obtenirSession()` appelle `verifierJetonSession` -> `secret()` (`auth.ts` l.5-11) qui lève si `SESSION_SECRET` absent; idem `obtenirJetonApiPublique()` -> `clePublique()` (`jeton-api-publique.ts` l.34-40) si `API_PUBLIQUE_CLE_PUBLIQUE` absent. Sur conteneur mal configuré, requête peut planter en 500 au lieu de 401/403 propre (lacune connue AGENTS.md/docker-compose).
- **C7 (info)** Couverture tables citées: `clesApi` OK, `paiements` OK, `mouvements` OK, `webhooksAbonnements` OK, `utilisateurs` OK, `documents` OK, `abonnements` ABSENT.

### Recommandations
- **P1.1** Faire dégrader proprement en 401 quand `SESSION_SECRET` / `API_PUBLIQUE_CLE_PUBLIQUE` manquent (attraper erreur dans `obtenirSession`/`obtenirJetonApiPublique` ou dépendances) au lieu de 500.
- **P2.1** Garde de type rôle (`estRole`) avant usage; rôle inconnu => 403 explicite.
- **P2.2** Compléter MATRICE pour tables manquantes après audit des routes.
- **P2.3** Typer les clés MATRICE par union des tables connues.
- **P2.4** Harmoniser format erreurs API publique/v1.
- **P3.1** Journaliser refus 403.
- **P3.2/P3.3** Maintenir doc matrice artiste et synchro PREFIXES_RBAC.

## Faits / preuves
- Aucune modification code métier.
- Éditions limitées aux fichiers coordination: heartbeat, registry, rapport, log.
- Audit réalisé par `@architect` (lecture seule) après échec retour outil du local (`@devops-sec`).

## Risques
- ACK COORD1 absent: continuer tâche sûre uniquement.
- C6.1 (P1) identifié mais aucun correctif appliqué (pas de GO code).
- Fichiers coordination partagés: risque conflit d'édition.

## Prochaine action sûre
1. Mettre à jour heartbeat (dernier update) et registre (dernière vue).
2. Vérifier branche courante = `phase-2-conception-design` (pas de commit sur main).
3. Si commit demandé pour artefacts coordination: exécuter QA `lint→test→tsc→build` puis commit atomique docs uniquement; sinon laisser état propre sans commit bruit.
4. Attendre instruction COORD1 pour éventuel GO correctif P1.1.

## Questions pour COORD1
- GO requis pour traiter P1.1 (gestion secret manquant => 401 propre) ? Périmètre probable: `src/lib/auth.ts` et/ou `src/lib/jeton-api-publique.ts` (1 fichier par commit).
- Faut-il créer une tâche `A_FAIRE` formelle pour P1.1/P2.x dans `docs/coord-tasks.md` ?