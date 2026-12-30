# Audit P1 — `src/lib/documents-stockage.ts` (GED / stockage de documents)

- **Date** : 2026-12-30
- **Auteur** : sous-agent reconnaissance (lecture seule) de COORD1
- **Type** : audit de sécurité P1 (auth/IDOR/validation/limites/métadonnées/injection/secrets/dégradation)
- **Statut lock** : **aucun lock actif** — vérification faite sur `docs/lock-*.md` (37 fichiers) et sur le contenu de `docs/` : aucune entrée ne cible `src/lib/documents-stockage.ts` (uniquement des mentions dans `docs/coord-20261230-004111-3ouu-report.md:253`, `docs/coord-coord-20261229-235032-RIAT-report.md:150`, `docs/coord-audit-webhooks-universign-20261230.md:8`). Audit mené à terme.
- **Fichiers modifiés** : **aucun** (voir section finale).

---

## 1. Périmètre

**Cœur audité**
- `src/lib/documents-stockage.ts` (135 l.) — intégralement.

**Routes appelantes consultées uniquement pour comprendre les appels**
- `src/app/api/documents/route.ts` (GET liste, POST upload)
- `src/app/api/documents/[id]/route.ts` (GET, PATCH, DELETE)
- `src/app/api/documents/[id]/fichier/route.ts` (GET, seul accès au contenu)
- `src/app/api/documents/[id]/signature/route.ts` (POST Universign)
- `src/app/api/webhooks/universign/route.ts` (2e appelant de `ecrireDocument`)
- `src/app/api/moi/documents/route.ts` (libre-service artiste)

**Contexte consulté (preuves)**
- `src/lib/autorisation.ts` (MATRICE `documents` L167-170, `estAutorise` L277, `verifierDroit` L286-302)
- `src/lib/validation.ts` (`documentMetaSchema` L338-355, `documentMajSchema` L357-381, `demandeSignatureSchema` L385+, `validerCorps` L739-751)
- `src/lib/ged-activation.ts` + `src/lib/registre-cache.ts` L65-196 (dégradation D13)
- `src/lib/env.ts` (validation des variables, `PLAFOND_DOCUMENTS_*` L83-84)
- `src/db/schema-metier.ts` L595-627 (table `documents`)
- `src/lib/ecriture-auditee.ts`, `src/lib/audit.ts` (convention d'audit du reste du codebase)
- `src/app/api/contacts/import/route.ts` L16-50 (précedent de limite de taille côté upload)
- `docker-compose.yml`, `docker-compose.prod.yml`, `.env.example`, `scripts/provisionner-client.sh` (injection des variables)
- `src/proxy.ts` (`CHEMINS_PUBLICS` : `/api/documents` n'y figure pas → bien protégé par session)
- `src/scripts/purger-donnees-temporaires.ts` (purge des orphelins)

**Hors périmètre** : `/widget`, store, API publique, migrations (aucune modification de schéma proposée ici).

---

## 2. Méthode

1. Vérification préalable des locks (`glob docs/lock-*.md` + `grep documents-stockage docs/`).
2. Lecture intégrale du lib, puis de chaque route appelante, ligne à ligne.
3. Vérification croisée des axes : appelants de `ecrireDocument/lireDocument/supprimerDocument` (grep `src`), défense en profondeur des chemins, contrôle des IDs/zod, MATRICE, dégradation des variables optionnelles, injection SQL (paramétrage Drizzle), en-têtes de réponse.
4. Vérification de l'injection des variables dans les fichiers compose/provisioning (grep `PLAFOND_DOCUMENTS`, `MINIO`).
5. Aucune commande d'exécution, aucun test, aucune écriture hors de ce rapport.

---

## 3. Tableau des constats

| ID | Sév. | Localisation | Description | Recommandation |
|---|---|---|---|---|
| P2-01 | **P2** | `docker-compose.yml:67-84` (bloc `environment` de `app`), `docker-compose.prod.yml:15-49`, `scripts/provisionner-client.sh` (absence de `PLAFOND_DOCUMENTS`), commentaire `documents-stockage.ts:120-123` | **Les quotas `PLAFOND_DOCUMENTS_MO` et `PLAFOND_DOCUMENTS_NOMBRE` ne sont jamais injectés dans le conteneur `app`** : ils n'existent que dans `.env.example:207-208` et `env.ts:83-84`. Compose ne transmet que les variables listées (pas d'`env_file`), le provisioning ne les écrit pas → en déploiement réel le plafond de **nombre** est toujours *illimité* et la taille max figée à 10 Mo, quel que soit le palier. Le commentaire `documents-stockage.ts:121` (« injecté au conteneur à l'installation, cf. scripts/provisionner-client.sh ») est **faux**. | Ajouter `PLAFOND_DOCUMENTS_MO: ${PLAFOND_DOCUMENTS_MO:-}` et `PLAFOND_DOCUMENTS_NOMBRE: ${PLAFOND_DOCUMENTS_NOMBRE:-}` au bloc `environment` de `docker-compose.yml` **et** de `docker-compose.prod.yml` (modèle : `PLAFOND_CONTACTS_EMAIL`, prod L18), les écrire dans le `.env` généré par `provisionner-client.sh`, et corriger le commentaire du lib. |
| P2-02 | **P2** | `src/app/api/documents/route.ts:112` (`await request.formData()`) vs `:143` (contrôle `fichier.size`) | **Corps multipart entièrement bufferisé en mémoire avant tout contrôle de taille.** Aucune limite de corps imposée par le framework sur les route handlers (contrairement aux Server Actions), aucun en-tête `content-length` pré-vérifié → un utilisateur disposant de `documents:ecriture` (gestionnaire) peut faire épuiser la mémoire du conteneur avec un corps unique géant avant d'être rejeté (400 seulement *après* la parse). Contraste : `src/app/api/contacts/import/route.ts:32-50` fait exactement le pré-contrôle `content-length` et renvoie **413**. | Reprendre le pré-contrôle `content-length` de `contacts/import` (renvoyer 413) **avant** `request.formData()`, conserver le contrôle `fichier.size` après, et éventuellement appeler `estLimite` (`src/lib/limiteur.ts`) sur une clé `documents:upload:<userId>`. |
| P3-01 | P3 | `documents-stockage.ts:88`, `:99`, `:111` (`path.join(DOSSIER_DOCUMENTS, cheminFichier)`) | **Absence totale de défense en profondeur contre la traversal** : aucun `path.basename()`, aucune vérification de préfixe ni de caractère interdit sur `cheminFichier` (ni sur la `Key` S3). Aujourd'hui non exploitable — les 2 seuls appelants génèrent le nom côté serveur (`documents/route.ts:188` et `webhooks/universign/route.ts:75` en `randomUUID().ext`, et `cheminFichier` n'est modifiable ni par `documentMajSchema` ni par la MATRICE) — mais **un seul futur appelant passant une valeur utilisateur donnerait lecture/écriture/suppression arbitraires sous `process.cwd()`** (volume `documents_data` monté aussi en `:ro` dans `sauvegarde`, compose L159). | Ajouter un garde-fou dans les 3 fonctions : `const base = path.basename(cheminFichier); if (base !== cheminFichier) throw new Error(...)` (+ refuser `..`, `/`, `\`, NUL), ou valider par `^[\w-]+\.(pdf|jpg|png)$`. Promouvoir en P2 si un appelant utilisateur apparaît. |
| P3-02 | P3 | `src/lib/validation.ts:353` (`documentMetaSchema.dateDocument`) et `:374` (`documentMajSchema.dateDocument`) | **`dateDocument` non validée au format `AAAA-MM-JJ`** : simple `z.string().trim()` (ni `dateSchema`, ni regex), contrairement à la convention du projet (AGENTS.md). Une chaîne libre (`31/12/2026`, `""` dans le PATCH) part vers la colonne `date` → erreur Postgres 22007/22008 → **500** (POST : après écriture du fichier, nettoyé par le `catch` mais réponse 500 ; PATCH : non intercepté du tout). | Remplacer par `dateSchema` (ou `z.string().regex(/^\d{4}-\d{2}-\d{2}$/)`) dans les deux schémas ; le POST renverra alors un 400 propre. |
| P3-03 | P3 | `documents/[id]/route.ts:26-30, 55, 102` ; `fichier/route.ts:41-45` ; `signature/route.ts:39-43` | **`id` de route jamais validé en UUID** : `eq(documents.id, id)` avec une chaîne arbitraire → le cast Postgres échoue → erreur Drizzle non interceptée → **500** (plutôt que 404/400). Test unitaire gratuit sur 5 points d'entrée, et bruit dans les logs d'erreur applicative (`erreursApplication`). | Valider avec `uuidSchema.safeParse(id)` en tête de chaque handler (réutiliser le pattern `documents/route.ts:61`) → 400/404. |
| P3-04 | P3 | `documents/[id]/route.ts:73-77` (PATCH) | **Violation FK non interceptée sur PATCH** : `evenementId`/`artisteId` inexistants → erreur FK → 500. Le POST traite le cas proprement (`documents/route.ts:209-216` avec `estViolationContrainteFk` → 400), pas le PATCH. | Envelopper l'`update` dans un `try/catch` réutilisant `estViolationContrainteFk` → 400 « Événement ou artiste lié introuvable ». |
| P3-05 | P3 | `documents/[id]/signature/route.ts:61` et `:109-115` | **Route signature** : (a) `await request.json()` **sans `try/catch`** → JSON malformé = 500 (toutes les autres routes du module protègent la lecture du corps) ; (b) `erreur.message` du prestataire rétropropagée telle quelle au client (`erreur instanceof Error ? erreur.message`) → fuite d'informations internes Universign (URL, identifiants, détails d'API). | (a) `try/catch` → 400 « Corps JSON invalide » ; (b) journaliser `erreur.message` côté serveur et renvoyer un message générique 502. |
| P3-06 | P3 | `documents/route.ts:171-186` (count) puis `:189-208` (insert) | **TOCTOU sur le plafond de nombre de documents** : `count()` puis insertion sans verrou → N uploads concurrents passent simultanément le test `nombreActuel >= plafond` et dépassent le quota du palier. | Verrou SQL (`pg_advisory_xact_lock`) ou `INSERT … SELECT … WHERE (SELECT count…) < plafond` dans une transaction ; ou accepter l'écart documenté. |
| P3-07 | P3 | `src/lib/validation.ts:376-380` (`documentMajSchema` : `statutSignature`, `signaturePrestataireId`, `signatureFichierUrl`) + `documents/[id]/route.ts:42-83` | **Forge du statut de signature électronique** : tout rôle avec `documents:ecriture` (donc `gestionnaire`) peut passer `statutSignature` à `signe`/`envoye_signature` ou écrire `signaturePrestataireId`/`signatureFichierUrl` de son cru, sans aucun appel à Universign — alors que la route signature repose justement sur un verrou `brouillon → envoye_signature` (L74-94) et que le commentaire L38-41 réserve ces champs au « chantier signature ». Intégrité de la chaîne de signature contournable. | Restreindre ces 3 champs : soit hors `documentMajSchema` (champs réservés à la route webhook/`signature`), soit garde-fou `if (role !== "administrateur")` + n'accepter `signe`/`signaturePrestataireId` que si `statutSignature === "envoye_signature"` et `signaturePrestataireId` renseigné. |
| P3-08 | P3 | `documents-stockage.ts:46-49`, `:96`, et `documents/[id]/fichier/route.ts:58-63` | **Dégradation MinIO peu défendue** : (a) `MINIO_ACCESS_KEY ?? ""` / `MINIO_SECRET_KEY ?? ""` → si `MINIO_ENDPOINT` est défini sans clés, le client S3 démarre avec des credentials vides et échoue de façon opaque ; (b) `reponse.Body!` (assertion non défendue) → `TypeError` si corps absent ; (c) en lecture, **toute erreur d'infra MinIO est transformée en 404 « Fichier introuvable »** par le `catch` de la route fichier (L61-63) : une panne de bucket se confond avec un document absent (observabilité). | (a) lever une erreur de configuration claire (ou désactiver MinIO) si endpoint défini mais clés absentes ; (b) tester `Body` avant `transformToByteArray` ; (c) distinguer dans le `catch` l'erreur S3/infra (503) de `NoSuchKey`/`ENOENT` (404), ou au minimum journaliser. |
| P3-09 | P3 | `documents/route.ts:86-90` | **GET liste sans pagination ni `limit`** : `select().from(documents).where(...)` renvoie l'intégralité des documents actifs (toutes pièces comptables) d'un bloc, sans borne — charge mémoire/JSON et volume de métadonnées non contrôlés avec le temps. | Ajouter `limit` + `offset` (ou curseur `createdAt`), borne à 100-200 éléments par défaut. |
| P3-10 | P3 | `docker-compose.yml:82-83` (`MINIO_ACCESS_KEY: ${MINIO_ROOT_USER:-midaserp}`, `MINIO_SECRET_KEY: ${MINIO_ROOT_PASSWORD:-}`) | **Credentials racine MinIO utilisées comme credentials applicatifs** : l'application parle S3 avec l'utilisateur root du serveur → violation du moindre privilège (le compromise du conteneur `app` donne un contrôle total sur tous les buckets MinIO, pas seulement `documents`). | Créer un utilisateur applicatif dédié (`MINIO_ACCESS_KEY`/`MINIO_SECRET_KEY` distincts) avec une policy limitée au bucket `documents` (read/write/delete), provisionné par `provisionner-client.sh`. |
| P3-11 | P3 | `docker-compose.yml:39` (`MINIO_ROOT_PASSWORD:?…`) et `:79` (`MINIO_ENDPOINT: ${MINIO_ENDPOINT:-minio}`), `:117-121` (`depends_on minio: service_healthy`) | **Le repli « volume local » documenté (`documents-stockage.ts:22-26`) est inaccessible sous compose** : `:-minio` remplace aussi une valeur *vide*, et `app` exige un MinIO sain. Par ailleurs `${MINIO_ROOT_PASSWORD:?…}` fait **échouer l'interpolation compose d'un déploiement existant** qui n'a pas encore cette variable (blocage de montée en version, alors que le commentaire promet une « migration additive, non bloquante »). | Soit documenter explicitement dans README/`.env.example` la variable obligatoire au premier `docker compose up` après mise à jour, soit rendre le `:?` conditionnel (profil compose `minio`) et permettre `MINIO_ENDPOINT` vide explicite. |
| P3-12 | P3 | `documents/route.ts:193-208` (insert nu), `documents/[id]/route.ts:73-83` (update nu), `:104-108` (soft-delete nu) vs `src/lib/ecriture-auditee.ts:34-52` + `src/lib/audit.ts` | **GED sans journal d'audit** : ~18 tables métier passent par `creerAvecAudit` / `modifierAvecAudit` / `supprimerAvecAudit` (transaction + valeurs avant/après) ; les écritures sur `documents` (création, modification de métadonnées, retrait logique) ne consignent **aucune entrée d'audit** — alors que le commentaire de la route DELETE invoque explicitement la « traçabilité » de pièces comptables/légales, et que `PATCH` ne renseigne ni l'auteur ni l'avant/après (`misAJourLe` seul). | Prévoir une migration additive (colonne `version` sur `documents`, comme migration 0031) + bascule des 3 handlers sur les helpers d'audit ; à défaut, appeler `consignerAudit` manuellement dans les handlers. Noté P3 (conformité/traçabilité, pas d'impact d'accès) — **candidat P2 si COORD1 pondère la conformité comptable**. |

### Constats INFO (informatifs, aucun correctif bloquant)

| ID | Sév. | Localisation | Description |
|---|---|---|---|
| I-01 | INFO | `documents/route.ts:124-130` + `fichier/route.ts:65-71` | MIME déclaré par le client, aucun sniffing de magie bytes : un contenu non-PDF peut être stocké/déclaré `application/pdf`. **Atténué** : `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff` + `Cache-Control: private, no-store`, et seuls 3 types acceptés. Vérification des octets magic reste du confort. |
| I-02 | INFO | `documents/route.ts:197` (`nomOriginal: fichier.name`) | Nom de fichier client non borné en longueur (colonne `text`) ; injecté dans un en-tête via `encodeURIComponent` (L68 fichier) → pas d'injection d'en-tête (`%0D%0A` encodé), risque résiduel = en-tête très long. |
| I-03 | INFO | `schema-metier.ts:613` (`tailleOctets` integer) + `documents-stockage.ts:124-128` | `PLAFOND_DOCUMENTS_MO` valide accepté > 2047 → débordement integer Postgres (22003) à l'insert → 500 (fichier nettoyé). Bornage raisonnable dans `env.ts` si le palier grandit. |
| I-04 | INFO | `documents/route.ts` (aucun appel à `src/lib/limiteur.ts`) | Aucun rate-limit sur l'upload/liste/signature ; cohérent avec le reste des routes authentifiées (le limiteur n'est utilisé que sur login, Brevo et l'API publique). À revoir si P2-02 est corrigé (limite par utilisateur). |
| I-05 | INFO | `src/scripts/purger-donnees-temporaires.ts:92, 110-130` | Purge des fichiers orphelins **MinIO uniquement** ; en stockage local la purge est explicitement ignorée → orphelins possibles sur volume local (uniquement si `unlink` échoue, `supprimerDocument` avale les erreurs `:108/:111`). |
| I-06 | INFO | `docker-compose.yml:35` (`image: minio/minio:latest`) | Tag `latest` non épinglé (reproductibilité / supply chain) — compose de dev ; vérifier `infra/` pour le registre. |
| I-07 | INFO | `documents/route.ts:78-84` | `q` injecté dans `ilike` **en paramètre Drizzle** (pas d'injection SQL), mais les métacaractères `%`/`_` ne sont pas échappés → recherche plus large que demandé ; impact négligeable (l'utilisateur peut déjà tout lister). |
| I-08 | INFO | `documents/route.ts:92` (réponse = lignes complètes) | Expose `cheminFichier`, `creeParId`, `signaturePrestataireId` — **uniquement** aux rôles `administrateur`/`gestionnaire` (MATRICE L167-170), donc périmètre attendu. `mc`, `pilotage`, `artiste` sont bien exclus du listing. |
| I-09 | INFO | `documents/route.ts:137-142` + `env.ts:19-21` | `PLAFOND_DOCUMENTS_MO="0"` est une valeur *valide* pour `env.ts` (entier) mais déclenche `maxOctets <= 0` → **500 « Configuration invalide »** au lieu d'un 403/409 de blocage propre des uploads. |
| I-10 | INFO | points positifs vérifiés | MATRICE deny-by-default (`estAutorise` → `?? false`) ; noms de fichiers toujours `randomUUID()` côté serveur (jamais dérivés d'une entrée) ; compensation fichier orphelin sur échec d'insert (POST L210, L221) ; `validerCorps` strip les clés inconnues → `cheminFichier`/`typeMime`/`creeParId` non modifiables via PATCH ; IDs d'événement/artiste validés en UUID dans le GET liste ; suppression = retrait logique ; artiste scoping correct dans `peutLireArtiste` (type ∈ {contrat, attestation} **et** `artisteId` correspondant) ; `gedActive` conforme D13 (cache + grâce + fail-closed, repli `MODULE_GED_ACTIF`) ; MinIO absent → repli volume local silencieux (D5) ; `proxy.ts` n'expose pas `/api/documents` en public ; atomique `brouillon → envoye_signature` correctement verrouillée (signature L74-94). |

---

## 4. Bilan chiffré

| Sévérité | Nombre |
|---|---|
| **P1 (critique)** | **0** |
| **P2** | **2** |
| **P3** | **12** |
| **INFO** | **10** |
| **Total constats** | **24** |
| Points d'entrée API examinés | 6 (`GET/POST` liste, `GET/PATCH/DELETE [id]`, `GET fichier`, `POST signature`) + 1 webhook + `/api/moi/documents` |
| Appelants du lib vérifiés | 3 sites d'appel (`ecrireDocument` ×2, `lireDocument` ×2, `supprimerDocument` ×2) |

**Les 3 constats les plus graves**

1. **P2-01** — Les quotas par palier `PLAFOND_DOCUMENTS_MO` / `PLAFOND_DOCUMENTS_NOMBRE` ne sont jamais injectés dans le conteneur (ni compose ni provisioning) : en production le nombre de documents est illimité et la taille figée à 10 Mo, ce qui rend la règle de quota du README inopérante et le commentaire du lib faux.
2. **P2-02** — La route d'upload parse le corps multipart entièrement en mémoire (`request.formData()`, L112) *avant* le contrôle de taille (L143), sans pré-vérification `content-length` ni rate-limit, permettant à un gestionnaire d'épuiser la mémoire du conteneur (le précedent 413 existe déjà dans `contacts/import/route.ts:32-50`).
3. **P3-01** — Les trois opérations de stockage joignent l'utilisateur sur `path.join(DOSSIER_DOCUMENTS, cheminFichier)` sans aucun garde-fou anti-traversal : non exploitable aujourd'hui (noms UUID générés côté serveur) mais une seule régression d'appelant rendrait lecture/écriture/suppression arbitraires possibles sous le volume `stockage/documents`.

---

## 5. Questions pour COORD1

1. **(P2-01)** Faut-il traiter l'injection manquante `PLAFOND_DOCUMENTS_*` comme une tâche DevOps prioritaire (compose + `provisionner-client.sh` + correction du commentaire `documents-stockage.ts:121`), ou la rattacher à la zone quotas/paliers déjà travaillée ?
2. **(P3-12)** Le GED doit-il être audité comme les 18 autres tables (ce qui impose une migration additive `version` sur `documents`) ? Si oui, à rattacher au chantier « pièces comptables / traçabilité » plutôt qu'à cet audit.
3. **(P3-07)** Qui a le droit légitime de marquer un document comme « signé » : uniquement le webhook Universign, ou aussi l'`administrateur` en manuel ? La réponse change la correction (exclure les champs du `documentMajSchema` vs garde-fou rôle).
4. **(P3-11)** La montée en version d'un déploiement existant sans `MINIO_ROOT_PASSWORD` bloque-t-elle déjà des clients (à confirmer avec la zone déploiement), ou est-ce purement documentaire ?
5. **(P2-02)** Correction à implémenter en parallèle de cet audit ou après (elle touche `documents/route.ts`, fichier distinct de `documents-stockage.ts`) ?

---

## 6. Aucun fichier modifié

- **Aucune écriture hors ce rapport.** Conformément à la règle lecture seule du sous-agent reconnaissance : aucun commit, aucun push, aucun test exécuté, aucune modification de `src/lib/documents-stockage.ts`, des routes `src/app/api/documents/**`, des schémas, des compose ni de `.env.example`.
- Seul fichier créé : `docs/coord-audit-documents-stockage-20261230.md` (le présent rapport).
- Vérification de lock préalable : **aucun `docs/lock-*.md` ne cible `src/lib/documents-stockage.ts`** (constaté avant démarrage de l'audit).
