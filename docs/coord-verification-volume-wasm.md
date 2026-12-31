# Vérification volume WASM — montage vs code lu (lecture seule)

- **Auteur** : sous-agent VÉRIFICATION INFRA (devops-sec), session enfant de COORD1.
- **Date** : 2026-12-30 · **Branche** : `phase-2-conception-design` (vérifiée : `git rev-parse --abbrev-ref HEAD`).
- **GATE MÉMOIRE (R2)** : `FreePhysicalMemory=8988108 KB` (> 1 300 000) → GO.
- **Contraintes respectées** : AUCUNE écriture hors ce rapport, AUCUN `docker`, AUCUN `git add/commit`, AUCUN test. Toutes les affirmations ci-dessous viennent de lectures de fichiers, de `grep`/`git log`/`git blame` en lecture seule.
- **Question posée** : le volume `wasm_modules_data` est-il monté au bon endroit, ou AGENTS.md a-t-il raison / le rapport d'audit a-t-il raison ?

---

## 1. FAITS (synthèse)

1. **Dans tout le code du dépôt, le chemin est RELATIF au `cwd`** : `path.join(process.cwd(), "wasm-modules")` (`src/app/api/modules/[id]/wasm/route.ts:17`). Ce n'est ni `/wasm-modules` en absolu, ni `"/wasm-modules"` littéral.
2. **Dans le conteneur, le `cwd` est `/app`** : `WORKDIR /app` sur les 6 étages du `Dockerfile` (dont `runner`, ligne 74). Donc le code lit/écrit **`/app/wasm-modules`**.
3. **Tous les montages du dépôt visent `/app/wasm-modules`** (dev, sauvegarde `:ro`, registre central). **Le montage `/wasm-modules` n'a JAMAIS existé dans `docker-compose.yml`** (vérifié par `git log -S`).
4. **Donc montage et code sont COHÉRENTS** → le volume n'est pas inutile, la persistance fonctionne. **AGENTS.md (et CLAUDE.md, ADR 0007, docs phase-2/5/6) sont faux** sur la cible : c'est une **erreur de documentation**, pas un bug d'infrastructure.
5. **Deux réserves importantes** (voir §5) :
   - le **seul** montage réel en `/wasm-modules` se trouve dans un **exemple de déploiement externe** `docs/deploiement-coolify-dokploy.md:153` → si suivi à la lettre, ce dép-là serait bien en scénario (a) « volume inutile » ;
   - **nouveau point** : `wasm-modules` n'est **pas pré-créé ni `chown`** dans la cible `runner` (`Dockerfile:85-86`), alors que le commentaire voisin explique que c'est indispensable pour que le volume hérite des bonnes permissions → **risque P2 : écriture refusée (EACCES) par l'utilisateur `nextjs`** au premier dépôt sur un déploiement neuf (déduction logique, **non vérifiable sans Docker**, lequel m'est interdit).

---

## 2. TABLEAU (fichier / ligne / valeur)

### 2.1 Montages de volumes

| Fichier                                                                                     | Ligne   | Valeur exacte                                                                                                       | Service                           |
| ------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `docker-compose.yml`                                                                        | 99      | `- wasm_modules_data:/app/wasm-modules`                                                                             | `app`                             |
| `docker-compose.yml`                                                                        | 164     | `- wasm_modules_data:/app/wasm-modules:ro`                                                                          | `sauvegarde`                      |
| `docker-compose.yml`                                                                        | 175     | `wasm_modules_data:` (déclaration)                                                                                  | —                                 |
| `docker-compose.prod.yml`                                                                   | 1-11, 9 | surcouche **sans montage propre** ; usage : `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d` | `app` (overlay)                   |
| `scripts/provisionner-client.sh`                                                            | 94-95   | `-f "$DEPOT_RACINE/docker-compose.yml"` + `-f "$DEPOT_RACINE/docker-compose.prod.yml"`                              | déploiement client réel           |
| `infra/docker-compose.registre.yml`                                                         | 141     | `- registre_wasm_modules_data:/app/wasm-modules`                                                                    | registre central                  |
| `infra/docker-compose.registre.yml`                                                         | 194     | `registre_wasm_modules_data:` (déclaration)                                                                         | —                                 |
| `docker-compose.observabilite.yml`, `docker-compose.outils.yml`, `infra/docker-compose.yml` | —       | **aucun** montage `wasm` (grep `wasm` sur `*.yml` → 0 hit hors lignes ci-dessus)                                    | —                                 |
| **`docs/deploiement-coolify-dokploy.md`**                                                   | **153** | **`- wasm_modules_data:/wasm-modules`**                                                                             | **exemple Coolify/Dokploy (doc)** |
| `docs/deploiement-coolify-dokploy.md`                                                       | 307     | tableau : `wasm_modules_data` → `/wasm-modules`                                                                     | doc                               |

### 2.2 Chemin lu par le code

| Fichier                                              | Ligne   | Valeur exacte                                                                        | Nature                                           |
| ---------------------------------------------------- | ------- | ------------------------------------------------------------------------------------ | ------------------------------------------------ |
| `src/app/api/modules/[id]/wasm/route.ts`             | 17      | `const DOSSIER_WASM = path.join(process.cwd(), "wasm-modules");`                     | **relatif au cwd**                               |
| idem                                                 | 66      | `await mkdir(DOSSIER_WASM, { recursive: true });`                                    | écriture                                         |
| idem                                                 | 67      | `await writeFile(path.join(DOSSIER_WASM, nomFichier), octets);`                      | écriture (nom `randomUUID().wasm`, l.65)         |
| idem                                                 | 71      | `.set({ wasmChemin: path.join(DOSSIER_WASM, nomFichier), wasmHacheSha256: hache })`  | **chemin absolu persisté en base**               |
| `src/app/api/modules/[id]/executer/route.ts`         | 59      | `const wasmBytes = await readFile(version.wasmChemin);`                              | lecture (aucune revue du chemin)                 |
| `src/app/api/store/modules/[slug]/executer/route.ts` | 165     | `wasmBytes = await readFile(version.wasmChemin);`                                    | lecture (aucune revue du chemin)                 |
| `src/db/schema.ts`                                   | 342-343 | `wasmChemin: text("wasm_chemin")`, `wasmHacheSha256: text("wasm_hache_sha256")`      | colonnes                                         |
| `scripts/sauvegarde-chiffree.sh`                     | 44      | `[ -d /app/wasm-modules ] && FICHIERS_A_ARCHIVER=...`                                | **confirme `/app/wasm-modules`**                 |
| `scripts/test-integration.ts`                        | 401     | `wasm_chemin = '/wasm-modules/module-gratuit-test/1.0.0.wasm'`                       | fixture **incohérente** (absolu `/wasm-modules`) |
| `src/scripts/purger-donnees-temporaires.ts`          | 45-47   | purge `path.join(process.cwd(), "stockage", ...)` — **ne couvre pas `wasm-modules`** | purge (P2 connexe)                               |

**Aucune** autre occurrence de `wasm-modules` dans `src/**` ni `scripts/**` (grep `wasm-modules|wasmChemin|process\.cwd\(\)` sur `src/**/*.ts`).

### 2.3 WORKDIR / cwd réel

| Fichier      | Ligne  | Valeur                                                                                                                                          | Étage                      |
| ------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `Dockerfile` | 2      | `WORKDIR /app`                                                                                                                                  | `deps`                     |
| `Dockerfile` | 7      | `WORKDIR /app`                                                                                                                                  | `builder`                  |
| `Dockerfile` | 33     | `WORKDIR /app`                                                                                                                                  | `migrator`                 |
| `Dockerfile` | 41     | `WORKDIR /app`                                                                                                                                  | `cron`                     |
| `Dockerfile` | 61     | `WORKDIR /app`                                                                                                                                  | `sauvegarde`               |
| `Dockerfile` | **74** | **`WORKDIR /app`**                                                                                                                              | **`runner`** (image `app`) |
| `Dockerfile` | 87     | `USER nextjs` (uid 1001)                                                                                                                        | `runner`                   |
| `Dockerfile` | 85-86  | `RUN mkdir -p public/uploads stockage/documents stockage/chatter && chown -R nextjs:nodejs public/uploads stockage` — **`wasm-modules` absent** | `runner`                   |

→ cwd réel dans le conteneur = **`/app`** → `path.join(cwd, "wasm-modules")` = **`/app/wasm-modules`**.

### 2.4 Documentation (source de la divergence)

| Fichier                                       | Ligne     | Valeur affichée                                                          | Conforme au code ?                                     |
| --------------------------------------------- | --------- | ------------------------------------------------------------------------ | ------------------------------------------------------ |
| **`AGENTS.md`**                               | **27**    | `wasm_modules_data` → **`/wasm-modules`** (« jamais servi en statique ») | **NON** (cible réelle `/app/wasm-modules`)             |
| `CLAUDE.md`                                   | 112       | idem                                                                     | NON                                                    |
| `docs/adr/0007-deploiement-docker-coolify.md` | 13        | idem                                                                     | NON                                                    |
| `docs/phase-6-deploiement-production.md`      | 8         | idem                                                                     | NON                                                    |
| `docs/phase-5-deployment-checklist.md`        | 36 (I-14) | idem                                                                     | NON                                                    |
| `docs/phase-2-spec-module-ged-signature.md`   | 22        | idem                                                                     | NON                                                    |
| `docs/deploiement-coolify-dokploy.md`         | 153, 307  | idem                                                                     | NON **et** piège : c'est un montage exécutable recopié |
| `docs/runbooks/backup-restore.md`             | 15        | tar `public/uploads`, `stockage`, `wasm-modules` (relatif)               | ambigu mais correct dans `/app`                        |
| `README.md`                                   | —         | aucune occurrence de `wasm` (grep → 0)                                   | —                                                      |

---

## 3. VERDICT : **(b)** — AGENTS.md faux, montage et code cohérents → **correction DOCUMENTAIRE**

> **(b) mount = `/app/wasm-modules` et code en relatif résolu en `/app/wasm-modules` → AGENTS.md est faux = doc à corriger seulement.**

Le scénario (a) « volume inutile = P2 infra » **ne se réalise pas dans le dépôt** : `docker-compose.yml:99` et le code convergent sur `/app/wasm-modules`. La persistance est assurée (le binaire survit au redémarrage ; la sauvegarde chiffrée le copie aussi, `sauvegarde-chiffree.sh:44`).

**Mais deux anomalies connexes sortent du cadre binaire** (voir §5) : un montage `/wasm-modules` réel dans un doc de déploiement externe (→ (a) **pour ce déploiement-là**) et un risque de permissions côté `runner` (nouveau, P2 probable).

---

## 4. PREUVES (citations exactes)

**P1 — le code est en relatif au cwd :**

```
src/app/api/modules/[id]/wasm/route.ts:15-17
// Hors de public/ : jamais servi directement, uniquement lu côté serveur
// par le runtime d'exécution (src/lib/modules-sandbox.ts).
const DOSSIER_WASM = path.join(process.cwd(), "wasm-modules");
```

**P2 — le cwd dans le conteneur est `/app` (étage `runner` = image `app`) :**

```
Dockerfile:73-74
FROM node:22-alpine AS runner
WORKDIR /app
Dockerfile:87
USER nextjs
```

**P3 — le montage cible bien `/app/wasm-modules` (donc volume UTILE) :**

```
docker-compose.yml:97-99
      # Binaires WASM des modules du store, déposés par l'administrateur
      # après revue (hors de public/, jamais servis directement).
      - wasm_modules_data:/app/wasm-modules
docker-compose.yml:162-164  (service sauvegarde)
    volumes:
      - uploads_data:/app/public/uploads:ro
      - wasm_modules_data:/app/wasm-modules:ro
infra/docker-compose.registre.yml:141
      - registre_wasm_modules_data:/app/wasm-modules
```

**P4 — AGENTS.md affiche le mauvais chemin :**

```
AGENTS.md:27
- Docker multi-target : `deps`, `builder`, `migrator`, `cron` (...), `runner` standalone.
  Volumes : `uploads_data` → `public/uploads`, `wasm_modules_data` → `/wasm-modules`
  (jamais servi en statique).
```

(même texte `CLAUDE.md:112`, `docs/adr/0007...:13`, `docs/phase-6...:8`, `docs/phase-5...:36`, `docs/phase-2-spec...:22`)

**P5 — le montage `/wasm-modules` n'a jamais existé dans le compose du dépôt :**

```
$ git log --oneline -S "wasm_modules_data:/wasm-modules" -- docker-compose.yml
(vide)
$ git blame -L 99,99 -- docker-compose.yml
5653b46 (Claude 2026-12-26 17:42:39 +0000 99)       - wasm_modules_data:/app/wasm-modules
```

→ présent depuis la création du store de modules, jamais changé en `/wasm-modules`.

**P6 — la sauvegarde confirme `/app/wasm-modules` :**

```
scripts/sauvegarde-chiffree.sh:44
[ -d /app/wasm-modules ] && FICHIERS_A_ARCHIVER="$FICHIERS_A_ARCHIVER wasm-modules"
```

**P7 — SEUL montage réel en `/wasm-modules` = doc de déploiement externe (scénario (a) possible) :**

```
docs/deploiement-coolify-dokploy.md:151-153
    volumes:
      - uploads_data:/app/public/uploads
      - wasm_modules_data:/wasm-modules        ← incompatible avec path.join(cwd,"wasm-modules")
```

**P8 — le déploiement client réel n'utilise PAS ce doc** (donc pas impacté) :

```
scripts/provisionner-client.sh:92-95
  docker compose \
    -f "$DEPOT_RACINE/docker-compose.yml" \
    -f "$DEPOT_RACINE/docker-compose.prod.yml" \
```

**P9 — le volume n'est jamais servi en statique :**

```
next.config.ts:1-41        → uniquement des en-têtes HTTP ; aucune réécriture, aucun handler statique.
public/                    → uniquement public/icons et public/uploads (listing ; aucun wasm-modules).
src/app/api/modules/[id]/wasm/route.ts → exports : POST uniquement (aucun GET qui renverrait l'octet).
git grep -n "\.wasm" -- src → 6 hits, tous : nom de fichier généré, lecture serveur, ou commentaires
                               (aucun NextResponse.send / statique).
src/app/api/modules/[id]/executer/route.ts:59   → readFile(...) → executerModule(...) → JSON {sortie}
src/app/api/store/modules/[slug]/executer/route.ts:165 → idem
src/lib/modules-sandbox.ts:62-72                → createPlugin({wasm:[{data:wasmBytes}]}, {useWasi:false,
                               allowedHosts:[], allowedPaths:{}, memory maxPages:16, timeoutMs:2000})
```

Le binaire est donc lu **côté serveur uniquement**, jamais renvoyé au client : la phrase AGENTS.md « jamais servi en statique » est **vraie** ; seule la valeur `/wasm-modules` est fausse.

---

## 5. RISQUES

| #   | Niveau                                          | Risque                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Preuve / statut      |
| --- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| R1  | **Doc P2 (si recopié)**                         | `docs/deploiement-coolify-dokploy.md:153` monte `wasm_modules_data:/wasm-modules` alors que le code lit `/app/wasm-modules` → **volume réellement inutile sur ce déploiement** : binaires perdus à chaque redémarrage + `wasm_chemin` en base pointe vers un fichier absent (échec `readFile` → 500 à l'exécution). **C'est bien le scénario (a), mais dans la DOC, pas dans le compose du projet.**                                                                                                                                                                                                                                   | P7                   |
| R2  | **P2 infra (nouveau, à confirmer)**             | La cible `runner` crée et `chown` `public/uploads` + `stockage` mais **PAS `wasm-modules`** (`Dockerfile:85-86`), alors que le commentaire `Dockerfile:81-84` dit explicitement que c'est requis pour que « chaque volume hérite des bonnes permissions à sa création ». Un volume Docker nommé monté sur un chemin **absent de l'image** est créé **root:root** → l'utilisateur `nextjs` (uid 1001, `Dockerfile:87`) ne peut pas y écrire → **`POST /api/modules/[id]/wasm` échouerait en EACCES/500 au premier dépôt sur un déploiement neuf**. _Statut : déduction logique forte, **non vérifiable sans Docker** (m'est interdit)._ | P2/P3                |
| R3  | Doc P3                                          | 6 fichiers documentent `/wasm-modules` (AGENTS.md, CLAUDE.md, ADR 0007, phase-2, phase-5, phase-6) → reproduction du même bug par tout lecteur.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | §2.4                 |
| R4  | Test P3                                         | `scripts/test-integration.ts:401` écrit `wasm_chemin='/wasm-modules/module-gratuit-test/1.0.0.wasm'` (absolu, incompatible avec `/app/wasm-modules`) ; aujourd'hui inoffensif car l'étape 4 ne fait que compter des lignes (l.407-414), mais cassera dès qu'un test lira réellement le fichier.                                                                                                                                                                                                                                                                                                                                        | §2.2                 |
| R5  | P3 connexe (confirmé, hors périmètre principal) | **Aucune re-validation de `wasmChemin` à la lecture** : `readFile(version.wasmChemin)` sans `startsWith(DOSSIER_WASM)` ni `path.relative` (grep `startsWith(DOSSIER                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | relative\(           | resolve(.*wasm`→ **0 hit**) ;`wasmHacheSha256`écrit à`wasm/route.ts:71` et **jamais relu** (grep → 2 hits seulement : écriture + schéma). Confirme les P3-5 / SB4 P2 des audits. | §6  |
| R6  | P3                                              | Chemin **absolu persisté en base** (`wasmChemin = /app/wasm-modules/…`) : identique en prod, mais `<racine>/wasm-modules` si `npm run dev` hors Docker → même colonne cassée d'un environnement à l'autre (audit y9ra P3-1).                                                                                                                                                                                                                                                                                                                                                                                                           | §2.2                 |
| R7  | P3                                              | `.gitignore` ne contient ni `wasm-modules`, ni `stockage/`, ni `public/uploads` → un dépôt local en dev (`<repo>/wasm-modules/*.wasm`) apparaît dans `git status` et peut être commisé par erreur.                                                                                                                                                                                                                                                                                                                                                                                                                                     | lecture `.gitignore` |
| R8  | P2 connexe (déjà signalé ailleurs)              | Anciens `${uuid}.wasm` jamais supprimés (`grep unlink` WASM → 0) + purge qui ne couvre pas `wasm-modules` (`purger-donnees-temporaires.ts:45-47`) → croissance non bornée du volume.                                                                                                                                                                                                                                                                                                                                                                                                                                                   | §2.2                 |

**AUCUNE ÉCRITURE** : ce fichier est le seul créé ; aucun fichier source, compose, Dockerfile ou doc existant n'a été modifié ; aucune commande `docker`, aucun `git add/commit`, aucun test exécuté.

---

## 6. BONUS — re-validation de `wasmChemin` après dépôt ? **NON**

- **Au dépôt** : le chemin est **construit côté serveur** — `nomFichier = ${randomUUID()}.wasm` (`wasm/route.ts:65`) puis `path.join(DOSSIER_WASM, nomFichier)` (l.71) : **aucun contrôle utilisateur**, donc pas de path traversal à l'écriture. ✔
- **À la lecture** : **aucune re-vérification** —
  - `executer/route.ts:59` et `store/.../executer/route.ts:165` : `readFile(version.wasmChemin)` **brut**, sans test d'appartenance à `DOSSIER_WASM` (grep de garde-fous → 0 hit) ;
  - `wasmHacheSha256` **n'est jamais revérifié** à l'exécution (écrit l.71, jamais lu) ;
  - le `WHERE` de l'update (`wasm/route.ts:72`) ne re-filtre pas `statut = "approuve"` (TOCTOU déjà signalé par l'audit).
- **Conclusion** : le P3-5 « re-valider `wasmChemin` après dépôt » est **confirmé** ; la mitigation naturelle serait de persister le **seul nom de fichier** et de résoudre via un helper partagé au moment de la lecture (corrige aussi R6), + `readFile` sous garde `chemin.startsWith(DOSSIER_WASM + path.sep)` + re-hachage SHA-256 avant exécution (R5/SB4).

---

## 7. PROCHAINE ACTION (ordre recommandé)

1. **Doc d'abord (correction simple, ~7 lignes)** : remplacer `→ /wasm-modules` par `→ /app/wasm-modules` dans `AGENTS.md:27`, `CLAUDE.md:112`, `docs/adr/0007-deploiement-docker-coolify.md:13`, `docs/phase-6-deploiement-production.md:8`, `docs/phase-5-deployment-checklist.md:36`, `docs/phase-2-spec-module-ged-signature.md:22`. → **C'est la réponse directe à la question de COORD1 : verdict (b), correction DOC.**
2. **Mais ne PAS s'arrêter là** :
   - **corriger `docs/deploiement-coolify-dokploy.md:153` et `:307`** (`/wasm-modules` → `/app/wasm-modules`) : c'est le seul endroit où le scénario (a) est réellement dangereux (R1) ;
   - **corriger `Dockerfile:85-86`** en ajoutant `wasm-modules` au `mkdir` + `chown` (`mkdir -p public/uploads stockage/documents stockage/chatter wasm-modules && chown -R nextjs:nodejs public/uploads stockage wasm-modules`) — **nécessite un rebuild**, à faire par un agent habilité à modifier le code (R2) ;
   - aligner `scripts/test-integration.ts:401` sur `/app/wasm-modules/...` (R4).
3. **Lot suivant (P3)** : re-validation/contenance de `wasmChemin` + re-hachage (§6), purge des anciens `.wasm` (R8), entrée `.gitignore` (R7).

---

## 8. QUESTIONS POUR COORD1

1. **Q1 — Voulez-vous que je limite mon rapport au verdict (b) pur (doc à corriger), ou que j'ajoute R2 (permissions `wasm-modules` dans le `runner`) comme P2 infra ?** Je ne peux pas le confirmer sans lancer Docker (interdit) ; il demanderait un test en environnement isolé par un agent habilité.
2. **Q2 — Qui corrige : la doc seule (agent `general`), ou doc + `Dockerfile` + `test-integration` en un seul passage ?** Le `Dockerfile` touche à la persistance : R4/R1 peuvent être faits par `general`, R2 par `devops-sec`.
3. **Q3 — Faut-il aussi ouvrir un ticket pour le P2 déjà connu « anciens binaires jamais purgés » (M24) ?** Je l'ai seulement confirmé (`unlink` absent, purge hors `wasm-modules`), sans le traiter.
4. **Q4 — Le doc Coolify/Dokploy (`docs/deploiement-coolify-dokploy.md`) est-il encore une voie de déploiement officielle ?** Si non → le mettre à jour ou le marquer « obsolète » ; si oui → c'est un **P2 actif**, pas de la doc.
