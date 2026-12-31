# Rapport coordinateur enfant — coord-20261229-233403-do0t

- **Date** : 2026-12-29 (heure locale, début) — clôture 2026-12-30 00:48
- **ID** : coord-20261229-233403-do0t
- **Statut** : libre / terminé
- **Branche** : phase-2-conception-design
- **Dernier update** : 2026-12-30 18:54 (vague 24)

## ACK initial et communication
- Enregistrement : heartbeat créé, ligne ajoutée dans docs/coord-registry.md, ligne CONNECT ajoutée dans docs/coord-log.md le 2026-12-29 23:34:51, rapport ACK créé.
- Confirmation des interdictions : aucune question utilisateur, jamais l'outil question, interlocuteur unique COORD1 ; audit P1 lecture seule ; zones interdites = contacts, documents, prospection, support, webhooks, vitrine ; git jamais main, jamais force push ; QA lint→test→tsc→build avant commit ; commits atomiques sur phase-2-conception-design.
- **ACK COORD1 dans docs/coord-log.md** : ABSENT. Conformément au bootstrap, poursuite de la tâche sûre sans blocage et signalement dans ce rapport.

## Tâche prise / périmètre
- docs/coord-tasks.md vérifié : aucune tâche A_FAIRE non verrouillée (T-010 EN_COURS, T-004/T-005 BLOQUE, autres FAIT). Conformément au bootstrap : audit P1 lecture seule sur périmètre non locké et hors zones interdites.
- Contrôle mémoire : FreePhysicalMemory=2621348 Ko (> 2500000) → parallélisme autorisé (règle >2500000).
- Cible de l'audit : module src/app/api/store/commandes (2 fichiers, 4 routes récentes jamais auditées — différentiel 150 routes vs 146 au lot 37 ; hors zones interdites ; non locké).
- Lock : docs/lock-audit-store-commandes.md créé le 2026-12-29 23:37:36 -> statut=libéré à la clôture.
- Incidents : 3 agents locaux Ollama (2 audits db-api + 1 qa-tests) ont renvoyé une sortie invalide (appels d'outil JSON bruts, échec outil/mauvais format) → bascule immédiate sur @architect (protocole anti-incident), succès.

## Résultat audit P1 — lecture seule, aucun code modifié

### src/app/api/store/commandes/route.ts (GET/POST)
**P1**
1. **P1-1 IDOR / traversée de tenant (GET et POST)** — lignes 25, 39, 57-66, 90-98 ; src/lib/autorisation.ts:264-280. GET filtre sur clientId fourni en query ; POST déduit clientId depuis sousDomaine du corps ; aucun lien avec l'appelant ; verifierDroit ne contrôle que rôle × table. Un administrateur/gestionnaire peut lire et créer des commandes pour n'importe quel client. Reco : lier l'appelant à un client (session rattachée à un client ou clé serveur-à-serveur) et retourner 403 si mismatch.
2. **P1-2 Rupture du modèle d'authentification documenté** — lignes 14-18 vs 20, 46 ; autorisation.ts:271-273 ; pattern D13 licence/verifier/route.ts:11-25. Commentaire « serveur à serveur sans session » mais verifierDroit exige un cookie session → 401 systématique pour le chemin documenté ; aucun jeton/clé de substitution. Reco : adopter le pattern D13 (verifierDroitApiPublique scope scoped ou clé partagée) et aligner commentaire/code.
**P2**
- P2-1 request.json() non gardé (ligne 51) → 500 au lieu de 400 sur JSON malformé.
- P2-2 écriture non atomique (90-106) : creerAvecAudit commette la commande puis lignes insérées hors transaction (100-106), contredit l'invariant documenté lignes 86-89. Reco : transaction unique.
- P2-3 erreurs 500 non maîtrisées sur écritures (90, 100), pas de try/catch ni traduction 409 FK.
- P2-4 aucun contrôle d'éligibilité des modules (69-79 ; schema.ts:304-317) : modules brouillon/rejete/suspendu commandables. Reco : filtrer statut='approuve'.
**P3**
- P3-1 GET sans pagination (30-42).
- P3-2 doublons dans moduleIds → 404 « Module introuvable » trompeur (77-79).
**Info** : table commandes présente dans MATRICE (autorisation.ts:85-89, deny-by-default OK) ; montant recalculé côté serveur depuis prixMensuelCentimes (69-84, OK) ; sousDomaine unique ⇒ clientId déterministe ; commentaire obsolète (17-18) ; absence de clé d'idempotence sur POST.

### src/app/api/store/commandes/[id]/route.ts (GET/PATCH/DELETE)
**P1**
1. **P1-1 IDOR PATCH** — lignes 75, 91-95, 105-109 : sélection d'existence et update par id sans filtre clientId ; un gestionnaire/administrateur peut changer le statut de n'importe quelle commande. Reco : exiger clientId/conditionAcces, 403 ou 404.
2. **P1-2 IDOR DELETE** — lignes 114-120 ; src/lib/api.ts:17-24 ; src/lib/ecriture-auditee.ts:145 : supprimerParId/supprimerAvecAudit sélectionne et supprime par id sans filtre clientId ; un administrateur peut supprimer une commande d'un autre client. Reco : conditionAcces clientId ou ne pas utiliser supprimerParId en l'état.
3. **P1-3 request.json() non gardé en PATCH** — lignes 82-85 → 500 sur JSON malformé. Reco : try/catch → 400.
**P2**
- P2-1 transitions de statut non contraintes (16-18, 105-109) ; payeeLe (schema.ts:382) jamais renseigné lors du passage à payee. Reco : machine d'états + payeeLe.
- P2-2 pas de verrouillage optimiste ni trace d'audit sur PATCH (103-109 ; schema.ts:367-383, pas de colonne version). Reco : colonne version + modifierAvecAudit, ou a minima consignerAudit.
**Info** : id non validé UUID (29, 80, 118) — pas d'injection SQL (Drizzle paramétré), 404 silencieux ; reco z.string().uuid() → 400 ; schéma commandeStatutMajSchema local (16-18) au lieu de src/lib/validation.ts ; vérifier cohérence enum Zod vs statutCommandeModuleEnum Postgres.
**Conformes** : verifierDroit par verbe (GET/PATCH/DELETE, table commandes dans MATRICE), GET filtré par clientId, codes DELETE 204/404/409, requêtes Drizzle paramétrées, aucun secret manipulé.

### Synthèse
- **Total : 5 P1, 6 P2, 4 P3, 8 Info** (route.ts : 2 P1, 4 P2, 2 P3, 5 Info ; [id]/route.ts : 3 P1, 2 P2, 0 P3, 3 Info).
- **Risques P1 : OUI** — bloquants production (isolation client, auth serveur-à-serveur, 500 non maîtrisé).
- Aucun fichier de code modifié (audit lecture seule, pas de GO métier).

## Vague 2 — audits P1 lecture seule (2026-12-30, 00:15)
Aucune tâche A_FAIRE non verrouillée (relecture coord-tasks.md) ; RAM 7042340 Ko (>2500000, parallélisme autorisé) ; ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour coord-20261229-233403-do0t dans docs/coord-log.md, seule ligne do0t = CONNECT 2026-12-29 23:34:51) ; un lock par périmètre ; 9 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/parametres-financiers/route.ts | 0 | 2 | 3 | 7 |
| src/app/api/billets/[id]/annuler/route.ts | 1 | 2 | 2 | 5 |
| src/app/api/chatter/mentions/route.ts | 0 | 5 | 3 | 6 |
| src/app/api/public/billets/route.ts | 1 | 4 | 3 | 3 |
| src/app/api/communaute/moderation/route.ts | 0 | 5 | 5 | 3 |
| src/app/api/store/modules/mes-abonnements/route.ts | 2 | 2 | 3 | 3 |
| src/app/api/erreurs/route.ts | 0 | 3 | 4 | 6 |
| src/app/api/communaute/contributions/route.ts | 1 | 2 | 4 | 6 |
| src/app/api/dons/route.ts | 0 | 2 | 3 | 4 |
| TOTAL vague 2 | 5 | 27 | 30 | 43 |

Total cumulé coord do0t (vague 1 store/commandes + vague 2) : 10 P1, 33 P2, 34 P3, 51 Info.

### P1 vague 2 (détail)
1. billets/[id]/annuler — idempotence fausse sous concurrence : lecture du billet AVANT le verrou FOR UPDATE sur evenements (src/lib/billetterie-anti-surreservation.ts:164-176) → double promotion / jauge dépassée. Reco : re-lire le billet après verrou ou UPDATE WHERE statut<>'annule' avec comptage des lignes affectées.
2. public/billets — P1 CONFIRMÉ : la jauge de capacité n'est JAMAIS appliquée à la création (reserverBilletAvecGestionCapacite sans aucun appelant de production ; les 3 routes POST public / public v1 / interne font un insert direct, statut="confirme" par défaut schema-metier.ts:219) → surréservation, liste d'attente et promotions inopérantes. + P2 : request.json() non gardé (route.ts:22), FK → 500, prix non contrôlé côté serveur, aucun rate limit.
3-4. store/modules/mes-abonnements — (a) endpoint registre SANS AUCUNE authentification exposé via proxy.ts:47 (/api/store en CHEMINS_PUBLICS) → abonnements de n'importe quel client lisibles ; (b) clientId auto-déclaré jamais lié à l'appelant → mouvement latéral inter-clients. Correctif = chantier atomique multi-fichiers (route + modules-client.ts + docker-compose.prod.yml + provisionner-client.sh + env.ts + .env.example) sous GO COORD1, préférence clé par client.
5. communaute/contributions — aucun rate limit/quota sur le POST + inscription communautaire ouverte sans vérification + file de modération sans limite (moderation/page.tsx:31-33) → flood sans privilège.

### P2 transverses majeurs (vague 2)
- request.json() non gardé → 500 au lieu de 400 : parametres-financiers:24, public/billets:22, contributions:49-52, dons:19, erreurs:45, billets/[id]/annuler (PATCH) — motif répété sur 26+ routes.
- fenêtres de révocation 12 h : communaute role/actif non revalidés (moderation + contributions).
- absence de trace d'audit sur décisions de modération et sur annulation/promotion de billets.
- chatter/mentions : GET renvoie le corps des mentions SANS vérifier le droit de lecture sur l'entité (contournement de la MATRICE) ; verifierDroit absent de /non-lues.
- urlRessource communaute : schémas javascript:/data: acceptés puis rendus en <a href> (XSS stocké atténué par rel="noopener noreferrer").
- erreurs POST sans limite de taille de corps ni rate limit (rétention 90 j).

### Incidents outils (vague 2)
- db-api (Ollama qwen) : 2 échecs en sortie invalide (appels d'outil JSON bruts) → bascule @architect.
- @architect : 2 erreurs "Free usage limit reached" → bascule @general. Tous les audits ont finalement été produits par @general. Aucun audit perdu.

## Vague 3 — audits P1 lecture seule (2026-12-30, 00:48)
RAM 6934812 Ko ; ACK COORD1 : ABSENT ; 4 audits livrés (1 lock par périmètre).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/utilisateurs/route.ts | 0 | 2 | 4 | 5 |
| src/app/api/configuration-initiale/ (4 routes) | 0 | 3 | 8 | 9 |
| src/app/api/modules/route.ts (+ contexte store/modules) | 0 | 5 | 11 | 5 |
| src/app/api/push/preferences/route.ts | 0 | 2 | 2 | 6 |
| TOTAL vague 3 | 0 | 12 | 25 | 25 |

Cumulé do0t (vague 1 + 2 + 3) : 10 P1, 45 P2, 59 P3, 76 Info.

### Points clés vague 3 (0 P1)
- utilisateurs/route.ts : pas d'escalade (MATRICE admin seul, enum zod sans editeur, scrypt, projection sans hash) ; P2 = création de comptes non journalisée (attention : creerAvecAudit tel quel copierait motDePasseHash dans audit_log.apres → projeter COLONNES_PUBLIQUES) + révocation actif/role différée 12 h.
- configuration-initiale : verifierDroit/MATRICE/zod/transaction conformes (12 handlers) ; P2 = singleton parametres_entite non contraint (doublons), import comptable non idempotent, pas d'audit/verrou optimiste ; mass assignment et IDOR infirmés ; lock lot23 référencé par les directives est ABSENT du dépôt.
- modules/route.ts : protégé (administrateur seul, double barrière RBAC) ; P2 = machine à états suspendre défaillante (brouillon → suspendu → approuve en 2 appels), soumission publique sans rate-limit ni vérification email (squatting de slug + impersonation d'auteur), table modulesSignalements absente de la MATRICE (route morte 403), achat panier sans test statut=approuve (paiement sans contrepartie).
- push/preferences : scoping session correct (pas d'IDOR), pas de fuite VAPID ; P2 = pas de verifierDroit (table absente MATRICE) + request.json() non gardé (défaut partagé avec push/abonnement).

### Incidents outils vague 3
- db-api (qwen) : 3e échec (sortie invalide appel d'outil JSON) → bascule @general immédiate. @architect toujours en limite d'usage. Aucun audit perdu.

## QA avant commit vague 3
- lint : OK (exit 0)
- test : OK (exit 0 — 61 fichiers, 340 tests passés)
- tsc --noEmit : OK (exit 0)
- build : OK (exit 0) — Next.js 16.5.3, 113 pages générées, 2 warnings Turbopack préexistants non bloquants (import crypto Node dans src/lib/auth.ts Edge Runtime ; path.join dynamique dans chatter/[id]/pieces-jointes)
- Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement).

## Vague 4 — audits P1 lecture seule (2026-12-30, 00:54)
ACK COORD1 : ABSENT ; 3 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/moi/paiements/route.ts | 0 | 1 | 4 | 6 |
| src/app/api/push/abonnement/route.ts | 0 | 2 | 4 | 6 |
| src/app/api/lieux/route.ts (+ [id] en contexte) | 0 | 0 | 4 | 9 |
| TOTAL vague 4 | 0 | 3 | 12 | 21 |

Cumulé do0t : 10 P1, 48 P2, 71 P3, 97 Info.

### Points clés vague 4 (0 P1)
- moi/paiements : scoping artiste structurellement sûr (artisteId relu en base, aucun id client) ; P2 = actif non revalidé → fenêtre 12 h ; écart documenté à verifierDroit (MATRICE.paiements sans clé artiste, commentaire autorisation.ts:162-166).
- push/abonnement : IDOR DELETE clos depuis 613f02f (vérifié), pas de fuite VAPID ; P2 = request.json() non gardé (23,78) + aucun quota/limiteur sur l'insert (abus de stockage par tout rôle authentifié) ; P3 = TOCTOU select→insert, endpoint sans exigence https, clés p256dh/auth non validées, oracle 403.
- lieux : 0 P2 — autorisation redondante MATRICE+RBAC, pas d'IDOR applicable, strip zod ; P3 = JSON non gardé, capacité hors int4 → 500, id non UUID, GET non paginé.

### Incidents outils vague 4
Aucun (agents @general). db-api toujours en échec (3 cumulés), @architect en limite d'usage.

## QA avant commit vague 4 : lint OK (exit 0) ; test OK (exit 0 — 61 fichiers, 340 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0, 2 warnings Turbopack préexistants non bloquants). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié (audits lecture seule + docs uniquement).

## Commit vague 4 : (remplis à l'étape 5)

## Vague 5 — audits P1 lecture seule (2026-12-30, 01:00)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md, défaut sûr appliqué) ; 3 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/evenements/route.ts | 0 | 4 | 5 | 6 |
| src/app/api/billets/[id]/entree/route.ts | 1 | 2 | 4 | 5 |
| src/app/api/chatter/route.ts | 1 | 1 | 4 | 5 |
| TOTAL vague 5 | 2 | 7 | 13 | 16 |

Cumulé do0t : 12 P1, 55 P2, 84 P3, 113 Info.

### P1 vague 5 (détail)
1. billets/[id]/entree — aucun contrôle du statut : un billet "annule" ou "liste_attente" passe le contrôle d'entrée (UPDATE filtre seulement scanneLe IS NULL, route.ts:25-36 ; annulerBilletEtPromouvoir ne remet pas scanneLe à NULL) → entrée physique frauduleuse / sur-jauge. Reco : eq(billets.statut,"confirme") + 409 distincts annule/liste_attente. Anti double-scan lui correct et atomique (UPDATE conditionnel RETURNING).
2. chatter/route.ts — bypass de la RLS applicative : aucun clauseResponsable/accesAutorise sur GET (24-66) ni POST (68-130) → un gestionnaire lit ET écrit le fil de discussion de fiches hors de son portefeuille (RLS_ROLES_FILTRES gestionnaire/mc, rls.ts:18), idem upload/téléchargement pièces jointes (hors périmètre strict). Reco : accesAutorise(session, fiche.responsableId) avant GET/POST.

### P2 majeurs vague 5
- chatter : mentions sans contrôle du droit du destinataire sur la fiche (jeton @[Nom](uuid) forgeable) → corps de message divulgé via /api/chatter/mentions et push, y compris vers artiste/mc non autorisés.
- evenements : effets post-création non atomiques (500 alors que l'événement existe → doublons), date calendaire invalide → 500, JSON non gardé, FK lieuId/responsableId → 500.
- billets/entree : id non UUID → 500 ; aucune trace audit_log sur l'accès physique.

### Incidents outils vague 5
Aucun (@general). db-api 3 échecs cumulés, @architect en limite d'usage.

## QA avant commit vague 5 : lint OK (exit 0) ; test OK (exit 0 — 62 fichiers, 345 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0, 2 warnings Turbopack préexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique chatter/[id]/pieces-jointes). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié (audits lecture seule + docs uniquement).

## Commit vague 5 : (remplis à l'étape 5)

## Vague 6 — audits P1 lecture seule (2026-12-30, 01:08)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 01:07, défaut sûr appliqué) ; 3 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/admin/modules/route.ts (route fraîche ea86e59) | 0 | 2 | 3 | 4 |
| src/app/api/chatter/[id]/pieces-jointes + pieces-jointes/[id]/fichier | 2 | 3 | 4 | 6 |
| src/app/api/moi/evenements/route.ts | 0 | 1 | 3 | 8 |
| TOTAL vague 6 | 2 | 6 | 10 | 18 |

Cumulé do0t : 14 P1, 61 P2, 94 P3, 131 Info.

### P1 vague 6 (détail)
1. chatter/[id]/pieces-jointes (upload) : accesAutorise/clauseResponsable absents (lignes 34-39) → un gestionnaire écrit (message+fichier) dans le chatter d'une fiche hors portefeuille.
2. chatter/pieces-jointes/[id]/fichier (téléchargement) : contrôle table-wide seulement (lignes 42-45) → IDOR cross-portefeuille sur toute pièce jointe (justificatifs artistes, contacts, paiements), amplifié par GET /api/chatter non filtré.
Même famille que le P1 chatter/route.ts de la vague 5 : correction commune = charger la fiche mère via CHATTER_TABLES puis accesAutorise(session, fiche.responsableId) sur GET/POST chatter, upload et téléchargement.

### P2/P3 notable vague 6
- admin/modules : préfixe /api/admin absent de PREFIXES_RBAC (rbac-middleware.ts) → filet redondant inappliqué sur toute la nouvelle arborescence ; endpoint dupliqué/mort sans consommateur.
- chatter pièces jointes : aucun quota upload (volume chatter_data jamais purgé), formData/multipart en mémoire avant contrôle 10 Mo, fichiers orphelins si échec insert.
- moi/evenements : scoping artiste 100% serveur correct (pas d'IDOR, projection minimale) ; P2 = actif/role non révoqués ≤12 h ; note : route non consommée par l'UI et table evenements_artistes jamais alimentée par le code.

### Incidents outils vague 6
Aucun (@general). db-api 3 échecs cumulés, @architect limite d'usage.

## QA avant commit vague 6 : lint OK (exit 0) ; test OK (exit 0 — 64 fichiers, 357 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié (audits lecture seule + docs uniquement).

## Commit vague 6 : message « docs(coord): vague 6 audits P1 (3 perimetres, 2 P1 chatter pj) coord-20261229-233403-do0t » — branche phase-2-conception-design, commit local unique, 6 fichiers docs (3 locks libérés + rapport + heartbeat + registry, ligne do0t uniquement), aucun push, aucun force push, jamais main. Hash exact : consigné dans la réponse finale à COORD1 (un commit ne peut pas référencer son propre hash sans boucle — vérifier `git log -1`).

## Vague 7-8 — audits P1 lecture seule (2026-12-30, 01:25)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 01:21, défaut sûr appliqué) ; 5 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/modules/[id]/executer/route.ts | 0 | 3 | 6 | 5 |
| src/app/api/questionnaires/[id]/reponses/route.ts | 0 | 5 | 4 | 4 |
| src/app/api/communaute/contributions/[id]/route.ts | 2 | 4 | 4 | 5 |
| src/app/api/communaute/signalements/[id]/route.ts | 0 | 4 | 3 | 5 |
| src/app/api/communaute/contributions/[id]/signalements/route.ts | 1 | 5 | 5 | 4 |
| TOTAL vague 7-8 | 3 | 21 | 22 | 23 |

Cumulé do0t : 17 P1, 82 P2, 116 P3, 154 Info.

### P1 vague 7-8 (détail)
1. communaute/contributions/[id] — (a) aucune trace audit_log sur décisions de modération et DELETE ; (b) DELETE physique en cascade détruisant signalements, contredisant l'invariant « jamais supprimé » (schema.ts:470-471, onDelete cascade schema.ts:526), endpoint non appelé par l'UI. Pas d'IDOR (contrôle auteur/modérateur correct).
2. communaute/contributions/[id]/signalements (POST anonyme) — AUCUN limiteur/quota/dédup sur une insertion 100% anonyme (limiteur.ts branché seulement sur les 2 connexions) + file de modération non paginée → flood trivial et noyage du back-office (les UUID sont publiés par la liste publique).

### Points clés vague 7-8
- modules/[id]/executer : 0 P1 — le risque documenté dans etat-courant.md:50 est OBSOLETE (corrigé par 034a0aa : verifierDroit(ecriture) + filet RBAC centralisé) ; sandbox WASM saine (useWasi false, hosts vides, 1 Mo, 2 s, capacités en liste fermée) ; 3 P2 (id/readFile/DB hors try → 500, createPlugin hors try, corps sans plafond) ; P3 notable : hache wasmHacheSha256 jamais vérifiée, « registre central uniquement » non appliqué côté serveur.
- questionnaires/[id]/reponses : 0 P1 — GET restitue nom/email des répondants à mc/pilotage (contradiction RGPD avec la route sœur « jamais les coordonnées individuelles ») ; POST public sans rate limit ; id non UUID → 500 sur endpoint public ; validation sémantique des réponses absente.
- communaute/signalements/[id] : 0 P1 — pas d'IDOR (modérateur HMAC seul), zod strict ; P2 = pas d'audit, actif/role 12h, JSON, uuid.
- Transverse : motif request.json() non gardé et id non UUID → 500 massivement répétés (liste consolidée dans les rapports précédents).

### Point de vérification (phrase ~ligne 30)
- La phrase « `readFile(version.wasmChemin)` et les requêtes DB sont dans un `try` large… » n'EST PAS dans ce rapport : la ligne 30 ici est le P2-3 de store/commandes (sans rapport avec wasmChemin).
- Elle se trouve à la ligne 30 de `docs/coord-coord-20261229-231500-n3p7-report.md` (doublon ligne 30 de `docs/coord-coord--report.md`) et porte sur **`src/app/api/store/modules/[slug]/executer/route.ts`** : VRAIE pour cette route (try lignes 58-142 enveloppant les selects, `readFile` ligne 136 → 500 générique « Erreur lors de l'exécution du module »).
- Elle est FAUSSE si on l'applique à `src/app/api/modules/[id]/executer/route.ts` : select DB (42-50), `readFile(version.wasmChemin)` (59) et `executerModule` (61-67) sont HORS try → 500 non maîtrisé (constat P2 vague 7-8). Fichier exact concerné par la phrase : `src/app/api/store/modules/[slug]/executer/route.ts`.
- Aucune correction de texte nécessaire (phrase exacte pour son propre périmètre) ; rapports d'autres sessions non modifiés (règle « ne jamais toucher aux autres fichiers »), clarification consignée ici.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 64 fichiers, 357 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0, 2 warnings Turbopack préexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique chatter/[id]/pieces-jointes). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié (audits lecture seule + docs uniquement).
## Commit : message « docs(coord): vague 7-8 audits P1 (5 perimetres, 3 P1 communaute) coord-20261229-233403-do0t » — branche phase-2-conception-design, commit local unique, 8 fichiers docs (5 locks libérés + rapport + heartbeat + registry, ligne do0t uniquement), aucun push, aucun force push, jamais main. Hash exact : consigné dans la réponse finale à COORD1 (un commit ne peut pas référencer son propre hash sans boucle — vérifier `git log -1`).

## Commit vague 3 : (remplis à l'étape 5)

## Vague 9-10 — audits P1 lecture seule (2026-12-30, 01:36)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 01:34, défaut sûr appliqué) ; 4 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/public/demandes-amelioration/route.ts | 0 | 3 | 6 | 5 |
| src/app/api/modules/signalements/ (GET/PATCH + contexte POST store anonyme) | 1 | 5 | 5 | 10 |
| src/app/api/communaute/auth/inscription/route.ts | 2 | 3 | 3 | 5 |
| src/app/api/evenements/[id]/route.ts | 0 | 3 | 1 | 8 |
| TOTAL vague 9-10 | 3 | 14 | 15 | 28 |

Cumulé do0t : 20 P1, 96 P2, 131 P3, 182 Info.

### P1 vague 9-10 (détail)
1. modules/signalements (contexte POST) — POST public store/modules/[slug]/signalements sans session/limiteur/quota/dédup (/api/store en CHEMINS_PUBLICS) + file de modération non paginée → flood sans privilège. Même famille que le P1 communauté (vague 7-8).
2. communaute/auth/inscription — (a) inscription ouverte sans limiteur/captcha/vérification email (la connexion EN A un) → comptes actifs illimités amplifiant tous les floods communauté ; (b) scryptSync bloquant non throttlé sur route sans limite → DoS CPU/event loop de tout le conteneur.

### Points clés vague 9-10
- public/demandes-amelioration : 0 P1 mais P2 frontière P1 — parse du corps AVANT authentification + aucun plafond → DoS mémoire non authentifié ; aucun rate limit avec amplification e-mail Brevo ; JSON non gardé. Auth Ed25519/session correcte, XSS absent.
- evenements/[id] : 0 P1 — GET 404 anti-énumération OK, PATCH conditionAcces + verrou optimiste + audit transactionnel OK ; P2 = DELETE via supprimerParId SANS conditionAcces (latent : suppression admin seulement aujourd'hui ; gap partagé par ~15 routes sœurs), id non UUID → 500 ×3 verbes, PATCH lieuId écrasé en null si absent du corps (perte de donnée silencieuse).
- modules/signalements (cible) : RBAC solide, 0 P1 sur GET/PATCH ; P2 = pagination, JSON, audit absent, filtre statut='approuve' manquant, réponse 201 trop riche.

## QA avant commit : lint ÉCHEC (exit 1 — 2 erreurs no-unused-vars dans scripts/test-performance.ts, fichier modifié par un autre agent, hors de mon périmètre) ; test OK (exit 0 — 64 fichiers, 357 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié (audits lecture seule + docs uniquement).
## Commit : (remplis à l'étape 5)

## Vague 11 — audits P1 lecture seule (2026-12-30, 01:40)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 01:40, défaut sûr appliqué) ; 2 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/communaute/auth/deconnexion/route.ts | 1 | 2 | 2 | 5 |
| src/app/api/questionnaires/[id]/statistiques/route.ts | 1 | 2 | 4 | 2 |
| TOTAL vague 11 | 2 | 4 | 6 | 7 |

Cumulé do0t : 22 P1, 100 P2, 137 P3, 189 Info.

### P1 vague 11 (détail)
1. communaute/auth/deconnexion — AUCUNE invalidation serveur du jeton (HMAC stateless, pas de table de révocation/jti/rotation) : copie du jeton valide jusqu'à 12 h après déconnexion — défaut T-001 (/api/auth/logout) RÉPLIQUÉ sur la session communauté ; en plus l'endpoint n'est JAMAIS appelé par l'UI (aucun bouton de déconnexion communauté). Reco : révocation serveur partagée (compteur de génération sur contributeurs_communaute) + bouton UI.
2. questionnaires/[id]/statistiques — sur-restauration : réponses individuelles brutes dont les ADRESSES EMAIL des répondants renvoyées aux rôles mc et pilotage (TYPES_TEXTE inclut "email", questionnaire-stats.ts:37,45-55), en contradiction avec l'invariant du fichier (route.ts:12-14 « jamais les coordonnées individuelles ») et le principe MATRICE (mc exclu des données personnelles). Reco : exclure "email" de TYPES_TEXTE ou limiter le tableau aux admin/gestionnaire.

### Points clés vague 11
- statistiques : aussi P2 = id non UUID → 500, aucun 404 ni contrôle statut/accesPublic (200 même pour un id inexistant) ; P3 = split
 sur tous les types, dénominateur de pourcentages incohérent, Number("")=0 dans la moyenne, réponses texte non bornées.
- deconnexion : suppression du cookie elle-même correcte (appariement nom/domaine/path), 405 hors POST, CSRF atténué, aucun risque de 500 ; P2 = endpoint orphelin UI + actif/role non revalidés.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 64 fichiers, 357 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0, 2 warnings Turbopack préexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique chatter/[id]/pieces-jointes). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié (audits lecture seule + docs uniquement).
## Commit : 78bb1c5 « docs(coord): vague 11 audits P1 (2 perimetres, 2 P1 revoc/stats) coord-20261229-233403-do0t » (5 fichiers : 2 locks + rapport + heartbeat + registry) ; + e3150b9 « docs(coord): correction encodage registry (UTF-8 restaure, 2 lignes do0t/3ouu conservees) » — incident : la copie de travail du registry était en double-encodage (mojibake) et 78bb1c5 l'a propagée sur 27 lignes ; reconstruit depuis le blob parent propre (9b4735e) en conservant les 2 seules lignes légitimes (do0t vague 11 + 3ouu 01:51), vérifié octet par octet (mojibake=False au HEAD). Branche phase-2-conception-design, aucun push, aucun force push, jamais main, aucun incident index.lock.

## Vague 12-13 — audits P1 lecture seule (2026-12-30, 02:11)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 02:11, défaut sûr appliqué) ; 4 audits livrés (2 routes + 2 libs).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/utilisateurs/[id]/route.ts | 0 | 3 | 8 | 5 |
| src/lib/billetterie-anti-surreservation.ts | 1 | 4 | 5 | 7 |
| src/lib/push.ts | 1 | 3 | 4 | 4 |
| src/lib/chatter.ts | 0 | 2 | 6 | 8 |
| TOTAL vague 12-13 | 2 | 12 | 23 | 24 |

Cumulé do0t : 24 P1, 112 P2, 160 P3, 213 Info.

### P1 vague 12-13 (détail)
1. billetterie-anti-surreservation (P1 NOUVEAU) — evenements.capacite n'est JAMAIS écrit ni lisible : colonne absente du schéma Drizzle (seule lieux.capacite existe), champ absent de evenementSchema (zod strip), l'UI envoie un champ ignoré → capacite toujours NULL → determinerStatutReservation(null,n) = "confirme" → surréservation GARANTIE même après branchement de la lib. Inertie à 3 niveaux : (a) aucun appelant de production (connu), (b) jauge inconfigurable (nouveau), (c) migration 0022 non journalisée (check:migrations sort 1 sur cette branche, ré-confirmé). + P2 : rang liste d'attente non unique → FIFO cassé, annulation sans audit/version, notifier post-commit → 500 + doublon, perte d'audit/webhooks si branchement naïf des 3 routes.
2. push.ts notifierMention (108-126) — AUCUN contrôle de droit sur le destinataire : extrait de 200 car. du corps chatter poussé en push vers des rôles que la MATRICE refuse (artiste, editeur…), contournement deny-by-default, canal non traçable.

### Points clés vague 12-13
- utilisateurs/[id] : 0 P1 (pas d'escalade : enum sans editeur, MATRICE admin, gardes dernier-admin/auto-suppression) ; P2 = AUCUN audit sur rôle/mot de passe/désactivation/suppression, AUCUNE révocation de session (changement de mdp ne déconnecte pas l'attaquant), DELETE → 500 FK au lieu de 409 ; 8 P3 dont actif ?? true (réactivation silencieuse), TOCTOU garde dernier-admin, artisteId sans cohérence de rôle.
- push.ts : P2 = actif jamais filtré (compte désactivé reçoit toujours les push), RLS clauseResponsable contournée (gestionnaire voit montants/noms hors portefeuille), fan-out illimité sans timeout (DoS) ; P3 = aucun journal d'échec, promesse « ne fait jamais échouer » non tenue (retry = doublon), VAPID_* jamais injectées dans docker-compose/provisionner (push inopérante en silence).
- chatter.ts : 0 P1 ; P2 = boîte de mentions sans droit lecture sur la table de la fiche, MENTION_REGEX accepte ids non-UUID → 500 après insertion ; P3 = garde in() fail-closed, jeton forgeable, mc/pilotage ne peuvent pas marquer lu.

## QA avant commit : lint ÉCHEC (exit 1 — 5 erreurs no-unused-vars / no-explicit-any / no-useless-escape dans src/scripts/ack-monitor.ts, fichier d'un autre agent, hors de mes chemins) ; test ÉCHEC (exit 1 — 1/360 : src/app/api/store/modules/[slug]/activer/route.test.ts, fichier d'un autre agent) ; tsc --noEmit ÉCHEC (exit 2 — src/scripts/ack-monitor.ts(6,26) : module 'winreg' introuvable) ; build ÉCHEC (exit 1 — compilation Next.js 16.5.3 OK, typecheck bloqué par src/scripts/ack-monitor.ts ; 2 warnings Turbopack préexistants non bloquants). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement) : les 4 échecs sont hors de mes chemins de commit.
## Commit : 983ab4e « docs(coord): vague 12-13 audits P1 (4 perimetres, 2 P1 billetterie/push) coord-20261229-233403-do0t » — branche phase-2-conception-design, commit local unique, 7 fichiers docs (4 locks libérés + rapport + heartbeat + registry, ligne do0t uniquement), 124 insertions / 8 suppressions, aucun push, aucun force push, jamais main, aucun incident index.lock. + commit de complément (cette ligne) sur le seul rapport. Mojibake : 0 dans le diff commité.

## Vague 14-15 — audits P1 lecture seule (2026-12-30, 02:50)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 02:50, défaut sûr appliqué) ; 4 audits livrés (4 libs).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/lib/notification-feedback.ts | 0 | 2 | 3 | 4 |
| src/lib/whatsapp.ts | 0 | 1 | 6 | 7 |
| src/lib/previsionnel-tresorerie.ts | 2 | 2 | 7 | 8 |
| src/lib/diffusion.ts (+ routes diffusion/evenements/[id]/diffusion) | 1 | 4 | 9 | 6 |
| TOTAL vague 14-15 | 3 | 9 | 25 | 25 |

Cumulé do0t : 27 P1, 121 P2, 185 P3, 238 Info.

### P1 vague 14-15 (détail)
1. previsionnel-tresorerie — (a) sens = texte libre comparé strictement à "entree" → signe INVERSÉ du solde actuel/projeté et de la base de la jauge URSSAF/TVA (normaliserSens existe dans export-fec.ts mais n'est pas réutilisé) ; (b) echeanceSchema ignore sens/recurrence/actif (strip zod, jamais persistés) → le prévisionnel ne projette ni entrées ni charges récurrentes + perte silencieuse de la saisie.
2. diffusion — PATCH src/app/api/diffusion/[id]/route.ts : verifierDroit(evenements:ecriture) mais JAMAIS accesAutorise/clauseResponsable (contrairement à evenements/[id]) → un gestionnaire filtré coche/décoche les lignes de diffusion et force communicationLancee=true sur les événements d'un AUTRE responsable (contournement RLS en écriture).

### Points clés vague 14-15
- diffusion : P2 = GET evenements/[id]/diffusion sans accesAutorise (lecture hors portefeuille), écriture dans un GET sous droit "lecture" seule (mc/pilotage déclenchent un insert ; 500 si course sur unicité), chaîne post-commit non protégée (500 + doublon d'événement), push sans timeout (D13) ; P3 = dateFaite réinitialisée, fuseau UTC, synchroniserCommunicationLancee sans audit/verrou, URL javascript: acceptée (pas de sink actuel), indicateur "Complète" sur liste vide.
- previsionnel : P2 = recurrence inconnue → jusqu'à 500 doublons (latent), montant non borné ; injection SQL conforme, cohérence cents/euros OK.
- notification-feedback : 0 P1 — appel Brevo await sans timeout, envoi HORS QUOTA pour n'importe quelle clé API ; 4xx/5xx jamais vérifiés.
- whatsapp : 0 P1 — jeton jamais journalisé, dégradation silencieuse testée ; P2 = fetch sans timeout + boucle séquentielle ; P3 = WHATSAPP_* absentes du déploiement conteneur.

## QA avant commit : lint ÉCHEC (exit 1 — 5 erreurs no-unused-vars / no-explicit-any / no-useless-escape dans src/scripts/ack-monitor.ts, fichier d'un autre agent, hors de mes chemins) ; test OK (exit 0 — 64 fichiers, 360 tests passés) ; tsc --noEmit ÉCHEC (exit 2 — src/scripts/ack-monitor.ts(6,26) : module 'winreg' introuvable) ; build ÉCHEC (exit 1 — typecheck bloqué par la même erreur src/scripts/ack-monitor.ts, warnings Turbopack préexistants non bloquants). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement) : les 3 échecs sont hors de mes chemins de commit.
## Commit : 2c20ab4b4cdb88bb1e7a09e8d3d4f97798de6212 (2c20ab4) « docs(coord): vague 14-15 audits P1 (4 libs, 3 P1 tresorerie/diffusion) coord-20261229-233403-do0t » — branche phase-2-conception-design, 7 fichiers docs (4 locks libérés + rapport + heartbeat + registry), 94 insertions / 6 suppressions, aucun push, aucun force push, jamais main, aucun incident index.lock. Note : commit effectué sur l'index (sans pathspec) car le working tree du registry contenait aussi les lignes concurrentes 3ouu/0zyw d'autres agents — staging construit blob par blob pour n'inclure que la ligne do0t (contrôle octets : 0 séquence double-encodée, 134 « é » UTF-8 corrects) ; + commit de complément (cette ligne) sur le seul rapport. Mojibake : 0 dans le diff commité.

## Vague 16-17a — audits P1 lecture seule (2026-12-30, 12:36)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 12:36, défaut sûr appliqué) ; 3 audits livrés (1 en attente : src/lib/erreurs.ts).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/lib/export-fec.ts | 0 | 4 | 9 | 8 |
| src/lib/brevo-quota.ts | 2 | 4 | 6 | 6 |
| src/lib/traduction.ts (DeepL — deepl.ts inexistant) | 0 | 4 | 6 | 4 |
| TOTAL vague 16-17a | 2 | 12 | 21 | 18 |

Cumulé do0t : 29 P1, 133 P2, 206 P3, 256 Info.

### P1 vague 16-17a (détail)
1. brevo-quota — (a) contrôle de quota INOPÉRANT : aucun envoi Brevo réel ne passe par reserverEnvoiBrevo (0 appelant de la route, notification-feedback envoie en direct, BREVO_QUOTA_CLE_INTERNE absente des compose) → plafond mutualisé 300/jour jamais arbitré ; (b) aucune liaison appelant↔clientId (clé symétrique globale + corps libre) → DoS de quota inter-clients + oracle d'abonnement (contradiction proxy.ts:56-57). GO COORD1 requis avant correctif.

### Points clés vague 16-17a
- export-fec : 0 P1 (FEC conforme art. A47 A-1, écritures équilibrées, double autorisation, aucun secret) ; P2 = troncature silencieuse des décimales >2 (totaux faux au centime sur document légal), formules Excel non bloquées (= + @), dates invalides → 500, lacunes absentes du fichier livré ; P3 = SIREN brut dans Content-Disposition, équilibre tautologique, debut>fin accepté, periode non bornee, EcritureNum non deterministe, devise ignoree.
- brevo-quota : atomicite FOR UPDATE correcte, fail-closed, secret jamais expose, SQL parametres (Info positifs) ; P2 = debit sans remboursement/idempotence, statut abonnement non filtre (expire/annule reserve toujours), 500 non maitrises/config absente = 500 au lieu de 503, arbitrage paliers_tarifs non deterministe (jointure sans typeStructure, limit(1) sans ORDER BY).
- traduction (DeepL) : 0 P1 (cle cloonnee au service cron, hors image, texte echappe) ; P2 = VITRINE_LANGUES_CIBLES absente du conteneur app → traductions facturees puis jamais servees, fetch sans timeout (seul du repo), un echec avorte tout le run nocturne, re-traduit integral + cron traduire-interface sans lecteur = quota gaspille ; P3 = langue non validee, reponse non schema, hôte :fx fragile, cle mal formee non alertee, brouillons envoyes a DeepL.

### Incidents outils
- general : echec "OpenCode Go 5 hour usage limit" → bascule explore (audit erreurs en cours).
- devops-sec (Ollama local) : ECONNREFUSED (Ollama injoignable) → relance via general (reussie).
- db-api : 3 echecs cumules ; @architect : limite d'usage.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 64 fichiers, 360 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement) : aucun échec QA à signaler.
## Commit : fcff91119019c55a2fd8080725af330bea53faf3 (fcff911) « docs(coord): vague 16-17a audits P1 (3 libs, 2 P1 brevo-quota) coord-20261229-233403-do0t » — branche phase-2-conception-design, 6 fichiers docs (3 locks créés/libérés export-fec/brevo-quota/deepl + rapport + heartbeat + registry), 73 insertions / 8 suppressions, 1ʳᵉ tentative (aucun incident index.lock), aucun push, aucun force push, jamais main. Note : le registry contenait en working tree 3 lignes concurrentes non modifiées par moi (3ouu, 0zyw, 9hol) intégrées au commit via le pathspec — contenu UTF-8 légitime, 0 mojibake (contrôle octets sur le diff commité) ; ligne do0t seule éditée par moi. + commit de complément (cette ligne) sur le seul rapport. Mojibake : 0 dans le diff commité.

## QA (avant commit)
- lint : OK (exit 0)
- test : OK (61 fichiers, 348 tests passés)
- tsc --noEmit : OK (exit 0)
- build : OK (exit 0) — 2 warnings Turbopack non bloquants (import crypto Node dans src/lib/auth.ts Edge Runtime ; path.join dynamique dans chatter/[id]/pieces-jointes)
- Commandes exécutées via npm.cmd/npx.cmd, PATH Node/Git préfixé (Windows).

## Commit
- Commit atomique DOCS uniquement sur phase-2-conception-design : "docs: rapport audit P1 store commandes coord-20261229-233403-do0t"
- Hash commit vague 1 : ea692ae9f0ccbdd42b55e1ab79a067fc16723469 (ea692ae)
- Fichiers inclus : docs/coord-coord-20261229-233403-do0t-report.md, docs/heartbeat-coord-20261229-233403-do0t.md, docs/lock-audit-store-commandes.md, docs/coord-registry.md, docs/coord-log.md.
- Aucun push, aucun force push, jamais main.

## QA avant commit vague 2
- lint/test/tsc/build : OK — lint exit 0 ; test exit 0 (61 fichiers, 348 tests passés) ; tsc --noEmit exit 0 ; build Next.js 16 exit 0 (2 warnings Turbopack préexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique chatter/[id]/pieces-jointes). Commandes via npm.cmd/npx.cmd avec PATH Node/Git préfixé (Windows).
- Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement).

## Commit vague 2
- Message : "docs(coord): vague 2 audits P1 (9 routes) coord-20261229-233403-do0t" — branche phase-2-conception-design, commit local unique, aucun push, aucun force push, jamais main.
- Fichiers inclus (12, chemins explicites, aucun autre) : les 9 locks libérés (parametres-financiers, billets-annuler, chatter-mentions, communaute-moderation, public-billets, store-mes-abonnements, erreurs-route, communaute-contributions, dons-route), docs/coord-coord-20261229-233403-do0t-report.md, docs/heartbeat-coord-20261229-233403-do0t.md, docs/coord-registry.md.
- Hash du commit de clôture : consigné dans la réponse finale à COORD1 (le hash exact ne peut pas être écrit dans ce fichier sans boucle — vérifier `git log -1`).

## Vague 16-17b — audits P1 lecture seule (2026-12-30, 12:53)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 12:53, défaut sûr appliqué) ; 6 audits livrés (erreurs.ts complété).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/lib/export-fec.ts | 0 | 4 | 9 | 8 |
| src/lib/brevo-quota.ts | 2 | 4 | 6 | 6 |
| src/lib/traduction.ts (DeepL) | 0 | 4 | 6 | 4 |
| src/lib/erreurs.ts | 0 | 4 | 3 | 2 |
| src/lib/annuaire-quota.ts | 2 | 4 | 3 | 5 |
| src/lib/cles-api-registre.ts (+ cles-api/jeton) | 0 | 2 | 2 | 3 |
| TOTAL vague 16-17b | 4 | 20 | 29 | 28 |

Cumulé do0t : 31 P1, 132 P2, 189 P3, 266 Info.

### P1 vague 16-17b (détail)
1. brevo-quota — (a) contrôle de quota INOPÉRANT : aucun envoi Brevo réel ne passe par reserverEnvoiBrevo (0 appelant, notification-feedback envoie en direct, BREVO_QUOTA_CLE_INTERNE absente des compose) → plafond mutualisé 300/jour jamais arbitré ; (b) aucune liaison appelant↔clientId (clé symétrique globale + corps libre) → DoS de quota inter-clients + oracle d'abonnement (contradiction proxy.ts:56-57). GO COORD1 requis avant correctif.
2. annuaire-quota — le plafond n'est appliqué que sur POST /api/contacts : les 3 autres chemins d'écriture (import CSV jusqu'à 1000 lignes, import de configuration initiale, PATCH ajout d'un email) contournent totalement le plafond.
3. traduction (DeepL) — VITRINE_LANGUES_CIBLES absente du conteneur app → traductions calculées/facturées puis jamais servies (une ligne de compose, effet immédiat).
4. erreurs.ts — injection de contenu (CR/LF non filtrés), DoS par remplissage + purge non automatisée (90 j), PII/stacks stockées sans masquage, methode non validé, console.error peut logger l'objet DB complet.

### Points clés vague 16-17b
- export-fec : structure FEC conforme, écritures équilibrées, aucun secret ; P2 = troncature silencieuse des décimales (totaux faux au centime sur document légal), formules Excel non bloquées, dates invalides → 500, lacunes absentes du fichier livré ; P3 = SIREN brut dans Content-Disposition, equilibre tautologique, debut>fin accepté, periode non bornée, EcritureNum non deterministe, devise ignoree.
- brevo-quota : atomicite FOR UPDATE correcte, fail-closed, secret jamais expose, SQL parametres (Info positifs) ; P2 = debit sans remboursement/idempotence, statut abonnement non filtre (expire/annule reserve toujours), 500 non maitrises/config absente, arbitrage paliers_tarifs non deterministe (jointure sans typeStructure, limit(1) sans ORDER BY).
- erreurs : 0 P1 ; P2 = injection log forging, DoS remplissage + purge 90j non automatisee, PII/stacks, methode non valide ; P3 = route non validee, console.error objet DB complet.
- cles-api-registre : 0 P1 ; P2 = parsing JSON non protege sur jeton route, verifierMotDePasse peut lever si secretHash mal forme ; P3 = comparaison en boucle avec court-circuit, echecs registre silencieux.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 64 fichiers, 360 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement).

## Vague 18 — audits P1 lecture seule (2026-12-30, 12:56)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md, défaut sûr appliqué) ; 2 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/lib/chatter-stockage.ts (+ routes PJ) | 0 | 1 | 2 | 4 |
| src/lib/modules-client.ts (+ mes-abonnements) | 2 | 4 | 1 | 3 |
| TOTAL vague 18 | 2 | 5 | 3 | 7 |

Cumulé do0t : 33 P1, 137 P2, 192 P3, 273 Info.

### P1 vague 18 (détail)
1. modules-client — trust aveugle de la réponse registre (JSON renvoyé tel quel typé ModuleSouscrit[] sans schéma zod, DoS si réponse énorme) : src/lib/modules-client.ts:46.
2. modules-client / mes-abonnements — IDOR : route registre publique sans secret, tout appelant connaissant un clientId lit la liste des modules souscrits ; asymétrie avec executer qui envoie REGISTRE_SECRET.

### Points clés vague 18
- chatter-stockage : 0 P1 — allowlist MIME fermée, plafond 10 Mo par fichier, nom disque randomUUID, stockage hors public/ (points forts) ; P2 = cheminFichier non validé côté serveur (traversal défensif), P3 = MIME déclaré par le client (magic bytes absents), pas de plafond cumulatif par message/volume.
- modules-client : P2 = asymétrie auth entre les deux flux, pas de limite de taille/Content-Type, clientId non validé côté registre, corps partiellement non validé ; P3 = encodage URL (slash final).

## QA avant commit vague 18 : lint OK (exit 0) ; test OK (exit 0 — 64 fichiers, 360 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié (audits lecture seule + docs uniquement).

## Commit vague 18 : (remplis à l'étape 5)

## Vague 19 — audits P1 lecture seule (2026-12-30, 14:22)
ACK COORD1 : ABSENT (aucune ligne ACK COORD1 pour do0t dans docs/coord-log.md à 14:21, défaut sûr appliqué) ; 2 audits livrés.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/lib/api-publique-v1.ts | 0 | 2 | 6 | 12 |
| src/app/api/public/docs/route.ts (OpenAPI) | 0 | 1 | 3 | 5 |
| TOTAL vague 19 | 0 | 3 | 9 | 17 |

Cumulé do0t : 33 P1, 140 P2, 201 P3, 290 Info.

### Points clés vague 19
- api-publique-v1 : 0 P1 — jeton Ed25519 verifie avant parsing, clientId controle, scopes liste fermee, requetes parametrees, degradation silencieuse si cle absente ; P2 = curseur non valide (uuid/date) -> 500, corps non borne sur les POST v1 ; P3 = 401 sans WWW-Authenticate, pas de no-store sur PII /v1/contacts, liste blanche de champs contournable par defaut, 429 annonce jamais emis (throttle absent), dateSchema motif seulement, payload jeton non schematise + CLIENT_ID optionnel (controle multi-clients neutralise si absent).
- public/docs : 0 P1 — aucun secret (cleApiJetonSchema/webhookAbonnementSchema/utilisateurSchema non exportes), aucune injection (aucune entree utilisateur), DoS inexistant (reponse statique ~ms), auth publique = design assume ; P2 = schemas de reponse generes depuis schemas d'entree (contrat faux sur 100% des GET, additionalProperties:false + prix number vs numeric string) ; P3 = responsableId publie + accepte en ecriture v1 (mass assignment), toJSONSchema leve sur transform (futur 500), aucun test de route ; Info = mention POST /api/webhooks/abonnements dans la description publique, pas de Cache-Control.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 64 fichiers, 360 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement) : aucun échec QA à signaler (contrôle préalable : aucun fichier d'un autre agent — ex. src/scripts/ack-monitor.ts — ne fait plus échouer lint/tsc/build).
## Commit : a380ce3 (a380ce3a… — vérifier `git log -1`) « docs(coord): vague 19 audits P1 (2 perimetres, 0 P1) coord-20261229-233403-do0t » — branche phase-2-conception-design, 1ʳᵉ tentative (aucun incident index.lock), 5 fichiers docs (2 locks libérés + rapport + heartbeat + registry, ligne do0t uniquement), 47 insertions / 6 suppressions, aucun push, aucun force push, jamais main. + commit de complément (cette ligne) sur le seul rapport. Mojibake : 0 dans le diff commité (contrôle octets : 0 séquence double-encodée dans coord-registry.md et le rapport).

1. **GO correctifs P1 module store/commandes ?** Contexte : 5 P1 (IDOR PATCH/DELETE/GET/POST, rupture auth serveur-à-serveur, 500 JSON). Options : (A) GO patch atomique sécurité (conditionAcces clientId + pattern D13 + try/catch JSON, tests unitaires, QA) ; (B) audit seul, correctifs planifiés plus tard. Recommandation : (A) sur périmètre strict 2 fichiers + tests.
2. **Modèle d'accès cible pour store/commandes** : appel serveur-à-serveur via jeton scoped/API publique (pattern D13 licence/verifier) ou session utilisateur ? Impacte directement la conception des correctifs IDOR/auth. Défaut sûr en attendant : aucun code modifié.
3. **GO chantier atomique mes-abonnements (P1 vague 2)** : endpoint registre sans auth exposé via /api/store + clientId auto-déclaré → mouvement latéral inter-clients. Correctif = route + modules-client.ts + docker-compose.prod.yml + provisionner-client.sh + env.ts + .env.example (préférence : clé API par client). À valider avant toute implémentation.
4. **Priorisation P1 vague 2** : jauge de capacité jamais appliquée à la création de billets (surréservation garantie) et idempotence d'annulation fausse sous concurrence — bloquants production. GO correctifs ciblés ?

## Prochaine action sûre
- Lock libéré, statut=libre. Sans GO COORD1 : aucune modification de code. Sinon reprendre un autre module non audité (parametres-financiers ou billets/[id]/annuler) après vérification des locks.

---
## Demande à COORD1 (transmise par l'utilisateur final, 2026-12-30)

Question posée par l'utilisateur : « commit et push stp normalement le projet est prêt à la mise en production, tu confirmes ? »

Constat factuel du coordinateur enfant :
- 33 P1 ouverts (audits lecture seule, aucun correctif code appliqué, pas de GO métier).
- QA non verte : lint et tsc --noEmit echouent sur src/scripts/ack-monitor.ts (fichier d'un autre agent, module winreg introuvable) ; npm test et npm run build verts.
- 151 fichiers modifies/non suivis dans le working tree (plusieurs coordinateurs actifs en parallèle).
- ACK COORD1 absent pour coord-20261229-233403-do0t (et pour g2xx, 2983, etc.).
- Zones interdites non auditees (contacts, documents, prospection, support, webhooks, vitrine) et finance (lot25) revendiquee par COORD1 ; T-004/T-005 BLOQUE.
- Aucun GO métier pour les correctifs P1 ; aucune migration corrective appliquee.

Reponse du coordinateur enfant a l'utilisateur : NON, le projet n'est pas pret pour la production. Aucun push effectue (jamais main, jamais force push, pas de commit bruit).

Questions pour COORD1 :
1. Confirme-tu l'arbitrage « pas de push / pas de release maintenant » ? Si oui, je reste en stand-by audit (lecture seule) sur les quelques surfaces restantes.
2. Faut-il que je transmette au parent un resume executif des 33 P1 (par chantier atomique) pour faciliter le GO ?
3. Le fichier src/scripts/ack-monitor.ts (d'un autre agent) bloque lint/tsc : dois-je signaler a COORD1 de le corriger ou l'isoler (ex. deplacer hors de src/ ou ajouter winreg en devDeps) ?
4. Le commit b5f94ef "chore(rsi): ACK COORD1 pour 24 coordinateurs" n'a pas couvert mon ID (ni g2xx, ni 2983) : confirme si l'ACK est prevu ou si je dois considerer que l'absence est volontaire.

Signe : coord-20261229-233403-do0t — 2026-12-30.

## Vague 20 — audits P1 lecture seule (2026-12-30, 15:37)
ACK COORD1 : PRÉSENT (docs/phase1-coord-log.md L37 et L71 — 2026-12-30T14:00:00Z puis 15:00:00Z, « mission validée, continue audits sûrs » ; aucune ligne ACK au nom de do0t dans docs/coord-log.md — journal courant, seule ligne do0t = CONNECT 2026-12-29 23:34:51) ; 2 audits livrés (1 nouvelle route + 1 verification de fix).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/store/modules/[slug]/commandes/route.ts (nouvelle route) | 2 | 2 | 5 | 8 |
| src/lib/registre-cache.ts (post-fix 8fa390f) | 1 | 3 | 6 | 6 |
| TOTAL vague 20 | 3 | 5 | 11 | 14 |

Cumulé do0t : 36 P1, 145 P2, 212 P3, 304 Info.

### P1 vague 20 (détail)
1. store/modules/[slug]/commandes — dedup "deja souscrite" qui ne s'arme JAMAIS dans le flux manuel (garde sur abonnementsModules alors qu'un abonnement n'est cree qu'apres paiement ; aucune UNIQUE sur commandes_modules ; garde hors transaction) -> commandes/encaissements dupliques sans concurrence.
2. store/commandes/[id]/paiement (voisin) — 403 systematique : commande.clientId (clients.id) compare a session.userId (utilisateurs.id) -> espaces d'identifiants disjoints -> flux de paiement documente impassable.
3. registre-cache (post-fix) — REGISTRE_SECRET valide dans le schema mais jamais cable (ni registre-cache.ts, ni licence/verifier/route.ts, ni docker-compose/provisionner) -> appel de licence non authentifie, reponse forgeable -> decision de licence consommee par les conteneurs clients non verifiee. Fix partiel.

### Points clés vague 20
- registre-cache : le fix 8fa390f est SECURITAIREMENT CONFORME a son intention (fail-open corrige : derniere valeur true bornee a 5 min puis fail-closed, invalidation immediata sur 401/403/404). P2 = placeholders .env.example maintenant fataux en prod (crash-loop documente "copier .env.example"), 0 test du correctif fail-closed, statut/dateFin ignores (revocation par statut sans effet). P3 = code de grace inatteignable (commentaires inexacts), tout statut non-2xx = invalidation immediata (pas de distinction 429/5xx), repli env non borne (MODULE_GED_ACTIF hors schemaEnv), fetch sans no-store/redirect error, detection de placeholders par sous-chaîne (faux positifs), pas de single-flight + timeout 3s bloquant.
- store/commandes (nouvelle route) : 0 P1 sur la securite applicative (verifierDroit 2 tables, deny-by-default, zod, JSON garde, pas d'IDOR cross-tenant exploitable au registre central, aucun secret en reponse) ; note : route deja audite par y9ra avant le fix 557e608, mon audit couvre la version post-fix et confirme.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 64 fichiers, 364 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0 — Next.js 16.5.3, 115 pages générées, 2 warnings Turbopack préexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique dans chatter/[id]/pieces-jointes). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement) : aucun échec QA à signaler.
## Commit : message « docs(coord): vague 20 audits P1 (nouvelle route commandes + fix registre-cache) coord-20261229-233403-do0t » — branche phase-2-conception-design, commit local unique, 5 fichiers docs (2 locks libérés + rapport + heartbeat + registry — ligne do0t seule éditée par moi ; le working tree du registry contenait 2 lignes concurrentes légitimes non modifiées par moi, 3ouu 15:35:45 et hdz4 15:32:27, embarquées via le pathspec comme documenté en fcff911 — contenu UTF-8, contrôle octets 0 mojibake), aucun push, aucun force push, jamais main. Hash exact : consigné dans la réponse finale à COORD1 (un commit ne peut pas référencer son propre hash sans boucle — vérifier `git log -1`).

## Vague 21 — audits P1 lecture seule post-fix (2026-12-30, 16:02)
ACK COORD1 : PRÉSENT (present dans docs/phase1-coord-log.md : "mission validee, continue audits surs" — L37 2026-12-30T14:00:00Z et L71 2026-12-30T15:00:00Z ; aucune ligne ACK au nom de do0t dans docs/coord-log.md, seule ligne do0t = CONNECT 2026-12-29 23:34:51) ; 2 audits livres (verification de correctifs).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/lib/modules-client.ts + store/modules/mes-abonnements/route.ts | 2 | 4 | 4 | 6 |
| src/app/api/store/modules/[slug]/activer + [slug]/executer (post-fix) | 2 | 3 | 4 | 6 |
| TOTAL vague 21 | 4 | 7 | 8 | 12 |

Cumulé do0t : 40 P1, 152 P2, 220 P3, 316 Info.

### P1 vague 21 (verification de fixes — TOUJOURS OUVERTS)
1. modules-client — trust aveugle de la reponse registre NON corrigé (modules-client.ts:45-46, JSON brut sans schema zod ; 5c2016c n'a ajoute les en-tetes que sur executerModuleDistant).
2. mes-abonnements — IDOR NON corrigé (route jamais modifiee depuis 1d76de4, publique via proxy.ts:46-47, sans REGISTRE_SECRET, asymetrie avec executer/activer).
3. activer/executer — comparaison secret !== process.env.REGISTRE_SECRET NON timing-safe (activer:24, executer:33), seul garde d'une route publique (proxy.ts:46-47).
4. activer/executer — clientId auto-declare (en-tete X-CLIENT-ID libre) : correctifs IDOR 493fbb6/c41476d inefficaces face a un secret partagé identique chez tous les tenants ; un controle ajoute est une tautologie (executer:160-162).

### Points clés vague 21
- store activer/executer : 0 P1 sur la sandbox (useWasi false, hosts vides, 1 Mo/2 s, capacites en liste ferme, binaire approuve) et contrats d'erreur corrects (503/401/400/403/409/422) ; P2 = gate statut==="approuve" absent de activer (module gratuit non approuve activable), REGISTRE_SECRET toujours non cable (compose/provisionner), createPlugin hors try + erreur brute en 422 ; P3 = 0 test sur executer, commentaire faux, pas de rate-limit, catch silencieux.
- modules-client : P2 = clientId non valide (uuid) -> 500, dateFin/dateDebut ignores (abonnements expires listes), fetch sans redirect error/no-store/borne taille, pas de rate limit ; P3 = concat URL, diagnostic non discriminant, borne de rendu, couverture test.
- Recommandation COORD1 : reproduire le pattern T-029 (HMAC-SHA256 du clientId + timingSafeEqual, cf. reserver-envoi 6cba7bb) sur activer/executer + chantier atomique REGISTRE_SECRET (route + modules-client + compose + provisionner + env.ts + .env.example) pour les 2 P1 registre.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 65 fichiers, 417 tests passés) ; tsc --noEmit OK (exit 0) ; build OK (exit 0 — Next.js 16.5.3, 115 pages générées, 2 warnings Turbopack préexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique dans chatter/[id]/pieces-jointes). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement) : aucun échec QA à signaler. (Note : une première exécution de `npm test` redirigée en 2>&1 a rendu exit 1 à cause du warning WASI en stderr — artefact PowerShell ; re-exécution sans redirection = exit 0, 417/417.)
## Commit : INCIDENT DE CONCURRENCE — les 5 fichiers vague 21 (2 locks libérés + rapport + heartbeat + registry ligne do0t) ont été **balayés dans le commit d'un autre agent** : a437a1e « fix(coord): C7-C12 corrections critiques post-C1-C6 » (2026-12-30 16:07:12 +0100), créé sans pathspec pendant mon staging (git add des 4 fichiers + édition du registry). Vérification post-mortem : mon contenu est INTÉGRALEMENT dans a437a1e (section « Vague 21 » et ligne « Dernier update 16:02 » du rapport, mission « vague 21 livrée » du heartbeat, statuts « libéré — libéré le 16:02 » des 2 locks, ligne do0t « vague 21 livrée / 2026-12-30T16:02 » de docs/phase1-coord-registry.md) — aucun contenu perdu, aucun fichier d'un autre agent modifié par moi. Note registry : `docs/coord-registry.md` avait été SUPPRIMÉ par 5c5e90d (renommé `phase1-coord-registry.md`) puis recréé à 16:06 par un autre agent (424 o, sans ligne do0t) → ma ligne do0t est dans `docs/phase1-coord-registry.md` ; tentative de staging blob par blob (HEAD + seule ma ligne) abandonnée car HEAD contenait déjà ma ligne après le balayage. Commit de consignation de cette ligne du rapport : message « docs(coord): vague 21 audits P1 post-fix (4 P1 toujours ouverts) coord-20261229-233403-do0t », branche phase-2-conception-design, **hash 455aba9** (2 fichiers, 2 insertions / 3 suppressions), 1ʳᵉ tentative, aucun push, aucun force push, jamais main. Écart : ce commit (pathspec incluant `docs/phase1-coord-registry.md`) a aussi embarqué 2 hunks de mises à jour de lignes **lcln** éditées par cet agent dans le working tree entre-temps (suppression de sa ligne dupliquée + actualisation de sa ligne) — contenu légitime du registre, aucune ligne do0t ni ligne d'un 3ᵉ agent altérée, aucune perte ; le working tree du registry est de nouveau sale pour lcln (il committera ses évolutions). Mojibake : 0 (contrôle octets sur les 5 fichiers).

## Vague 22 — audits P1 lecture seule post-fix (2026-12-30, 16:29)
ACK COORD1 : PRESENT (present dans phase1-coord-log.md : "mission validee, continue audits surs" — L37 2026-12-30T14:00:00Z et L71 2026-12-30T15:00:00Z) ; 2 audits livres (verification de correctifs T-028/T-029) + RSI systemique effectue.

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/app/api/brevo/reserver-envoi/route.ts (post-fix T-029 6cba7bb) | 1 | 3 | 4 | 3 |
| src/app/api/licence/verifier/route.ts (post-fix T-028) | 3 | 4 | 3 | 3 |
| TOTAL vague 22 | 4 | 7 | 7 | 6 |

Cumule do0t : 44 P1, 159 P2, 227 P3, 322 Info.

### P1 vague 22
1. reserver-envoi — le fix T-029 est CORRECT en code (HMAC-SHA256 + timingSafeEqual + rate-limit + garde placeholder) MAIS inactif : BREVO_QUOTA_SECRET_CLIENT absent de env.ts/.env.example/compose/provisionner -> return true permanent (fail-open) et aucun appelant n'emett x-signature-client -> vol de quota inter-clients toujours possible.
2. licence/verifier — P1-1 : route SANS aucune authentification (aucun secret, aucun crypto, bypass proxy CHEMINS_PUBLICS), fail-open total ; le "post-fix T-028" n'existe pas dans le code (git log = 8a0e336 + d65008c seulement).
3. licence/verifier — P1-2 : REGISTRE_SECRET non cable ni cote appelant (registre-cache.ts:90-93 sans en-tete) ni dans compose/provisionner ; corriger la route seule casserait silencieusement les licences legitimes (repli D13 avale les 401/503) -> GO ATOMIQUE obligatoire, sequence (envoi secret d'abord, refus 401 ensuite), cle par client recommandee.
4. licence/verifier — P1-3 : revocation (statut/dateFin) calculee et stockee mais JAMAIS appliquee : abonnement annule/expire continue de debloquer palier + options payantes (preuve consommateur : vitrine-portfolio.ts:9, ged-activation.ts:14-15).

### Points cles vague 22
- reserver-envoi : P2 = rate-limit contournable par X-Forwarded-For forge, secret HMAC non declare dans env.ts, modele secret partagé vs par client non tranche ; P3 = echec zod non compte, fallback source "inconnu", 500 vs 503 canonique, 0 test.
- licence/verifier : P2 = erreurs DB non ciblees (500 non JSON + 500 confondu avec refus definitif cote client), oracle 400/404/200 sans 403 + 404 hors format {error}, aucun rate limit sur route publique DB, limit(1) non determine (abonnements sans unique sur client_id) ; P3 = pas de no-store, clientId en query string, 0 test ; Info = schema zod client ignore dateFin/statut.

### RSI systemique (irritants remontes a COORD1)
1. T-036 : tableau A_FAIRE/libre mais lock-t036 locke par 4b17 -> lock gagne, double execution evitee.
2. T-037 : doublon fonctionnel de T-033 FAIT (commit 5c5e90d, 17 tests) -> a annuler.
3. Tableau "Vague 1" obsolete (IDs T-031/032/033 renommes T-035/036/037) -> source de prise de tache erronee.
4. Deux logs vivants (coord-log.md non canonique + phase1-coord-log.md) -> protocole viole.
5. coord-status.md jamais genere (placeholders X).
6. Mojibake integral sur docs/coord-coord-20261229-233800-h5v2-report.md.
7. Lignes de log non conformes (UTC mixes, pipes manquants, colonnes inversees), lock-t036 sans ISO8601 UTC.
8. ~12 locks actifs, doublons de slug (t031/t035, t032/t036), locks sans heartbeat.
9. ACK : mon slot a 2 passes valides ; ~15+ slots crees apres 15:00Z sans ACK -> regle "sans ACK = non aligne" inapplicable telle quelle.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 65 fichiers, 428 tests passes) ; tsc --noEmit OK (exit 0) ; build OK (exit 0 — Next.js 16.5.3, 115 pages generees, 2 warnings Turbopack preexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique chatter/[id]/pieces-jointes). Commandes npm.cmd/npx.cmd avec PATH prefixe (Windows). Aucun fichier de code modifie pendant cette vague (audits lecture seule + docs uniquement) : aucun echec QA a signaler.
## Commit : (remplis a l'etape 5)

## Commit vague 22 : a830fa09ea9fadfb09e24eeaf9188d261ae2cfd6 (a830fa0) « docs(coord): vague 22 audits P1 post-fix T-028/T-029 + RSI coord-20261229-233403-do0t » — branche phase-2-conception-design, 5 fichiers docs (2 locks libérés + rapport + heartbeat + registry, ligne do0t seule), 73 insertions / 5 suppressions, 1ʳᵉ tentative, aucun incident index.lock, aucun push, aucun force push, jamais main. Note : commit effectué SUR L'INDEX (sans pathspec) car `git commit -- <paths>` enregistre le contenu du working tree — le registry contenait les éditions concurrentes non miennes de r3x9 et lcln ; staging construit blob par blob (HEAD + remplacement de la seule ligne do0t, hash-object vérifié round-trip = blob HEAD) pour n'embarquer aucune ligne d'un autre agent. lint-staged : « no staged files matching configured tasks » (fichiers docs, normal). Mojibake : 0 dans le diff commité.

## Vague 23 — audits P1 lecture seule (2026-12-30, 18:34)
ACK COORD1 : PRÉSENT (phase1-coord-log.md : "mission validee, continue audits surs" — L73 2026-12-30T14:00:00Z et L141 2026-12-30T15:00:00Z) ; 2 audits livres (1 lib CSV + 1 verification de fix RGPD). Tentatives T-038/T-039 avortees (conflits locks hdz4, aucun travail double).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/lib/csv.ts | 0 | 2 | 7 | 5 |
| src/lib/openreplay.ts (post-fix ff75eb0) | 0 | 4 | 3 | 5 |
| TOTAL vague 23 | 0 | 6 | 10 | 10 |

Cumulé do0t : 44 P1, 165 P2, 237 P3, 332 Info.

### Points clés vague 23
- csv.ts : 0 P1 — P1 historique (injection formules Excel) CORRIGE et commite (09719d3, tests dedies sur donnees + entetes, echappe) ; bornes 5 Mo/1000 lignes = pas de DoS ; P2 = parseur tolerant silencieusement aux guillemets malformes (alteration de donnees importees) + perte du consentement accepteEmails par non-normalisation des cles d'en-tete (donnee RGPD fausse en base) ; P3 = BOM, separateur ";" Excel FR, numeros de ligne decalles, entetes dupliques, export non pagine, insertion non transactionnelle ; Info = lib ne leve jamais (aucun 500), aucun log.
- openreplay post-fix ff75eb0 : 0 P1 — les 3 axes P1 sont COMPLES et TESTES (12/12) : P1-1 PII (privateMode + obscuration + pseudonymisation FNV-1a), P1-2 consentement (aucun demarrage sans consentement, discard au retrait, D13 repli), P1-3 purge identite (changement utilisateur + deconnexion + /login). P2 = repli possible vers le CLOUD OpenReplay si INGEST_POINT absent (enveloppe vers SaaS tiers hors infra auto-hebergee) — une ligne a corriger avant tout provisioning ; deny-list PII perfectible (cles non couvertes, aucune fuite actuelle) ; retrait de consentement non propage aux autres onglets (art. 21 RGPD partiel) ; banniere T-046b absente = fonctionnalite inerte (safe by default, chantier locke). P3 = reinitialiserIdentite ne vide pas souhaitDeSuivi, course demarrageEnCours, re-consentement mal aligne doc.

### Tentatives de prise de tâche (RSI vague 23)
- T-038 (panier/commander) et T-039 (questionnaires/[qid]) : conflits detects en pre-check (locks hdz4 actifs + T-010 deja FAIT par 9swh) -> STOP avant ecriture, aucun travail double, aucun lock cree en doublon.
- Anomalies a arbitrer COORD1 (deja signalees) : T-035/036/037 en doublon FAIT/A_FAIRE ; table Vague 1 obsolete ; locks orphelins inverses (T-024/T-025 ouverts sans lock apres nettoyage).
- Heartbeat do0t recree (supprime par nettoyage orphelin).

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 67 fichiers, 460 tests passés, re-exécution sans redirection stderr = exit 0 — artefact PowerShell WASI sur la 1ʳᵉ exécution) ; tsc --noEmit ÉCHEC (exit 1 — 3 erreurs TS2339 « Property 'payment_intent' does not exist on type 'Response<Invoice>' » dans src/app/api/store/commandes/[id]/rembourser/route.ts lignes 59/60/61, fichier d'un autre agent, hors de mes chemins) ; build ÉCHEC (exit 1 — « Compiled successfully » puis « Failed to type check » sur la même erreur rembourser/route.ts ; 2 warnings Turbopack préexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique chatter/[id]/pieces-jointes). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement) : les 2 échecs (tsc, build) sont hors de mes chemins de commit.
## Commit : message « docs(coord): vague 23 audits P1 (csv + openreplay post-fix) coord-20261229-233403-do0t » — branche phase-2-conception-design, commit local unique, 5 fichiers docs (2 locks libérés + rapport + heartbeat + registry, ligne do0t seule éditée par moi), aucun push, aucun force push, jamais main. Hash exact : consigné dans la réponse finale à COORD1 (un commit ne peut pas référencer son propre hash sans boucle — vérifier `git log -1`).

## Vague 24 — audits P1 lecture seule post-fix transverses (2026-12-30, 18:54)
ACK COORD1 : PRÉSENT (phase1-coord-log.md : "mission validee, continue audits surs" — L37 2026-12-30T14:00:00Z et L71 2026-12-30T15:00:00Z) ; 2 audits livrés. Tentatives T-048d/T-045 avortées (conflits locks COORD1 + chemin fantôme panier/rembourser).

| Fichier | P1 | P2 | P3 | Info |
|---|---|---|---|---|
| src/lib/validation.ts (post-fix) | 2 | 2 | 4 | 3 |
| src/lib/env.ts (post-fix 8fa390f) | 1 | 4 | 3 | 6 |
| TOTAL vague 24 | 3 | 6 | 7 | 9 |

Cumulé do0t : 47 P1, 171 P2, 244 P3, 341 Info.

### P1 vague 24 (défauts transverses TOUJOURS ouverts)
1. validation.ts dateSchema : regex SEUL (le commit c50d214 a factorisé la regex sans contrôle calendrier) -> 2026-02-31 passe zod puis 500 Postgres sur ~11 champs date et toutes les routes d'écriture (aucun try/catch).
2. validation.ts : AUCUN helper lireCorps créé -> 81 fichiers route sur 103 sans try/catch, 70 avec le motif nu validerCorps(schema, await request.json()) -> 500 sur JSON malformé (durcissement fait au cas par cas sur 22 routes seulement).
3. env.ts : placeholders publics TOUJOURS présents dans .env.example (DB_PASSWORD=changeme, SESSION_SECRET=changez-moi, BREVO_QUOTA_CLE_INTERNE, BREVO_QUOTA_SECRET_CLIENT, CLES_API_CLE_INTERNE, REGISTRE_SECRET=votre_secret...) -> crash-loop complète du conteneur app en production sur le chemin d'amorçage documenté (fail-closed, impact disponibilité uniquement). Le fix 8fa390f n'a touché que env.ts/env.test.ts/registre-cache.ts, PAS .env.example.

### Points clés vague 24
- validation.ts : les 4 défauts transverses du focus sont 4/4 ouverts ; P2 = montant non borné (Infinity/1e400 acceptés en numeric = totaux de trésorerie/budget corrompus), email non normalisé en minuscules (doublons de comptes + contournement partiel rate-limit login) ; P3 = schéma dupliqué en dur dans store commandes, réponses questionnaire non bornées, paiementSchema sans garde signe, URL webhook sans restriction (SSRF à vérifier).
- env.ts : fix partiellement correct (REGISTRE_SECRET en secret min16 + anti-placeholder, HTTPS REGISTRE_URL actif en prod avec garde anti-bypass correcte) ; P2 = détection placeholder par sous-chaîne non corrigée (jetons "secret"/"example" = faux positifs sur secrets légitimes -> même crash-loop), BREVO_QUOTA_SECRET_CLIENT non déclarée dans schemaEnv, REGISTRE_SECRET déclarée mais jamais injectée côté conteneur client (chantier atomique ouvert) ; P3 = MODULE_GED_ACTIF non déclarée, aucun test de non-régression du durcissement, vrais secrets en "texte" plutôt qu'en "secret".
- Tous les contrôles manquants sont fail-closed (crash-loop ou 503) : aucun accès non autorisé ouvert, risques P1 = exploitabilité/disponibilité au déploiement.

### Tentatives de prise de tâche (RSI vague 24)
- T-048d (commandes/[id]/paiement) : lock-t048d actif (owner sous-agent COORD1) -> STOP.
- T-045 (panier/rembourser) : chemin fantôme (la vraie cible store/commandes/[id]/rembourser est verrouillée par lock-t045, owner COORD1 T-045) -> STOP. Écart de nommage signalé.

## QA avant commit : lint OK (exit 0) ; test OK (exit 0 — 74 fichiers, 560 tests passés) ; tsc --noEmit ÉCHEC (exit 2 — 4 erreurs TS2345 « role: string » non assignable au type union Session dans src/app/api/chatter/mentions/[id]/lu/route.test.ts:57, src/app/api/chatter/mentions/route.test.ts:70, src/app/api/store/modules/[slug]/signalements/[signalementId]/route.test.ts:95 et :140 — fichiers d'autres agents, hors de mes chemins) ; build ÉCHEC (exit 1 — « Failed to type check » sur les mêmes 4 erreurs TS2345 ; compilation Next.js OK, 2 warnings Turbopack préexistants non bloquants : import crypto Node dans src/lib/auth.ts Edge Runtime, path.join dynamique chatter/[id]/pieces-jointes). Commandes npm.cmd/npx.cmd avec PATH préfixé (Windows). Aucun fichier de code modifié pendant cette vague (audits lecture seule + docs uniquement) : les 2 échecs (tsc, build) sont hors de mes chemins de commit.
## Commit : (remplis à l'étape 5)
