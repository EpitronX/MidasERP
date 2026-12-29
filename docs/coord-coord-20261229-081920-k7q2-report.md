# Rapport coord-20261229-081920-k7q2
- ACK : coord-20261229-081920-k7q2, heure 2026-12-29T08:21:52+01:00, statut=actif, mission=en attente.
- Bootstrap appliqué depuis docs/coord-bootstrap.md : heartbeat créé, ligne registre ajoutée, CONNECT à suivre.
- Interdictions confirmées : jamais de question à l'utilisateur, jamais l'outil `question`, interlocuteur unique COORD1, aucun code métier sans GO COORD1, audits lecture seule autorisés, jamais de commit sur main, jamais de force push.
- Preuves :
  - docs/heartbeat-coord-20261229-081920-k7q2.md (créé)
  - docs/coord-registry.md (modifié : une ligne ajoutée à la fin du tableau, avant la section Notes:)
  - docs/coord-coord-20261229-081920-k7q2-report.md (créé)
- Dernier update: 2026-12-29T08:21:52+01:00
- Questions pour COORD1 : (aucune pour l'instant).

## Mission — audits P1 lecture seule (2026-12-29)
- Directives lues et appliquées : docs/master-directives.md (version 2026-12-29T06:30:00+01:00), handoff, etat-courant, matrice GO. ACK section 10 : aucun canal utilisateur, interlocuteur unique COORD1.
- File de tâches : aucune A_FAIRE (lecture fraîche 2026-12-29T08:24) → repli bootstrap : audit lecture seule P1 sur périmètre non locké.
- Checkpoint autonomie : 08:24:45+01:00 < deadline 12:45:29+01:00 → autonomie active ; RAM FreePhysicalMemory=9695484 KB (>2,5M) → parallèle autorisé (plafond 2 threads appliqué).
- GO métier : zones auditées HORS des 4 zones GO → aucune édition de code, lecture seule uniquement.

### Audit 1 — src/app/api/questionnaires/[id]/questions/[qid]/route.ts (lock: docs/lock-audit-questionnaires-qid-route.md)
- Risque documenté (etat-courant:49 « PATCH filtre sur qid sans contrôle d'appartenance ») : INFIRMÉ. Preuves : PATCH where and(eq(questionsQuestionnaire.id, qid), eq(questionsQuestionnaire.questionnaireId, id)) lignes 35-40 (0 ligne → 404) ; DELETE pré-contrôle IDOR lignes 59-63 (commentaire « Contrôle IDOR ») ; aucun GET dans le fichier, lecture scopée côté parent questions/route.ts:19.
- RBAC sain : PATCH admin+gestionnaire, DELETE admin seul (supprimerParId re-vérifie), pilotage/mc lecture seule, artiste deny-by-default. 404 générique sans énumération. DELETE audité et transactionnel (supprimerAvecAudit).
- P2 résiduels (backlog post-GO, zone hors 4 zones GO) : (1) id/qid non validés UUID → 500 au lieu de 400/404 ; (2) await request.json() hors try/catch → 500 sur JSON malformé ; (3) PATCH sans journal d'audit ni verrou optimiste (asymétrie avec DELETE) ; (4) import mort estViolationContrainteFk (lint).
- Recommandation COORD1 : marquer le risque comme corrigé dans etat-courant (verrouillé T-006 — je n'y touche pas) ; P2 en backlog.

### Audit 2 — src/app/api/store/modules/[slug]/activer/route.ts (lock: docs/lock-audit-store-module-activer.md)
- Risque documenté (etat-courant:47 « POST public sans auth/RBAC ») : CONFIRMÉ et précisé. Sévérité : 4 × P1 bloquant + 6 × P2.
- Preuves clés : aucune garde dans la route (aucun verifierDroit, session, clé interne, en-tête) ; exemption proxy de tout /api/store (src/proxy.ts:47 court-circuite session 81-91 et filet RBAC 96-99) alors que le périmètre public documenté (proxy.ts:43-45 : catalogue, fiche, soumission, signalement, paiement) ne couvre pas une mutation d'abonnement.
- Impact (mutation anonyme cross-tenant sur abonnements_modules, upsert lignes 44-54) : activation forcée pour tout client au sous-domaine devinable (résolution lignes 35-39) ; résurrection d'un abonnement désactivé par Stripe (onConflictDoUpdate lignes 51-54) ; activation d'un module non approuvé (garde prix seul, ligne 28) ; renvoi de la ligne DB brute (.returning() lignes 55-57) exposant clientId.
- Chaîne anonyme complète prouvée : activer → clientId → /api/store/modules/[slug]/executer + /api/store/modules/mes-abonnements (exigent abonnement actif=true) → exécution WASM sous contexte client (executer/route.ts:92 injecte nomClient/sousDomaine).
- P2 : énumération de sous-domaines (404 « Sous-domaine inconnu » vs 201), await request.json() hors try/catch (500), statut="approuve" non filtré (contrairement à executer:33 et catalogue), absence d'écriture audité/journal, 201 au lieu de 200 sur réactivation, projection DB brute.
- Recommandation COORD1 : durcissement zone store SOUS GO explicite — auth conteneur→registre type CLES_API_CLE_INTERNE/timingSafeEqual ou session dédiée ; filtre statut="approuve" ; projection minimale des champs ; traiter conjointement avec /api/store/panier/commander (même exemption proxy). Aucun code modifié (zone hors des 4 zones GO).

### Audit 3 — src/app/api/store/modules/[slug]/executer/route.ts — P1, CHAÎNE ANONYME CONFIRMÉE
- Aucune auth : ni verifierDroit, ni session, ni secret partagé ; l'« identification » est le clientId fourni par l'appelant (l.22/42/74/79, uuid format-only, sans liaison appelant↔client). Exemption proxy /api/store confirmée (src/proxy.ts:47, startsWith l.73 → saute session 81-91 et RBAC 96-99). Le commentaire l.9-15 revendique D13 mais sans clé, contrairement à /api/brevo/reserver-envoi et aux webhooks (src/proxy.ts:17-27).
- Chaîne : activer (sans auth, P1 bloquant audit 2) → clientId → /executer : conditions = modules.statut="approuve" (l.33) + abonnementsModules.actif=true sur le clientId déclaré (l.37-53) + version WASM approuvée (l.55-63). Tout module approuvé souscrit par n'importe quel client est exécutable anonymement.
- Nuances (atténuantes) : sandbox stricte (modules-sandbox.ts:62-72 : useWasi false, allowedHosts [], allowedPaths {}, maxPages 16=1Mo, timeoutMs 2000, capacités fermées D3) ; binaire toujours approuvé par l'admin, chemin issu de la base (pas de lecture arbitraire) ; aucune fuite de secrets (contexte limité à nomClient/sousDomaine si capacité lire_identite_client approuvée, modules-sandbox.ts:35-38).
- P2 aggravants : wasmHacheSha256 stockée à l'upload (wasm/route.ts:69-71) et promettue par le schéma (schema.ts:340-341) mais JAMAIS vérifiée avant readFile (l.85) dans les DEUX routes d'exécution ; await request.json() hors try/catch (l.22) → 500 (la jumelle /api/modules/[id]/executer encapsule dans try/catch → 400, incohérence de copie) ; aucun rate-limit (src/lib/limiteur.ts branché uniquement sur login/communaute) alors que chaque appel = instanciation Wasmtime ; aucune trace d'audit (infra src/lib/audit.ts + schema-audit.ts présentes mais non utilisées) ; readFile/db non gérés → 500 si WASM absent du disque.
- Recommandation COORD1 : exiger un secret partagé conteneur→registre (mécanisme /api/brevo/reserver-envoi), vérifier le hash avant readFile, ajouter rate-limit + trace d'audit par exécution — hors des 4 zones GO, à planifier.
- Note protocole : audit lecture seule réalisé sans lock dédié (périmètre documenté ici, aucune édition du fichier cible).

### Incidents (protocole anti-incident, classification)
- @architect indisponible : quota provider épuisé (« Free usage limit reached ») — classement environnement ; correctif : bascule @general (précédent COORD3 batch2).
- Techniciens locaux qwen2.5-coder:14b : 3 échecs consécutifs de boucle outil (message final = JSON d'appel brut, résultat d'outil jamais exploité ; shell ET read) — classement format/protocole+environnement ; correctif : agents locaux en pause, travaux confiés à @explore (lecture) et @general (écriture).
- Troncature déterministe du paramètre sessionID côté orchestrateur (follow-ups de thread impossibles) — classement coordination ; correctif : threads neufs séquentiels au lieu de follow-ups.
- Action automation de type shell refusée (Permission denied: shell) — classement environnement ; correctif : sonde RAM déléguée à @explore.
- Aucun incident métier/code ; aucun lock violé ; aucune édition hors rapport/heartbeat/registre/locks.

### Questions pour COORD1
- (aucune bloquante) R1 : marquer risque qid corrigé dans etat-courant (preuves ci-dessus) lorsque le lock T-006 sera libéré.
- R2 : backlog P2 questionnaires qid (3 items + lint) après GO métier.
- R3 : escalade qwen→@architect actuellement impossible (quota) ; @general validé fallback (précédent COORD3 batch2) — à pérenniser dans master-directives si confirmé.
- R4 : prioriser le durcissement store (activer + panier/commander + executer) — P1 bloquant prouvé avec chaîne anonyme complète ; GO requis (hors 4 zones GO).
- R5 : consolidé store — activer (P1 bloquant) + executer (P1, chaîne confirmée) : auth conteneur→registre par secret, vérification wasmHacheSha256 avant lecture, rate-limit + audit par exécution ; à traiter avec panier/commander (T-010/xyz1) sous GO.
- R6 : marquer etat-courant L50 (modules/[id]/executer) comme corrigée — contrôle actuel modules:ecriture admin seul (preuves : route l.25-26, MATRICE autorisation.ts L160-162, constats-34 L4) ; backlog P2 modules si lot ouvert (hash SHA-256 avant readFile, contrôle modules.statut, UUID id + try/catch, journalisation exécutions, borne entree).

### Audit 4 — src/app/api/modules/[id]/executer/route.ts — P2, RISQUE DOCUMENTÉ INFIRMÉ SUR L'AUTORISATION
- Volet autorisation : contrôle effectif `verifierDroit(request, "modules", "ecriture")` (l.25-26) = administrateur seul (MATRICE modules, autorisation.ts L160-162) — aligné avec le commentaire l.16-17. L'écart documenté (etat-courant L50 « commentaire admin vs contrôle modules:lecture ») correspond à un état antérieur du code (constats-34 du 2026-12-28 L4) : corrigé depuis.
- Exécution fortement atténuée : sandbox sans WASI/réseau/FS (modules-sandbox.ts L65-69 : useWasi false, allowedHosts [], allowedPaths {}, maxPages 16 = 1 Mo, timeoutMs 2000), binaire déposé uniquement par l'admin ([id]/wasm/route.ts), version approuvée exigée (l.48, sinon 409), capacités en liste fermée, contexte d'identité fictive (« Client de test », l.66). JSON malformé → 400 (try/catch l.30-35, contrairement à la jumelle store).
- P2 résiduels : aucune journalisation d'exécution (infra audit.ts/schema-audit.ts présentes, non utilisées) pour une opération « sensible » ; wasmHacheSha256 jamais vérifiée avant readFile (l.59 — contrôle mort, promesse schema.ts L340-341 non tenue) ; binaire d'un module suspendu encore exécutable (pas de jointure modules.statut ; [id]/suspendre ne bascule que modules.statut, versions restent approuve — incohérence avec la jumelle store l.33) ; id non validé UUID → 500 (Postgres 22P02 non catchée) ; entree: z.unknown() non borné en taille ; readFile/DB sans try/catch → 500 ; resultat.erreur brut renvoyé (l.70, faible : admin-only).
- Sévérité globale : P2, aucun P1, zone non bloquante.

### Bilan de slot (handoff)
- 4 audits P1 lecture seule réalisés et consignés : 2 risques documentés INFIRMÉS avec preuves de lignes (questionnaires qid ; modules executer), 2 P1 CONFIRMÉS sur la zone store (activer bloquant ; executer chaîne anonyme) — recommandations R1-R6 ci-dessus pour COORD1.
- Aucun code modifié, aucun commit, aucune migration ; toutes les zones auditées sont hors des 4 zones GO. etat-courant non touché (lock T-006 actif) : les marquages « risque corrigé » (L49 qid, L50 modules executer) restent à faire par le détenteur du lock.
- Locks : audit-questionnaires-qid-route et audit-store-module-activer libérés (statut=libéré, horodatés) ; store executer et modules executer audités sans lock dédié (lecture seule, périmètres documentés ici).
- Incidents provider : @architect quota épuisé ; qwen local boucle outil défaillante (3/3) ; 1 timeout transitoire sur audit #3 (relance réussie) ; sessionID follow-ups tronqués côté orchestrateur (threads neufs séquentiels utilisés). Vague menée à 2 threads max, séquentiel sur fichiers partagés.
- Prochaine action sûre si réassigné : audits lecture seule des items « design conteneur→registre à confirmer » restants (sav/tickets*, licence/verifier, mes-abonnements, sav/quota), puis arbitrage COORD1 sur le durcissement store (R4/R5).
