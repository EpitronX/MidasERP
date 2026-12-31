# Rapport — coord-20261230-004853-y9ra

## Enregistrement

- ISO création : 2026-12-30T00:55:47Z (généré à l'exécution ; ISO de référence 2026-12-30T00:48:53Z).
- `docs/coord-bootstrap.md` lu et suivi (protocole DHCP-like file-based : ID auto-attribué, claim heartbeat, ligne registre, rapport ACK, ligne CONNECT).
- ID `coord-20261230-004853-y9ra` vérifié libre (aucun heartbeat ni ligne registre existant) puis utilisé partout.
- Fichier heartbeat créé : `docs/phase1-heartbeat-coord-20261230-004853-y9ra.md` (ID, ISO, statut actif, mission, rapport, lock –).
- Ligne `CONNECT` ajoutée en fin du tableau de `docs/phase1-coord-log.md` (append octets UTF-8, fichier existant — dont ligne UTF-16 — préservé).
- Ligne ajoutée en fin du tableau de `docs/phase1-coord-registry.md` (append octets UTF-8, fichier existant préservé).
- Mission : Enregistrement + prise première tâche A_FAIRE non verrouillée (audit P1 lecture seule).
- Lock : – (aucun lock posé, aucun fichier autre que les 4 ci-dessus touché).
- Statut : EN_ATTENTE_ACK — sans `ACK COORD1`, la mission n'est pas validée.

## Questions pour COORD1

- ID non injecté par COORD1 : auto-généré (timestamp local + rand4), conforme à `docs/coord-bootstrap.md`.

## T-018 — Checklist UAT (projet, lecture seule, NON commitée)

Contexte : T-018 = "UAT (validation utilisateur finale)", P2, périmètre fichiers non explicite dans `docs/coord-tasks.md`. A_FAIRE → EN_COURS (lock `docs/lock-t018-uat.md`, owner `coord-20261230-004853-y9ra`). ACK COORD1 ABSENT au moment de la prise : la checklist est produite en lecture seule, le commit est SUSPENDU (pas de GO COORD1).

Méthode : inventaire lecture seule de `src/app` (118 pages `page.tsx`), `src/components/barre-navigation.tsx`, `src/proxy.ts` (`CHEMINS_PUBLICS`).

### A. Pages publiques sans session (à tester sans connexion)

/login · /vitrine, /vitrine/evenements, /vitrine/informations, /vitrine/[id] · /widget (seule iframe autorisée, X-Frame-Options) · /repondre/[id] · /confidentialite, /mentions-legales · /store + sous-chemins (catalogue, [slug], panier, proposer, signaler, charte) · /communaute + sous-chemins (cookie dédié `session_communaute`) · /uploads.

### B. Parcours critiques (18)

- P1 Auth : /login → POST /api/auth/login → nav ; déconnexion → /api/auth/logout → /login (jeton session HMAC 12 h, déconnexion même jeton expiré, rate-limit).
- P2 Accueil/nav : / + barre filtrée par rôle (adm/gest/mc/pil/edi/artiste), palette ⌘K, masquage des sections selon MATRICE.
- P3 Événements : /evenements liste → nouveau → [id] ; lieux/artistes en appui ; suppression `supprimerParId` (404/409).
- P4 Billets vente : /billets → nouveau → [id] ; statuts, quotas paliers.
- P5 Contrôle d'entrée : /billets/scan (caméra autorisée uniquement ici) ; refus sans droit `billets:ecriture` ; scan doublons.
- P6 Paiements : /paiements → nouveau → [id] ; rapprochement /releves-bancaires, /mouvements ; cohérence totaux.
- P7 Store public : /store → fiche → panier → paiement ; proposer/signalier/charte ; modération /modules (edi).
- P8 Modules souscrits : /modules-actifs ; dégradation propre si registre absent (D13).
- P9 Questionnaire public : création/publiation /questionnaires → /repondre/[id] sans session → POST réponse → statistiques ; refus si non publié ou `accesPublic=false`.
- P10 Vitrine : pages publiques + édition via /parametres-vitrine et /pages-publiques ; contenu échappé (`texte-riche`).
- P11 Widget : /widget intégration site client.
- P12 Paramètres : /parametres-financiers, /parametres-vitrine, /parametres-api (+nouvelle, seulement si CLIENT_ID), /parametres-prospection.
- P13 Utilisateurs : /utilisateurs CRUD ; refus 403 MATRICE ; rôle editeur non assignable via l'UI.
- P14 Espace artiste : /mes-evenements, /mes-paiements, /mes-documents ; aucun hors scopage (jointure `artiste_id`).
- P15 Pilotage : /pilotage en pil ; lecture seule (écriture refusée).
- P16 Support/SAV : /support (conteneur client) vs /sav (registre) ; mêmes droits tickets.
- P17 Communauté : /communaute connexion/inscription/contributions/moderation ; cookie distinct.
- P18 Pages légales : /confidentialite, /mentions-legales lisibles sans connexion.

### C. Rôles à croiser

administrateur, gestionnaire, mc, artiste, pilotage (lecture seule), editeur (non assignable UI). Test systématique : un rôle sans droit MATRICE → section masquée + 401/403 sur API.

### D. Écarts / anomalies relevés

- /store et /communaute publics au proxy mais absents de la consigne T-018 (à confirmer).
- T-015 : 2 locks dupliqués (`docs/lock-t015-migration-donnees.md` et `docs/lock-T-015.md`), owners placeholders, dates incohérentes.
- T-016/T-017 se chevauchent sur `vitest.config.*` / `package.json`.
- 118 pages mais aucune trace de couverture UAT automatisée existante.

## Questions pour COORD1

1. ACK COORD1 absent pour `coord-20261230-004853-y9ra` (vérifié : 0 occurrence dans `docs/phase1-coord-log.md`) → mission non validée ; poursuite sur tâche sûre (lecture seule). Recommandation : poster la ligne ACK dans le log. Impact : sans ACK, aucun commit.
2. ID non injecté par COORD1 → auto-généré `coord-20261230-004853-y9ra` (procédure `docs/coord-bootstrap.md`). Impact : identité potentiellement non reconnue par COORD1.
3. T-018 sans périmètre fichiers explicite (règle 1 tâche = périmètre). Options : (a) confirmer périmètre `docs/*uat*` uniquement, (b) étendre à une page pilote, (c) annuler/repréciser la tâche. Recommandation : (a). Impact : sans confirmation, commit suspendu.
4. Anomalies locks T-015 (dupliqués, placeholders) et chevauchement T-016/T-017 sur `vitest.config`/`package.json`. Recommandation : COORD1 déduplique et tranche le owner. Impact : risque de 2 agents sur le même fichier.
5. Exécution du commit de la checklist UAT (QA séquentielle lint→test→tsc→build puis commit atomique sur `phase-2-conception-28`) : en attente GO. Impact : la checklist reste non versionnée.
6. 0 tâche A_FAIRE non verrouillée restante dans docs/coord-tasks.md → demander attribution d'une tâche (ou GO pour audit P1 lecture seule sur fichier non verrouillé ni en zone interdite). Recommandation : COORD1 attribue explicitement. Impact : sans attribution, je reste en attente sans produire.

## T-018 — Prise refusée (course)

- Chronologie (ISO réel d'exécution) : lock `docs/lock-t018-uat.md` posé par `coord-20261230-004816-k7f2` à **00:55:31Z**, soit **avant** mon ISO de démarrage **00:56:00Z** ; la course a donc été perdue.
- Issue : T-018 est passée à **FAIT** par `coord-20261230-004816-k7f2` (commit **e94524d**) ; lock `docs/lock-t018-uat.md` actif côté k7f2.
- Mon thread `coord-20261230-004853-y9ra` : **0 fichier modifié** en dehors des 4 fichiers de coordination autorisés (refus documenté, aucun lock posé, lock –).
- État résultant : aucune tâche `A_FAIRE` non verrouillée ne reste dans `docs/coord-tasks.md` → je reste en attente d'attribution (voir question 6 ci-dessus).
- ACK COORD1 pour `y9ra` dans `docs/phase1-coord-log.md` : **NON** (vérifié par lecture : seule la ligne `CONNECT` à la ligne 29 existe, aucune ligne ACK contenant `y9ra`).

## Audit P1 — src/app/api/pages-publiques/upload/route.ts

- **Cible** : `src/app/api/pages-publiques/upload/route.ts` (62 lignes, lues en entier).
- **Périmètre** : lecture seule de la cible + lectures recoupes hors périmètre d'écriture (`src/lib/autorisation.ts`, `src/lib/env.ts`, `src/instrumentation.ts`, `src/lib/pages-publiques-quota.ts`, `src/lib/texte-riche.ts`, `src/components/selecteur-photos.tsx`, `next.config.ts`, `src/app/api/pages-publiques/route.ts` pour le quota voisin) + lock `docs/lock-audit-pages-publiques-upload.md` + présent append. Aucun autre fichier touché.
- **Méthode** : lecture intégrale de la cible, greps de recoupement (magic bytes / rate-limit / purge `uploads` / `PAGES_PUBLIQUES_MAX_MO`).
- **État** : lecture seule, aucun code modifié, commit suspendu (ACK/GO absents).

### Constats

**P1-1 — Corps intégralement reçu avant tout contrôle de taille, aucun rate-limit (l.31, l.47, l.58)**
- **Enjeu** : la seule limite de taille s'applique *après* réception et mise en mémoire complète du corps ; pas de contrôle `Content-Length` préalable, pas de limite de débit sur la route ⇒ une session `gestionnaire`/`administrateur` peut saturer mémoire et disque du conteneur (indisponibilité du client).
- **Preuve** : `const formulaire = await request.formData();` (l.31) puis `if (fichier.size > maxOctets)` (l.47) ; re-copie `Buffer.from(await fichier.arrayBuffer())` (l.58) ; grep `rateLimit|rate-limit` dans `src/` : aucune occurrence sur cette route (seul `src/scripts/ack-monitor.ts`, sans rapport).
- **Recommandation** : vérifier `Content-Length` avant parsing (400 si `> maxOctets` + marge) ou parser en streaming avec plafond ; ajouter un limiteur de débit par session sur cette route.

**P1-2 — Aucun quota, aucun compteur, aucun lien à une page : écriture orpheline illimitée dans `public/uploads` (l.31-32, l.54-59)**
- **Enjeu** : l'écriture n'est rattachée à aucune page ni table ; les fichiers sont servis en statique (`/uploads/...`) ; un utilisateur avec droit `ecriture` peut écrire un nombre illimité de fichiers, et un upload non suivi d'enregistrement de page reste orphelin à vie ⇒ disque du conteneur remplissable, aucun plafond.
- **Preuve** : `const fichier = formulaire.get("fichier");` (l.32) — seul champ lu, aucun `pageId`, aucun appel `db` dans la route ; le quota du voisin ne s'applique qu'à l'enregistrement de la page sur les `photoUrls` déjà accumulées (`src/app/api/pages-publiques/route.ts` l.49-60, `evaluerPlafondPhotos`) ; `src/components/selecteur-photos.tsx` l.25-42 boucle N fichiers en N requêtes ; le purgeur hebdomadaire `src/scripts/purger-donnees-temporaires.ts` couvre exports temporaires, stockage documents et logs (l.13-20) mais **pas** `public/uploads` (grep `uploads` : 0 occurrence).
- **Recommandation** : plafond d'octets/fichiers (compteur DB ou calculé sur `readdir`) par conteneur, et/ou garbage-collection des `/uploads` non référencés par `pagesPubliques.photoUrls` dans le purgeur ; idéalement réserver l'écriture à l'enregistrement de la page.

**P2-1 — `tailleMaxOctets()` : `Number(env)` sans garde ⇒ fail-open local confirmé, neutralisé en pratique par la garde de démarrage (l.10-14, l.46-47)**
- **Enjeu** : valeur malformée ⇒ `mo = NaN` ⇒ `maxOctets = NaN` ⇒ `fichier.size > NaN` toujours `false` ⇒ limite de taille désactivée (fail-open).
- **Preuve** : `const mo = valeur ? Number(valeur) : 1;` (l.12) sans `Number.isFinite` ; comparaison l.47.
- **Verdict piste (a) : partiellement infirmée** — un garde-fou amont existe et est bien enregistré : `PAGES_PUBLIQUES_MAX_MO: entierPositif` (regex `^\d+$`) dans `src/lib/env.ts` l.48, appliqué par `verifierEnvAuDemarrage()` (`src/instrumentation.ts` l.12) qui lève `ErreurConfiguration` au démarrage (env.ts l.129-138) ; en fonctionnement normal le `NaN` est donc inaccessible. Risques résiduels : instrumentation sautée/absente ⇒ retour au fail-open ; `0`/négatif (si contour) ⇒ fail-closed silencieux (tous les uploads refusés).
- **Recommandation** : garde locale défensive `Number.isFinite(mo) && mo > 0` sinon repli sur le défaut `1` (supprime le fail-open même si la garde amont échoue).

**P2-2 — `await request.formData()` hors try/catch : 500 au lieu de 400 (l.31)**
- **Enjeu** : corps non-multipart ou `Content-Type` inattendu ⇒ exception propagée ⇒ 500 Next brut au lieu d'une 400 `{ error }` conforme à la convention API (AGENTS.md).
- **Preuve** : l.31 sans protection ; aucun mot-clé `try` dans les 62 lignes de la route.
- **Recommandation** : `try/catch` autour du parsing → `NextResponse.json({ error: "Corps invalide" }, { status: 400 })`.

**P2-3 — Validation du contenu par la seule carte MIME déclarée, sans vérification d'en-tête réel (l.38-44)**
- **Enjeu** : `fichier.type` provient de l'en-tête de partie envoyé par le client ; un fichier quelconque déclaré `image/png` est accepté et stocké (aucune re-vérification de signature).
- **Preuve** : `const extension = EXTENSIONS_PAR_MIME[fichier.type];` (l.38) ; aucun `subarray(0, N)` dans la route ; le standard interne existe ailleurs : `src/app/api/modules/[id]/wasm/route.ts` l.60 (`ENTETE_WASM`).
- **Impact mitigé** : extension forcée côté serveur (l.15-20, l.54), jamais `.svg`/`.html`, nom UUID ; `X-Content-Type-Options: nosniff` couvre `/uploads` (`next.config.ts` l.13, source `/:path*`) ⇒ XSS improbable ; risques résiduels : intégrité du contenu servi, bombes de décompression, contenus non-image.
- **Recommandation** : vérifier les signatures avant écriture (FFD8FF JPEG, 89504E47 PNG, `RIFF….WEBP`, GIF87a/89a).

**P3-1 — Taille 0 acceptée (l.47)** : condition stricte `fichier.size > maxOctets` ⇒ un fichier vide est écrit et renvoie 201. **Recommandation** : refuser `fichier.size === 0` (400).

**P3-2 — Échecs I/O sans corps JSON structuré (l.55-59)** : `mkdir`/`writeFile` non enveloppés ⇒ 500 sans `{ error }` ; acceptable (vraie erreur serveur) mais incohérent avec la 400 JSON de la route. **Recommandation** : `catch` → 500 `{ error: "Écriture impossible" }`.

**P3-3 — Voisin `src/app/api/pages-publiques/route.ts` (l.14-27, lecture seule)** : mêmes `Number(env)` sans garde ; `PLAFOND_PAGES_PUBLIQUES` malformé ⇒ `NaN` ⇒ `nombreActuel >= plafond` toujours `false` ⇒ **plafond de pages fail-open** (`src/lib/pages-publiques-quota.ts` l.14) ; `PAGES_PUBLIQUES_MAX_PHOTOS` `NaN` ⇒ `nombreDemande <= NaN` toujours `false` ⇒ **fail-closed total** (l.30). La garde `env.ts` amortit les deux. **Recommandation** : helper partagé `entierEnv(nom, defaut)` avec défaut sûr, aligné sur la règle « dégradation propre » du dépôt.

### Pistes demandées — verdicts

- (a) `tailleMaxOctets()` fail-open : **confirmée au code, partiellement infirmée en pratique** (garde de démarrage `env.ts` l.48 + `instrumentation.ts` l.12) → P2.
- (b) `formData()` hors try/catch ⇒ 500 : **confirmée** (l.31, aucun `try`) → P2.
- (c) quota absent + lien page absent ⇒ écriture orpheline illimitée : **confirmée** (l.31-32/54-59, voisin quota seulement à l'enregistrement, purgeur hors `/uploads`) → P1.
- (d) validation par seule MIME déclarée, pas de magic bytes : **confirmée** (l.38-44) → P2.
- (e) droits et autres fail-open : **infirmée sur les droits** — `verifierDroit(request, "pagesPubliques", "ecriture")` l.28-29 *avant* le parsing, MATRICE `administrateur`+`gestionnaire` seulement (`src/lib/autorisation.ts` l.127-130), deny-by-default (l.278 `?? false`), 401/403 (l.294/298) ; extension/nom/chemin/overwrite **sains** (UUID serveur l.54, `fichier.name` jamais lu, 4 extensions image bornées l.15-20) ; reste : taille nulle acceptée (P3-1).

### Synthèse chiffrée

- 62 lignes lues sur 62 (cible) ; **8 constats : 2 P1, 3 P2, 3 P3**.
- Pistes : 1 infirmée (e), 1 partiellement infirmée (a), 3 confirmées (b, c, d).
- Fichiers de code modifiés : **0** ; fichiers écrits par ce thread : lock (étape 1) + présent append.
- Lecture seule, aucun code modifié, commit suspendu (ACK/GO absents).

## Audit P1 — src/app/api/modules/[id]/wasm/route.ts

- **Cible** : `src/app/api/modules/[id]/wasm/route.ts` (76 lignes, commit `5653b46`) — dépôt d'un binaire WASM par l'administrateur, ensuite exécuté par le sandbox (`src/lib/modules-sandbox.ts`).
- **Périmètre** : lecture seule sur la cible + lecture ponctuelle de `src/lib/modules-sandbox.ts`, `src/lib/autorisation.ts`, `src/db/schema.ts`, `src/app/api/documents/route.ts`, `src/app/api/modules/[id]/executer/route.ts` (références internes) ; lock `docs/lock-audit-modules-wasm.md` ; présent append. Voisin `src/app/api/pages-publiques/route.ts` ouvert en lecture mais non décisif (il ne parse pas lui-même le `formData`, il délègue à `/upload`).
- **Gate RAM** : 7 899 572 KB libres (seuil 1 300 000 KB) → OK. **Préconditions** : aucun lock actif citant `wasm` (grep 0), `git status --porcelain` sur la cible vide, fichier tracké (`git ls-files` OK), non cité comme audité avec verdict approfondi dans `docs/coord-tasks.md` (grep 0).

### Constats

**P2-1 — (piste a, CONFIRMÉE) `id` de module non validé : non-UUID ⇒ 500 Postgres au lieu de 404/409 (l.31, l.33-38)**
- **Enjeu** : `const { id } = await params;` (l.31) n'est passé à aucun schéma zod ; l.36 `eq(modulesVersions.moduleId, id)` sur une colonne `uuid` (`src/db/schema.ts` l.323) ⇒ Postgres lève `22P02 invalid input syntax for type uuid`, requête `select` hors `try` (l.33-38) ⇒ 500 Next brut, hors convention API `{ error }`.
- **Preuve** : aucun import `z` dans le fichier ; même défaut sur la jumelle `src/app/api/modules/[id]/executer/route.ts` l.28/48 → défaut **systémique** de la famille `modules/[id]/*` ; déjà signalé (non corrigé) dans `docs/routes-zod-manquants.md` l.21.
- **Portée** : gate `verifierDroit` en amont (l.28-29) ⇒ exploitable uniquement par un authentifié avec droit `ecriture` sur `modules` (admin). Pas de fuite de données ⇒ **P2**, pas P1.
- **Recommandation** : `z.string().uuid()` sur `params.id` (ou helper partagé `validerUuidParams`) → 404/400 propre, appliqué aux 4 routes `modules/[id]/*`.

**P2-2 — (piste b, CONFIRMÉE) `await request.formData()` hors try/catch : 500 au lieu de 400 (l.47)**
- **Enjeu** : corps non-multipart, `Content-Type` absent ou frontière cassée ⇒ exception propagée ⇒ 500 au lieu d'une 400 `{ error }` conforme à la convention AGENTS.md.
- **Preuve** : l.47 sans protection ; aucun mot-clé `try` dans les 76 lignes. **Le standard interne existe déjà** : `src/app/api/documents/route.ts` l.110-118 enveloppe exactement ce `formData()` → 400 `Corps multipart invalide` ; la jumelle `executer/route.ts` l.31-35 fait pareil pour `request.json()`.
- **Recommandation** : copier le pattern `documents` (try/catch → 400).

**P2-3 — (piste c, CONFIRMÉE en sens unique) Écriture disque puis `update` DB sans compensation ⇒ fichier orphelin (l.66-73)**
- **Enjeu** : `writeFile` (l.67) puis `db.update` (l.69-73) non transactionnels et sans rollback disque : si l'`update` échoue (connexion, contrainte), le binaire reste sur le volume **sans jamais être référencé** ⇒ espace perdu, invisible pour toute purge future (rien ne sait qu'il existe).
- **Sens inversé INFIRMÉ** : `wasmChemin` ne peut pas pointer vers un fichier absent dans le flux nominal — le fichier est écrit **avant** l'update (l.67 < l.69) et le nom est un UUID unique (l.65, jamais de réécriture d'un chemin existant) ⇒ pas de « pointeur vers fichier manquant » sauf restauration de base ou purge manuelle du volume.
- **Preuve du standard** : `src/app/api/documents/route.ts` l.191-226 fait la compensation explicite (`await supprimerDocument(nomFichier).catch(() => {})` en cas d'échec d'insert, l.210 et l.221), et son commentaire l.98 nomme ce risque (« intermédiaire où un fichier existerait sans ligne `documents` »).
- **Recommandation** : try/catch autour de l'`update` + `unlink` du fichier écrit en cas d'échec (ou écriture d'abord sous nom temporaire puis `rename` après update réussi).

**P2-4 — (piste d, CONFIRMÉE) Anciens binaires jamais purgés : accumulation non bornée sur le volume (l.19-23, l.65, l.71)**
- **Enjeu** : chaque dépôt crée `${randomUUID()}.wasm` (l.65) et l'update **repointe** `wasmChemin` (l.71) : l'ancien fichier n'est **jamais supprimé** ⇒ croissance du volume `wasm_modules_data` (monté rw sur `app`, `docker-compose.yml` l.93) à chaque « correctif après signalement ».
- **Preuve** : grep `unlink(` dans `src/` → 0 occurrence liée aux WASM ; `src/scripts/purger-donnees-temporaires.ts` ne couvre ni `wasm-modules` ni `/uploads` ; le commentaire l.19-23 (« Remplace le binaire existant pour la même version approuvée ») est **trompeur** : il ne remplace que la référence DB, pas le fichier.
- **Portée** : écriture réservée à l'admin (`MATRICE` `modules` → `administrateur` seul, `src/lib/autorisation.ts` l.182-184) ⇒ **P2** (pas de remplissage par un rôle inférieur), mais zéro plafond, zéro compteur, zéro GC.
- **Recommandation** : après update réussi, `unlink` de l'ancien `chemin` (le select l.33-38 peut déjà renvoyer `wasmChemin` avant update) ; corriger le commentaire ; éventuellement plafond d'octets par version.

**P2-5 — (piste e, CONFIRMÉE) SHA-256 calculé et stocké mais jamais vérifié : contrôle d'intégrité mort (l.64, l.71)**
- **Enjeu** : `createHash("sha256")` (l.64) → `wasmHacheSha256` (l.71) mais aucune lecture de ce champ ⇒ altération du fichier entre le dépôt et l'exécution serait indétectable.
- **Preuve (grep `wasmHacheSha256` dans `src/`)** : 2 occurrences seulement — `src/db/schema.ts` l.343 (définition) et cette route l.71 (écriture). **Jamais lu** : les deux portes d'exécution font `readFile(version.wasmChemin)` sans re-hachage (`src/app/api/modules/[id]/executer/route.ts` l.59 ; `src/app/api/store/modules/[slug]/executer/route.ts` l.158).
- **Hors périmètre, lu en lecture** : `src/lib/modules-sandbox.ts` reçoit `wasmBytes` (l.49-63) et ne contient **aucun** `createHash`/vérification de hache — le sandbox se limite à `useWasi: false`, `allowedHosts: []`, `allowedPaths: {}`, `maxPages: 16`, `timeoutMs: 2000` (l.64-70), ce qui isole l'exécution mais ne valide pas l'intégrité du binaire.
- **Portée** : volume non exposé en statique + dépôt admin-only ⇒ **P2** (contrat non tenu + détection d'intrusion/erreur de volume impossible).
- **Recommandation** : avant chaque exécution, re-hasher le contenu lu et comparer à `wasmHacheSha256` (409/422 en cas d'écart) — sinon retirer la colonne plutôt que la laisser en faux.

**P3-1 — Chemin absolu stocké en base (l.17, l.71)** : `DOSSIER_WASM = path.join(process.cwd(), "wasm-modules")` → `wasm_chemin` = `/app/wasm-modules/<uuid>.wasm` en prod (`Dockerfile` WORKDIR `/app` + `docker-compose.yml` l.93) mais `<racine repo>/wasm-modules` en dev ⇒ colonne cassée si la même base est lue depuis un autre environnement. Contraste : `documents` stocke un nom relatif (`cheminFichier: nomFichier`, `documents/route.ts` l.203). **Recommandation** : persister le nom de fichier seul et résoudre via un helper partagé au moment de la lecture. (Note doc : `AGENTS.md`/`CLAUDE.md`/ADR 0007 disent `wasm_modules_data → /wasm-modules` alors que le code et compose utilisent `/app/wasm-modules` — incohérence de documentation à corriger.)

**P3-2 — Corps entier bufferisé avant tout contrôle de taille (l.47 vs l.52)** : `formData()` met le corps en mémoire **puis** `fichier.size > 10 Mo` est testé ⇒ plafond de 10 Mo non opposable au transport ; aucun contrôle `Content-Length`, aucun rate-limit (`src/lib/limiteur.ts` existe : `estLimite`/`enregistrerEchec` l.23/28, non branché ici). Atténuant : `verifierDroit` est antérieur (l.28-29) ⇒ seul un admin peut envoyer un corps géant. **Recommandation** : rejeter sur `Content-Length > maxOctets + marge` avant parsing.

**P3-3 — Aucune trace d'audit d'un dépôt de binaire exécutable (global)** : infra d'audit disponible (`src/lib/audit.ts`, `src/db/schema-audit.ts`) mais jamais appelée ici : ni auteur, ni horodatage, ni hache journalisée pour une opération sensible (dépôt d'un binaire ensuite exécuté en sandbox). **Recommandation** : ligne d'audit `{ versionId, hache, acteur }` au 201.

**P3-4 — Réponse 201 = ligne DB complète + cas `returning()` vide (l.69-75)** : `.returning()` sans colonnes projetées renvoie tous les champs de `modulesVersions` (chemins internes, `cheminPackage`) ; si la ligne disparaît entre le select (l.33) et l'update (l.69) — TOCTOU — `mis_a_jour` est `undefined` ⇒ 201 avec corps vide, et le statut de la version n'est **pas re-vérifié** au moment de l'écriture (une version suspendue entre-temps recevrait quand même un binaire). **Recommandation** : colonnes projetées minimales, re-`where(statut, "approuve")` dans l'update, 409 si `returning()` vide.

**P3-5 — Aucun test (global)** : grep `wasm|WASM` dans `src/**/*.test.ts` → **0** ; toute la logique (entête magique, plafond, résolution de chemin) est enfouie dans la route non testable telle quelle. **Recommandation** : extraire `validerBinaireWasm(octets)` (et le plafond) dans `src/lib/` et le tester — conformément au pattern de test attendu par AGENTS.md.

### Pistes demandées — verdicts

- (a) `id` non validé (pas de zod) ⇒ `eq(moduleId, id)` non-UUID ⇒ 500 : **CONFIRMÉE au code** (l.31/36, colonne `uuid` schema l.323, `select` hors try) → **P2-1**.
- (b) `await request.formData()` hors try/catch ⇒ 500 au lieu de 400 : **CONFIRMÉE** (l.47, aucun `try` dans les 76 lignes) → **P2-2**.
- (c) écriture disque + `update` non transactionnels ⇒ fichier orphelin / `wasmChemin` orphelin : **confirmée pour le fichier orphelin** (l.66-73, sans compensation) ; **infirmée pour « `wasmChemin` pointant un fichier manquant »** dans le flux nominal (écriture antérieure à l'update, nom UUID unique) → **P2-3**.
- (d) ancien binaire jamais purgé (accumulation) : **CONFIRMÉE** (l.65/71, aucun `unlink` WASM, purgeur hors sujet, commentaire l.19-23 trompeur) → **P2-4**.
- (e) hash SHA-256 : calculé/stocké oui (l.64/71), **vérifié à l'exécution NON** (jamais lu : 2 occurrences dans tout `src/` ; les deux routes d'exécution lisent le fichier brut) ; `src/lib/modules-sandbox.ts` (lecture seule ponctuelle) ne fait aucune vérification de hache → **CONFIRMÉE** → **P2-5**.
- (f) droits et autres fail-open : **INFIRMÉE sur les droits** — `verifierDroit(request, "modules", "ecriture")` l.28-29 **avant** tout parsing (l.47), MATRICE `modules` = `administrateur` uniquement (`src/lib/autorisation.ts` l.182-184), deny-by-default (401/403). **Infirmés aussi** : extension/nom client (`fichier.name` **jamais lu**, nom serveur UUID l.65 ⇒ pas de traversal ni de clobbering), nombre de fichiers (`formulaire.get("fichier")` l.48 ne lit qu'un champ, les extras sont ignorés), taille du fichier (10 Mo l.13/52-57, entête magique `\0asm` l.11-12/60-62 = standard interne). **Reste ouvert** : plafond du corps avant parsing (**P3-2**), plafond du nombre de requêtes (**P3-3**), TOCTOU statut (**P3-4**).

### Synthèse chiffrée

- 76 lignes lues sur 76 (cible) ; **10 constats : 0 P1, 5 P2, 5 P3**.
- Pistes : **4 confirmées** (a, b, d, e), **1 confirmée partiellement / partiellement infirmée** (c), **1 infirmée** (f).
- Le route est **globalement sain côté sécurité applicative** : gate RBAC antérieur au parsing, MATRICE admin-only, contenu validé par entête magique, nom de fichier serveur, stockage hors `public/`, exécution sandboxée (`useWasi: false`, mémoire 1 Mo, 2 s) — les 5 P2 sont des défauts de **robustesse, d'intégrité et de lifecycle** (500 non maîtrisés, fichiers orphelins, contrôle de hache mort), pas des vecteurs d'élévation.
- Fichiers de code modifiés : **0** ; fichiers écrits par ce thread : lock `docs/lock-audit-modules-wasm.md` (étape 2) + présent append.
- Lecture seule, aucun code modifié, commit suspendu (ACK/GO absents).

## Audit P1 — src/app/api/store/modules/[slug]/commandes/route.ts

- **Cible** : `src/app/api/store/modules/[slug]/commandes/route.ts` (186 lignes, commit `084fd92`) — suivi (GET) et création manuelle (POST) des commandes d'un module du store identifié par son slug, registre central (tables de `src/db/schema.ts`), console admin/gestionnaire.
- **Périmètre** : lecture seule sur la cible + lectures ponctuelles de `src/lib/ecriture-auditee.ts`, `src/lib/autorisation.ts`, `src/lib/validation.ts`, `src/db/schema.ts`, `drizzle/0017_ajoute_store_modules.sql` et des voisins `src/app/api/store/commandes/[id]/paiement/route.ts` (cité par la piste ②), `src/app/api/store/commandes/[id]/route.ts`, `src/app/api/stripe/webhook/route.ts`, `src/app/api/auth/login/route.ts`, `src/lib/communaute-auth.ts`, `src/app/api/store/modules/[slug]/activer/route.ts` (repérage uniquement) ; lock `docs/lock-audit-store-commandes-route.md` ; présent append.
- **Gate RAM** : 4 769 104 KB libres (seuil 1 300 000 KB) → OK. **Préconditions** : `git status --porcelain` sur la cible vide ; aucun lock actif ne mentionne le chemin (seul voisin `docs/lock-audit-modules-signalements.md`, statut **libéré**, cible `signalements`) ; fichier tracké (`git ls-files` OK) et existant ; non cité comme audité dans `docs/coord-tasks.md` (seule mention T-014 = `revue/route.ts` + `signalements/[signalementId]/route.ts`).

### Constats

**P1-1 — (piste ①, CONFIRMÉE et aggravée : duplicable même sans concurrence) Garde « déjà souscrit » sur le mauvais artefact + TOCTOU (l.148-164 vs l.169-183)**
- **Enjeu** : la seule déduplication est un select sur `abonnementsModules.actif` (l.148-158). Or un abonnement n'est créé qu'à la confirmation Stripe (`src/app/api/stripe/webhook/route.ts` l.58-76, `onConflictDoUpdate` l.67-75) ou à l'activation d'un module gratuit (`src/app/api/store/modules/[slug]/activer/route.ts` l.124) — jamais au moment de la commande : deux POST **successifs** pour le même (clientId, moduleId) passent tous les deux (le 1er crée une commande `en_attente` sans abonnement, le 2e n'en voit aucun). Pas besoin de concurrence : un double-clic ou un retry réseau duplique ; en concurrence, la fenêtre TOCTOU l.148→l.183 est béante (aucune transaction ne couvre garde + inserts, `creerAvecAudit` l.169-177 ouvre sa propre transaction sans re-vérifier, `src/lib/ecriture-auditee.ts` l.40-52).
- **Preuve d'absence de garde** : aucun select sur `commandesModules` dans le POST ; aucune contrainte UNIQUE sur `commandes_modules`/`lignes_commande_modules` dans les migrations (seule `abonnements_modules(client_id, module_id)` l'est, `drizzle/0017_ajoute_store_modules.sql` l.13).
- **Impact** : commandes dupliquées `en_attente`, marquables `payee` via le PATCH voisin (cf. P1-2) ⇒ encaissements dupliqués enregistrés pour le même (client, module) ; côté Stripe, D5 « un identifiant par commande » (`src/db/schema.ts` l.376-380) fait de deux commandes deux abonnements facturés alors que la table abonnements masque le doublon (`onConflictDoUpdate`). Le 409 l.159-163 (« Ce client a déjà ce module souscrit ») prouve l'intention de déduplication mais vise le mauvais artefact ; dans le flux manuel il ne s'arme **jamais** (cf. P1-2).
- **Recommandation** : re-check dans la même transaction que la création — verrou sur la ligne module (`SELECT ... FOR UPDATE`) ou unicité partielle SQL `UNIQUE (client_id, module_id) WHERE statut IN ('en_attente','payee')` sur les commandes, ou détection de commande en attente existante avant l'insert.

**P1-2 — (VOISIN hors cible, découvert en vérifiant la piste ②) `/api/store/commandes/[id]/paiement` inopérant pour tout appelant : espaces d'identifiants disjoints ⇒ 403 systématique — le flux manuel annoncé par la cible (l.86-89) est une impasse**
- **Extrait** : `commande.clientId !== session.userId` (voisin l.51-56).
- **Enjeu** : `commandesModules.clientId` référence `clients.id` (`src/db/schema.ts` l.369-371) et la table `clients` (l.58-65) n'a **aucun champ d'authentification** (aucun login client n'existe) ; or `session.userId` est toujours un `utilisateurs.id` (`src/app/api/auth/login/route.ts` l.75) ou un `contributeurs.id` (`src/lib/communaute-auth.ts` l.16). L'égalité entre deux espaces d'UUID disjoints n'arrive jamais ⇒ 403 pour tous, y compris l'admin/gestionnaire qui vient de créer la commande via la cible. Une commande manuelle ne peut donc jamais être marquée payée par cette route : `payeeLe` jamais posé, **abonnement jamais créé dans le flux manuel** ⇒ la garde de P1-1 ne s'arme jamais dans ce flux, doublons en série illimités.
- **Contournement présent** : `PATCH /api/store/commandes/[id]` (voisin l.16-18 + l.105-109) passe toute commande à `payee` sans check de propriété — mais sans `payeeLe`, sans création d'abonnement, avec retour `payee`→`en_attente` possible : les trois voies vers « payee » (paiement, PATCH, webhook) font trois choses différentes.
- **Recommandation** (arbitrage COORD1, hors cible) : retirer ce check ou le comparer au bon espace d'identifiants, et unifier la transition « payee » (statut + `payeeLe` + abonnement + audit) dans un helper partagé ; suggère un audit dédié de la famille `/api/store/commandes/**`.

**P2-1 — (piste ②, CONFIRMÉE) Insert de la ligne l.179-183 hors transaction : le commentaire l.166-168 (« ensemble ou pas du tout ») n'est tenu que pour commande + audit, pas pour la ligne**
- **Enjeu** : `creerAvecAudit` commet (commande + journal d'audit), puis `db.insert(lignesCommandeModules)` s'exécute comme statement autonome : tout échec à ce stade (erreur transitoire, perte de connexion, crash) laisse une **commande orpheline sans ligne**.
- **Conséquences** : invisible dans le GET de suivi (innerJoin l.75-79 ⇒ la commande disparaît du suivi console alors qu'elle existe et reste payable) ; consommable via le PATCH voisin (l.105-109, sans vérifier les lignes) ; le webhook Stripe (l.50-56) paierait sans créer d'abonnement (boucle sur lignes vides) ni revenu auteur ; l'insert de ligne n'est pas journalisé (cf. P3-2).
- **Recommandation** : insérer la ligne dans la même transaction (étendre `creerAvecAudit` à des écritures additionnelles via `tx`, ou transaction manuelle commande + ligne + audit) — le commentaire l.166-168 deviendrait exact.

**P2-2 — (piste ③, CONFIRMÉE) GET sans pagination : réponse non bornée (l.63-83)**
- **Enjeu** : select lignes⋈commandes filtré par module (`clientId` optionnel), `orderBy createdAt desc`, **aucun `limit`/offset/curseur** ⇒ un module vendu N fois renvoie N lignes d'un coup : charge utile et coût non bornés, dégradation silencieuse de la console sur les modules populaires. Rôles admin/gestionnaire/pilotage uniquement (MATRICE l.85-89) ⇒ **P2** (robustesse, pas d'exposition publique), cohérent avec le précédent « accumulation non bornée » (audit WASM, P2-4).
- **Recommandation** : pagination standard (curseur `createdAt` ou limit/offset).

**P3-1 — (piste ④, CONFIRMÉE) POST sans idempotence (l.91-185)**
- Aucun jeton d'idempotence, aucun `Idempotency-Key`, aucune détection de commande en attente existante (lié à P1-1) : tout retry (timeout client, double-clic, proxy) crée une nouvelle commande sans qu'aucun mécanisme ne le détecte. **Recommandation** : jeton d'idempotence ou unicité partielle SQL (cf. P1-1) — le retry devient sûr.

**P3-2 — Insert de ligne non audité (l.179-183)**
- La création de `lignes_commande_modules` ne passe par aucun helper audité (contrairement à la commande via `creerAvecAudit`, et au pattern `modifierAvecAudit`/`supprimerAvecAudit` de `src/lib/ecriture-auditee.ts`) alors que la MATRICE définit des droits dédiés sur cette table (l.202-206) : ni la ligne créée ni son prix unitaire ne sont journalisés. **Recommandation** : journaliser dans la même transaction (avec la correction P2-1).

**P3-3 — Erreurs DB non maîtrisées ⇒ 500 bruts (POST l.169-183)**
- Ni `creerAvecAudit` ni l'insert de ligne ne sont sous try/catch ; une violation FK (ex. client supprimé entre le select l.139-146 et l'insert — fenêtre TOCTOU étroite) remonte en 500 générique au lieu du pattern maison (`estViolationContrainteFk`, utilisé par `supprimerAvecAudit` l.149-156). Le GET échoue proprement (404 l.54-56). **Recommandation** : captiver la FK ⇒ 409/404 propre.

**Info-1 — `devise` implicite (POST)** : non posée dans l'insert (défaut SQL `"eur"`, `src/db/schema.ts` l.374) alors que `modules.prixMensuelCentimes` (l.311) n'a pas de devise associée — cohérent en mono-devise, à revoir sinon. Montants entiers en centimes (aucun flottant, aucun arrondi) ✅ ; `montantTotalCentimes` = prix mensuel × 1 ligne ✅.

**Info-2 — Voisin schéma : `commandeModuleSchema` (panier) ne dédoublonne pas `moduleIds`** (`src/lib/validation.ts` l.543-549, `z.array(uuid).min(1)` sans `.unique()`) : des lignes dupliquées du même module dans une même commande semblent constructibles au niveau schéma — non vérifié au-delà (hors périmètre), à confirmer si un audit de `/api/store/panier/commander` est lancé.

**Info-3 — Voisin `/api/store/commandes/[id]/paiement` : `await request.json()` non gardé (l.27) ⇒ 500 sur JSON invalide** (la cible, elle, garde bien l.107-111) et validation morte : le corps est validé contre `commandeModuleSchema` (sous-domaine + panier requis, l.543-549) mais aucun des deux champs n'est utilisé ensuite. **Recommandation** : même garde try/catch que la cible + schéma dédié (vide ou `{}`).

### Pistes demandées — verdicts

- (①) TOCTOU « abonnement actif » SELECT puis création non atomique ⇒ deux POST concurrents dupliquent : **CONFIRMÉE et aggravée** — la duplication ne demande même pas de concurrence (la garde l.148-164 vise les abonnements, créés seulement après paiement) ; en concurrence, la fenêtre est encore plus large (aucune transaction garde→inserts) → **P1-1**.
- (②) insert `lignesCommandeModules` hors transaction alors que le commentaire promet « ensemble ou pas du tout » ⇒ commande orpheline consommable : **CONFIRMÉE** (l.166-168 vs l.179-183, `creerAvecAudit` commet avant) ; consommable surtout via `PATCH /api/store/commandes/[id]` (voisin, sans check de lignes) et le webhook Stripe ; la route `/api/store/commandes/[id]/paiement` citée par la piste ne vérifie pas non plus les lignes mais est aujourd'hui inopérante (→ **P1-2**) → **P2-1**.
- (③) pagination absente, `slug`/`clientId` non bornés : **CONFIRMÉE pour la pagination** (l.63-83 sans limite) → **P2-2** ; **INFIRMÉE pour le bornage** — `clientId` validé uuid (l.36-47, 400 sinon), `slug` en égalité paramétrée (l.52), pas d'injection possible, pire cas 404.
- (④) contrôles : `verifierDroit` **avant tout traitement** ✅ (l.25-32 GET, l.95-102 POST, les deux tables, droits corrects, MATRICE deny-by-default l.85-89/l.202-206) ; validation zod ✅ (GET l.36-47 sur query, POST l.112 via `commandeModuleManuelleSchema` l.563-565) ; **prix repris du serveur** ✅ (l.118-126 → l.175/l.182, montant jamais accepté du corps, conforme au commentaire l.89-90) ; centimes entiers ✅ (devise : Info-1) ; **idempotence absente** ❌ → **P3-1** (+ P1-1).
- (⑤) autres fail-open : **aucun fail-open d'autorisation** (401/403 en tête des deux verbes, JSON gardé l.107-111, 400 zod, 404/409 métier propres, pas de fuite — le 201 renvoie la ligne commande sans champ sensible) ; robustesse à revoir : 500 bruts (→ **P3-3**), ligne non auditée (→ **P3-2**), impasse du flux manuel (→ **P1-2** voisin).

### Synthèse chiffrée

- 186 lignes lues sur 186 (cible) ; **10 constats : 2 P1 (dont 1 voisin), 2 P2, 3 P3, 3 Info**.
- Pistes : ① **confirmée aggravée**, ② **confirmée** (consommation nuancée par l'inopérance de /paiement), ③ **confirmée partiellement** (pagination oui, bornage infirmé), ④ **infirmée côté contrôles de base / confirmée côté idempotence**, ⑤ **aucun fail-open d'autorisation**.
- Route **saine côté sécurité applicative** (RBAC deny-by-default en tête, montants repris du serveur, validation zod) ; les P1/P2 sont des défauts d'**intégrité de la chaîne de facturation** (doublons payables, ligne hors transaction, flux manuel en impasse), pas des vecteurs d'élévation — exposition limitée aux rôles admin/gestionnaire (MATRICE l.85-89).
- Fichiers de code modifiés : **0** ; fichiers écrits par ce thread : lock `docs/lock-audit-store-commandes-route.md` (étape 2) + présent append.
- Lecture seule, aucun code modifié, commit suspendu (ACK/GO absents).

## Audit P1 — src/app/api/pages-publiques/[id]/renouveler/route.ts

- **Cible** : `src/app/api/pages-publiques/[id]/renouveler/route.ts` (79 lignes, lues en entier) — renouvellement d'une page publique vitrine : soit session Stripe Checkout (prolongation réelle confirmée ensuite par `/api/stripe/webhook`, cf. commentaire l.19-23), soit renouvellement gratuit immédiat.
- **Périmètre** : lecture seule de la cible + recoupements de lecture strictement limités (`src/lib/stripe.ts` helper, `src/lib/expiration-pages.ts` importé par la cible, `src/app/api/pages-publiques/route.ts` quota voisin, `src/db/schema-metier.ts` l.450-465, `src/lib/env.ts` l.8-9/12-22/49/57-58 pour la garde de démarrage des variables en jeu) + lock `docs/lock-audit-pages-publiques-renouveler.md` + présent append. Aucun autre fichier touché, aucune écriture hors `docs/`, aucun npm/test/build.
- **Couverture antérieure** : superficielle — 1 ligne « Conforme » dans `docs/constats-securite-routes-2026-12-28.md` l.16 (§ Conformes/attendus) : *« `pages-publiques/[id]/renouveler` : RBAC écriture, Stripe Checkout ou renouvellement immédiat selon config »* — aucun examen des URLs de retour, du fail-open monétaire ni des 500. Mentions croisées non dédiées : `constats-securite-routes-36-2026-12-28.md` l.8 (description 1 ligne, « pas de try/catch/idempotence visible »), `synthese-audits-routes-2026-12-28.md` l.65 (« absence d'idempotence »), motif Host partagé signalé en voisine par `coord-coord-20261230-014927-l79q-report.md` l.22. Pas de verdict dans `docs/coord-tasks.md` (grep vide). Aucun audit en profondeur dédié avant celui-ci.
- **État** : lecture seule, aucun code modifié, commit suspendu (ACK/GO absents).

### Constats

**P1-1 — En-tête `Host` du client injecté tel quel dans `success_url`/`cancel_url` Stripe (l.45, l.61-62)**
- **Enjeu** : `const origine = \`https://${request.headers.get("host")}\`;` (l.45) puis `success_url: \`${origine}/pages-publiques/${page.id}?renouvellement=en_cours\`` (l.61), `cancel_url` idem (l.62). Le `Host` est contrôlé par l'appelant → redirection post-paiement vers un domaine arbitraire : open-redirect + phishing crédible au sortir d'un paiement réel (« paiement confirmé, reconnectez-vous »), en pleine chaîne monétique.
- **Preuve** : aucune allowlist/origine configurée (grep `APP_URL|ORIGINE_AUTORISEE|allowlist|ALLOWED_HOST` dans `src/` : 0 occurrence) ; même motif déjà classé P1 pour `paiement/route.ts` (l.54,71,72) avec cette route citée en voisine (`coord-coord-20261230-014927-l79q-report.md` l.22, avec `store/panier/commander/route.ts` l.80) — toujours non corrigé ici.
- **Cas dégénéré** : header `Host` absent → `` `https://null` `` (URL syntaxiquement valide, session créée avec ce host).
- **Exposition** : route derrière RBAC `ecriture` (rôles admin/gestionnaire, MATRICE déjà citée l.126 de ce rapport), mais la victime redirigée est l'utilisateur qui paie.
- **Recommandation** : origine serveur uniquement (env type `APP_URL` injectée au conteneur) ou allowlist stricte du `Host` → 400 sinon ; ne jamais refléter l'en-tête client dans une URL de paiement.

**P2-1 — Bascule monétaire silencieuse : Stripe actif + montant absent/vide/0 ⇒ renouvellement GRATUIT immédiat, sans aucun signal (l.14-17, l.34, l.68-72)**
- **Enjeu** : condition l.34 `stripeConfigure() && montant` — si `STRIPE_SECRET_KEY` est posé (p. ex. pour le store) mais `STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES` oublié (lacune compose connue : toutes les variables ne sont pas injectées, cf. AGENTS.md/README), la branche gratuite l.68-72 repousse `expireLe` sans paiement. Aucun log ne distingue la gratuité produit (documentée l.19-23 : « pas de moyen de paiement configuré ») d'une **dérive de configuration** : perte de revenu silencieuse pour MIDAS, indétectable localement.
- **Nuance NaN (verdict précis de la piste ①)** : le `Number(valeur)` non gardé (l.16) produirait `NaN` falsy → gratuit, MAIS la variable est validée au démarrage (`src/lib/env.ts` l.57 `entierPositif`, regex `^\d+$` l.18 ; « présente mais mal formée ⇒ ErreurConfiguration au démarrage » l.8-9) → le NaN est inaccessible en fonctionnement normal, avec la même réserve que l'audit upload (P2-1 de ce rapport) : instrumentation sautée ⇒ fail-open de retour. Le **fail-open réel** est l'**absence** (ou `0`, accepté par la regex) avec Stripe actif — indistinguable d'un choix produit.
- **Variante encaissée-sans-effet (chaîne, hors cible)** : la branche Checkout encaisse mais la prolongation réelle dépend du webhook (`STRIPE_WEBHOOK_SECRET`, secret central-only non garanti par compose) ; webhook absent/mal branché ⇒ payé pour rien, silencieusement — cohérent avec la règle « dégradation silencieuse » du dépôt, déjà documentée côté webhook (`constats-securite-routes-2026-12-28.md` l.5).
- **Recommandation** : si `stripeConfigure()` est vrai et montant absent/0, log explicite (voire 503 « monétisation non configurée ») au lieu d'une bascule gratuite muette ; garde locale `Number.isFinite` défensive (couvre l'instrumentation sautée).

**P2-2 — `checkout.sessions.create` hors try/catch ⇒ 500 bruts au moment du paiement (l.46-63)**
- **Enjeu** : échec Stripe (réseau, clé morte, devise rejetée — `STRIPE_RENOUVELLEMENT_DEVISE` est typée `texte` libre dans `env.ts` l.58, non bornée à une devise ISO, contrairement au montant) → exception propagée → 500 Next générique, sans `{ error }` ni contexte, contre la convention API (AGENTS.md) ; aucune journalisation de l'échec.
- **Preuve** : aucun `try` dans les 79 lignes de la route ; déjà noté « pas de try/catch visible » dans `constats-securite-routes-36-2026-12-28.md` l.8.
- **Recommandation** : try/catch → 502/503 `{ error: "Paiement momentanément indisponible" }` + journal de l'échec.

**P2-3 — Opération monétaire sans aucune trace locale, ni idempotence (l.46-65, l.68-72)**
- **Enjeu** : ni la session Checkout (id session, montant, page) ni le renouvellement gratuit ne sont journalisés localement ; le suivi repose uniquement sur le dashboard Stripe (registre) alors que le conteneur client est isolé. Aucune idempotence : double-clic/retry ⇒ deux sessions payables (double encaissement possible), prolongation déjà connue duplicable côté webhook (`synthese-audits-routes-2026-12-28.md` l.65, `constats-securite-routes-2026-12-28.md` l.5).
- **Recommandation** : journaliser sessionId/pageId/montant à la création de session ; clé d'idempotence Stripe (`Idempotency-Key`) ou unicité « session ouverte » par page.

**P2-4 — Condition de facturation sans égard au palier/expiration, en contradiction avec le commentaire (l.34 vs l.19-23)**
- **Enjeu** : le commentaire promet « au palier gratuit (expiration configurée) » ; le code ne teste que `stripeConfigure() && montant` — `joursValiditePages()` (l.9-12) et l'`expireLe` de la page ne sont jamais consultés (select l.35-39 limité à `id`/`titre`). Sur un conteneur sans `PAGES_PUBLIQUES_EXPIRATION_JOURS` (paliers payants : `expireLe` NULL = jamais d'expiration, `schema-metier.ts` l.459-463) mais avec Stripe+montant posés, la route facture le « renouvellement » d'une page qui n'expire jamais.
- **Preuve** : l.34 ne lit que les deux variables d'env ; aucun appel à `joursValiditePages()` ni lecture de `expireLe` dans la branche Checkout. Effet précis du webhook hors périmètre (déjà audité par ailleurs), mais l'incohérence commentaire/code est au code réel.
- **Recommandation** : inclure `joursValiditePages() !== null` (et/ou `expireLe` non NULL) dans la condition de facturation.

**P3-1 — `id` non validé UUID ⇒ erreur 22P02 → 500 déterministe (l.31, l.38, l.71)**
- `id` extrait de `params` sans garde alors que `pagesPubliques.id` est un `uuid` (`schema-metier.ts` l.451) : un `id` non UUID fait échouer le cast Postgres (22P02) dans le select l.38 ou l'update l.71 → 500 au lieu d'un 400 propre. **Recommandation** : garde `uuid` (pattern zod du dépôt) → 400.

**P3-2 — Renouvellement sans report de la validité restante (l.70)**
- `calculerExpiration(joursValiditePages())` (l.70, `expiration-pages.ts` l.10-16) repart de `maintenant` : renouveler avant échéance **perd** les jours restants (pas de `max(maintenant, expireLe) + N`). Défaut produit (perte de valeur utilisateur), pas sécurité. **Recommandation** : prolonger depuis l'échéance courante si non passée.

**P3-3 — Angles morts mineurs de la session Stripe (l.45, l.51, l.53)**
- Devise l.51 : défaut `"eur"` sain, mais valeur malformée acceptée par la garde (`texte` libre, `env.ts` l.58) → rejet Stripe = 500 nu (→ P2-2). Libellé l.53 : `page.titre` reflété dans `product_data.name` sans troncature (titre très long ⇒ rejet Stripe possible ; bornage éventuel de `titre` côté création, hors cible). Host null → `https://null` (→ P1-1). **Recommandation** : enum devises ISO + troncature du libellé.

**Points sains** : `verifierDroit(request, "pagesPubliques", "ecriture")` **avant tout traitement** (l.28-29, MATRICE deny-by-default déjà auditée r3x9/w4n7) ; POST sans corps attendu ⇒ absence de validation zod cohérente (rien à valider) ; **montant et devise lus exclusivement côté serveur** (l.32, l.51 — jamais acceptés du client, non falsifiable) ; 404 propres sur page inconnue (l.41-43, l.74-76) ; Stripe lazy cohérent avec le build (`src/lib/stripe.ts` l.3-5) ; pas de filtre `client_id` applicatif (isolation par conteneur dédié, conforme AGENTS.md) ; branche gratuite convergeante (update idempotent en valeur).

### Pistes demandées — verdicts

- (①) fail-open monétaire (`stripeConfigure()` faux OU montant absent/malformé-NaN → gratuit immédiat l.68-72) : **CONFIRMÉE en substance, nuancée sur le NaN** — montant malformé ⇒ le démarrage échoue (`env.ts` l.57 + l.8-9), donc le NaN local (l.16) est inaccessible en fonctionnement normal (réserve : instrumentation sautée, même réserve que l'audit upload) ; le fail-open réel et indétectable est l'**absence**/`0` avec Stripe actif, et le cas `stripeConfigure()` faux = gratuité produit documentée l.19-23 → **P2-1** (+ variante webhook encaissée-sans-effet).
- (②) `Host` → success_url/cancel_url : **CONFIRMÉE** (l.45, l.61-62 ; aucune allowlist, grep 0 ; cas `https://null`) → **P1-1**, motif déjà cité en voisine par l79q l.22.
- (③) `id` non UUID → 500 22P02 + appel Stripe sans try/catch : **CONFIRMÉE double** (l.31/38/71 → **P3-1** ; l.46-63 → **P2-2**).
- (④) contrôles : `verifierDroit("pagesPubliques", "ecriture")` en tête ✓ (l.28-29) ; pas de corps ⇒ zod non requis ✓ ; propriété : table métier du conteneur dédié **sans `client_id` par design** (AGENTS.md : ne pas « corriger »), pas de scoping ligne par rôle (cohérent avec la gestion globale des pages vitrine) ; **journalisation/audit de l'opération monétaire ABSENTE** ❌ → **P2-3**.
- (⑤) autres fail-open : montant/devise serveur-only ✓ (non falsifiables) ; idempotence absente ❌ (→ P2-3, déjà `synthese-audits-routes-2026-12-28.md` l.65) ; facturation sans condition de palier ❌ (→ **P2-4**) ; statuts 200/404 cohérents ✓ ; aucun fail-open d'autorisation (401/403 en tête, deny-by-default).

### Synthèse chiffrée

- 79 lignes lues sur 79 (cible) ; **8 constats : 1 P1, 4 P2, 3 P3** (+ points sains listés).
- Pistes : ① **confirmée nuancée** (NaN amorti par la garde de démarrage ; absence/0 = fail-open réel), ② **confirmée** → P1-1, ③ **confirmée double**, ④ **saine côté RBAC/propriété, confirmée côté journalisation absente**, ⑤ **confirmée** (idempotence, condition de palier, 500 Stripe).
- Route **saine côté autorisation** (RBAC en tête, montant/devise serveur-only, 404 propres) ; le P1 est le **`Host` réfléchi dans les URLs de retour de paiement**, les P2 sont des **silences monétaires** (gratuité muette par config manquante, 500 au moment du paiement, aucune trace locale/idempotence, facturation hors palier), les P3 de la robustesse.
- Fichiers de code modifiés : **0** ; fichiers écrits par ce thread : lock `docs/lock-audit-pages-publiques-renouveler.md` (étape 2) + présent append.
- Lecture seule, aucun code modifié, commit suspendu (ACK/GO absents).
