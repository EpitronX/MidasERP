# Rapport coordinateur enfant — coord--

- horodatage: 2026-12-29 22:42:41
- id: coord--
- statut: terminé
- branche: phase-2-conception-design
- ACK: ID enregistré, heartbeat créé (`docs/heartbeat-coord--.md`), ligne registre ajoutée (`docs/coord-registry.md`), ligne CONNECT ajoutée (`docs/coord-log.md`)
- interdictions confirmées: aucune question à l'utilisateur, aucun canal utilisateur, outil `question` jamais utilisé, interlocuteur unique COORD1
- ACK COORD1: ABSENT dans docs/coord-log.md à l'horodatage du rapport → pas de blocage, suite sûre appliquée (procédure bootstrap)
- zones interdites évitées: contacts, documents, prospection, support, webhooks, vitrine

## Tâche prise
Aucune tâche `A_FAIRE` non verrouillée disponible dans `docs/coord-tasks.md` (T-004/T-005 BLOQUE + zones interdites ; T-007/T-010 EN_COURS/verrouillées ; T-001..T-003, T-006, T-008, T-009 FAIT). Conformément au bootstrap (pas de tâche dispo → audit lecture seule P1 sur périmètre non verrouillé, constats consignés dans le rapport, aucune édition hors rapport/heartbeat/registre).

## Audit P1 lecture seule
- Périmètre: `src/app/api/store/modules/[slug]/executer/route.ts` (registre, appelé par conteneur client via REGISTRE_URL/CLIENT_ID, D13)
- Fichiers lus (contexte, non modifiés): `src/lib/validation.ts` (`executionModuleClientSchema`), `src/lib/modules-sandbox.ts` (`executerModule`, `construireFonctionsHote`), `src/lib/modules-capacites.ts` (`CAPACITES_DISPONIBLES`)
- Verrou: aucun lock actif sur ce fichier (vérifié dans docs/lock-*.md). Non couvert par lot30 (interdit).

### Constats P1

**P1-1 — Absence de lien clientId conteneur (CLIENT_ID) vs clientId du corps.**
La route est authentifiée uniquement par `x-registre-secret` vs `REGISTRE_SECRET` (serveur-à-serveur). Le `clientId` provient du corps de requête (schéma zod `executionModuleClientSchema`, uuid). Aucun contrôle ne vérifie que `donnees.clientId` correspond au `CLIENT_ID` du conteneur appelant, contrairement au pattern D13 (`/api/licence/verifier`, `clientId === CLIENT_ID`) et aux scopes API publique (`clientId === CLIENT_ID`). Un conteneur connaissant `REGISTRE_SECRET` pourrait demander l'exécution d'un module pour n'importe quel `clientId` souscrit (`abonnementsModules.clientId + moduleId + actif`). Risque d'exécution inter-clients si le secret est partagé ou fuite. Recommandation: ajouter un garde `clientId === CLIENT_ID` (refus 403 sinon), cohérent avec D13 et l'isolation par infrastructure (pas de filtre `client_id` applicatif aux tables métier, mais ici le clientId vient du corps et doit être lié au conteneur).

**P1-2 — Comparaison du secret registre non timing-safe.**
`secret !== process.env.REGISTRE_SECRET` est une comparaison de chaîne ordinaire (sensible aux canaux temporels). Le codebase a déjà corrigé ce même pattern sur `api/brevo/reserver-envoi` (commit d8c2a7b, timing-safe). Recommandation: utiliser `timingSafeEqual` après vérification de longueur constante.

### Constats P2 / information (sans correction, GO requis)

- `readFile(version.wasmChemin)` et les requêtes DB sont dans un `try` large renvoyant un 500 générique "Erreur lors de l'exécution du module" (pas de fuite d'env, cohérent avec la règle de dégradation silencieuse / pas de secret en log).
- 404 "Module introuvable" renvoyé aussi quand le module existe mais n'est pas `approuve` — pas de fuite de statut, acceptable.
- Le binaire WASM exécuté est celui de `modulesVersions.wasmChemin` (déposé par l'administrateur après revue), jamais celui soumis par l'auteur. Sandbox Extism: `useWasi: false`, `allowedHosts: []`, `allowedPaths: {}`, `memory.maxPages: 16` (1 Mo), `timeoutMs: 2000`, fonctions hôte restreintes aux capacités approuvées filtrées sur `CAPACITES_DISPONIBLES` (seule `lire_identite_client` définie, lecture seule, nom+sousDomaine déjà publics). Isolation WASM jugée correcte.
- Validation corps présente (clientId uuid, fonctionExportee 1-200, entree optionnel) et JSON invalide → 400 (try/catch autour de `request.json()`), bon point.

### Conclusion
Aucun P1 bloquant de contournement d'authentification n'est constaté (garde REGISTRE_SECRET présent). Deux points d'attention P1 (P1-1 liaison clientId/conteneur, P1-2 comparaison timing-safe) à soumettre à COORD1 (GO requis avant toute correction code). Aucun changement de code appliqué (audit strictement lecture seule). QA PASS (lint, test, tsc --noEmit, build) avant commit ; commits atomiques sur la branche `phase-2-conception-design`.

## Prochaine action sûre
Attendre la consigne COORD1 sur P1-1/P1-2 ; sans réponse, continuer sur un autre périmètre non verrouillé hors zones interdites (audit lecture seule) et mettre à jour heartbeat/registre/rapport.

## Questions pour COORD1
- Valider si P1-1 (garde `clientId === CLIENT_ID` sur executer registre) relève d'un GO correctif P1 ou d'un chantier architecture secret partagé conteneur↔registre (cf. etat-courant "Design conteneur->registre à confirmer").

## Faits
- Enregistrement du coordinateur coord-- conformément au bootstrap : heartbeat créé (`docs/heartbeat-coord--.md`), ligne registre ajoutée (`docs/coord-registry.md`), ligne CONNECT ajoutée (`docs/coord-log.md`), rapport créé (`docs/coord-coord--report.md`).
- Mission initiale "en attente" réalisée ; aucune tâche `A_FAIRE` non verrouillée disponible dans `docs/coord-tasks.md` → audit lecture seule P1 sur périmètre non verrouillé (aucune édition hors rapport/heartbeat/registre).

## Preuves
- `docs/heartbeat-coord--.md`
- `docs/coord-registry.md` (ligne `coord--`)
- `docs/coord-log.md` (ligne CONNECT)
- `docs/coord-coord--report.md`

## Commit
- Commits atomiques sur la branche `phase-2-conception-design`. Fichiers de l'enregistrement : `docs/heartbeat-coord--.md`, `docs/coord-registry.md`, `docs/coord-log.md`, `docs/coord-coord--report.md`. Le code n'est pas modifié par cet audit.
- Hash `64f6c37` — message : docs(coord): enregistre coord-- (heartbeat, registre, log, rapport)
- Hash `1185139` — message : docs(coord): enregistre coord-- (registre, log CONNECT)

## Risques
- ACK COORD1 absent dans `docs/coord-log.md` à l'horodatage du rapport → pas de blocage, suite sûre appliquée (procédure bootstrap).
- Zones interdites contacts, documents, prospection, support, webhooks, vitrine évitées.
