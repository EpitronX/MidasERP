# RSI 7b — Findings : Hygiène Workspace (junk, logs corrompus, mojibake, obsolètes)

**Date :** 2027-01-02  
**Auteur :** agent `general` (sous-agent RSI7b, session dédiée)  
**Branche :** `main` (HEAD observé au début : `38af5d1`)  
**Périmètre strict :** working tree junk ONLY. Aucune action sur git refs/branches/stashes (7a). Aucune modification de `src/**`, `drizzle/**` (sauf constat), `.github/**`, `package*`, ni des fichiers bus sauf réparation autorisée de `docs/phase1-coord-log.md`. Aucune écriture hors `docs/rsi-findings/rsi7b-hygiene-workspace-2027-01-02.md`, `docs/rsi-recherches/15b-rsi7b-workspace.md` (+ restauration `docs/rsi-rules.md`).

## Phase 1 — OBSERVE (inventaire exhaustif)

### Commandes exécutées (lecture seule)
- `git status --porcelain` (complet)
- `git status --porcelain --ignored` (premières 80 lignes, suffisant pour voir tous les `??`/`!!` pertinents)
- `Get-ChildItem -Force -Name` (racine)
- `git ls-files --error-unmatch` sur les rapports/heartbeats racine
- `git check-ignore -v` / `git ls-files` sur `drizzle/meta/0041_snapshot.json` et voisins
- Scan binaire NUL sur `docs/phase1-coord-log.md` (Node Buffer) + cartographie des runs NUL
- `git diff --unified=5 -- docs/rsi-rules.md` + `git show HEAD:docs/rsi-rules.md`
- Métadonnées (taille/date) des candidats

### Inventaire AVANT (état observé)

#### Fichiers suivis modifiés (`M`) — NE PAS TOUCHER (sauf rsi-rules.md)

| Entrée | Classe | Action RSI7b |
|---|---|---|
| `docs/coord-status.md` | B (bus/coord) | NE PAS TOUCHER |
| `docs/coord-tasks.md` | B (bus/coord) | NE PAS TOUCHER |
| `docs/heartbeat-coord-20270101-100000-B4A1.md` | B (heartbeat daemon) | NE PAS TOUCHER |
| `docs/master-directives.md` | C (doc suivi modifié, partagé) | NE PAS TOUCHER (hors périmètre) |
| `docs/phase1-coord-log.md` | B (bus/daemon) MAIS réparation NUL autorisée | **RÉPARÉ** (voir Phase 3b) |
| `docs/phase1-coord-registry.md` | B (bus/coord) | NE PAS TOUCHER |
| `docs/rsi-history.md` | INTERDIT (consolidation COORD1) | NE PAS TOUCHER |
| `docs/rsi-pending-approvals.md` | INTERDIT | NE PAS TOUCHER |
| `docs/rsi-rules.md` | C (doc suivi modifié) — régression contenu par automation (perte GV-01..GV-07, n9) | **RESTAURÉ** depuis HEAD (UTF-8 sans BOM, 0 NUL) |
| `package-lock.json` | INTERDIT (package*) | NE PAS TOUCHER |
| `package.json` | INTERDIT (package*) | NE PAS TOUCHER |
| `src/lib/limiteur-cles-api.test.ts` | D (WIP agent, src/**) | NE PAS TOUCHER |

#### Fichiers non suivis (`??`) — classification

| Entrée | Taille | Date | Classe | Risque | Action | Résultat |
|---|---:|---|---|---|---|---|
| `.rsi-debug-formation.txt` | 639 | 2027-01-01 07:56 | A junk (debug RSI) | Faible | Quarantaine | **MOVED** |
| `.rsi-debug-libfiles.txt` | 456 | 2027-01-01 07:56 | A junk | Faible | Quarantaine | **MOVED** |
| `.rsi-debug-todo.txt` | 500 | 2027-01-01 07:56 | A junk | Faible | Quarantaine | **MOVED** |
| `.vitest/` | dir | 2027-01-01 07:18 | A junk (artefact test, régénérable) | Faible | Quarantaine | **MOVED** |
| `ETAT-B7-TESTS-CRITIQUES.md` | 6941 | 2027-01-01 17:48 | A/E résidu rapport agent terminé | Faible (réversible) | Quarantaine | **MOVED** |
| `RepartitionRecettes.aux` | 171 | 2027-01-02 01:40 | A junk (artefact LaTeX) | Faible | Quarantaine | **MOVED** |
| `RepartitionRecettes.out` | 0 | 2027-01-02 01:40 | A junk (artefact LaTeX) | Faible | Quarantaine | **MOVED** |
| `RepartitionRecettes.pdf` | 58643 | 2027-01-02 01:40 | D/E WIP graphique COORDN-G (LaTeX/PDF actif) | Moyen si déplacé | **NE PAS TOUCHER** | Conservé (COORD1) |
| `RepartitionRecettes.tex` | 12299 | 2027-01-02 00:39 | D/E WIP graphique COORDN-G | Moyen | **NE PAS TOUCHER** | Conservé |
| `RepartitionRecettes_v1-9c.pdf` | 11368 | 2027-01-02 01:19 | D/E WIP graphique COORDN-G | Moyen | **NE PAS TOUCHER** | Conservé |
| `check-all-import-patterns.mjs` | 3362 | 2027-01-01 08:26 | A junk (script debug root) | Faible | Quarantaine | **MOVED** |
| `check-all-imports.mjs` | 2080 | 2027-01-01 08:19 | A junk | Faible | Quarantaine | **MOVED** |
| `check-case-sensitivity.mjs` | 1569 | 2027-01-01 08:19 | A junk | Faible | Quarantaine | **MOVED** |
| `check-encoding.ps1` | 520 | 2027-01-01 08:05 | A junk | Faible | Quarantaine | **MOVED** |
| `check-imports.js` | 714 | 2027-01-01 08:11 | A junk | Faible | Quarantaine | **MOVED** |
| `check-imports.mjs` | 850 | 2027-01-01 08:11 | A junk | Faible | Quarantaine | **MOVED** |
| `check-imports.ps1` | 818 | 2027-01-01 08:11 | A junk | Faible | Quarantaine | **MOVED** |
| `docs/W3B-1-registre-cache-audit.md` | 5554 | 2027-01-01 08:17 | A/E résidu audit W3 passé (untracked) | Faible (réversible) | Quarantaine | **MOVED** |
| `docs/W3B-2-modules-client-audit.md` | 6765 | 2027-01-01 08:16 | A/E résidu audit W3 | Faible | Quarantaine | **MOVED** |
| `docs/W3D-8-jetons-registre-audit.md` | 8280 | 2027-01-01 08:28 | A/E résidu audit W3 | Faible | Quarantaine | **MOVED** |
| `docs/W3E-3-parametres-api-routes-audit.md` | 7036 | 2027-01-01 08:32 | A/E résidu audit W3 | Faible | Quarantaine | **MOVED** |
| `docs/rsi-recherches/agent-communication-standard.md` | 2998 | 2027-01-02 01:51 | E/D récent (autre agent) | Moyen (actif potentiel) | **NE PAS TOUCHER** | Conservé (COORD1) |
| `docs/rsi-recherches/communication-directe.md` | 1474 | 2027-01-02 01:49 | E/D récent | Moyen | **NE PAS TOUCHER** | Conservé |
| `docs/rsi-recherches/coord-optimization-rsi.md` | 5521 | 2027-01-02 01:57 | E/D récent | Moyen | **NE PAS TOUCHER** | Conservé |
| `docs/rsi-recherches/coordn-g-rsi-001.md` | 3697 | 2027-01-02 02:14 | E/D récent (COORDN-G actif) | Moyen | **NE PAS TOUCHER** | Conservé |
| `docs/rsi-recherches/coordn-rsi-self.md` | 4234 | 2027-01-02 02:14 | E/D récent (COORDN-G actif) | Moyen | **NE PAS TOUCHER** | Conservé |
| `docs/rsi-recherches/da-registry.md` | 1036 | 2027-01-02 02:00 | E/D récent (graphique/DA) | Moyen | **NE PAS TOUCHER** | Conservé |
| `logo.png` | 7799 | 2027-01-02 01:36 | D WIP graphique COORDN-G | Moyen | **NE PAS TOUCHER** | Conservé |
| `output/` (contient `repartition-recettes.pdf`) | dir | récent | D WIP graphique COORDN-G | Moyen | **NE PAS TOUCHER** | Conservé |
| `photos/` (4 fichiers images) | dir | anciens | E (assets réels, non junk) | Élevé si déplacé | **NE PAS TOUCHER** | Conservé |
| `remove-bom.ps1` | 478 | 2027-01-01 08:19 | A junk (outil BOM résiduel root) | Faible | Quarantaine | **MOVED** |
| `scripts/fix-bom.mjs` | 2766 | 2027-01-01 21:35 | A junk (outil jetable BOM, cité mission) | Faible | Quarantaine | **MOVED** |
| `scripts/generate-pdf.mjs` | 12583 | 2027-01-02 01:19 | D WIP graphique COORDN-G | Moyen | **NE PAS TOUCHER** | Conservé |
| `scripts/pdf-to-png.mjs` | 832 | 2027-01-02 02:07 | D WIP graphique COORDN-G (très récent) | Moyen | **NE PAS TOUCHER** | Conservé |
| `scripts/read-pdf.mjs` | 839 | 2027-01-02 02:02 | D WIP graphique COORDN-G (très récent) | Moyen | **NE PAS TOUCHER** | Conservé |
| `scripts/scan-bom.mjs` | 3143 | 2027-01-01 21:34 | A junk (outil jetable BOM) | Faible | Quarantaine | **MOVED** |
| `templates/` (`da-*.tex`) | dir | récent | D WIP graphique COORDN-G | Moyen | **NE PAS TOUCHER** | Conservé |

#### Fichiers ignorés (`!!`) — constat (pas de déplacement hors junk évident)

| Entrée | Classe | Action |
|---|---|---|
| `.env.local` | sensible/local | NE PAS TOUCHER |
| `.husky/_/`, `.next/`, `node_modules/`, `tsconfig.tsbuildinfo` | build/deps ignorés normaux | NE PAS TOUCHER |
| `.opencode/.gitignore`, `.opencode/node_modules/`, `.opencode/package*.json` | tooling opencode local | NE PAS TOUCHER |
| `RepartitionRecettes.log` | A junk LaTeX (ignoré, présent sur disque) | **MOVED** en quarantaine |
| `build-t051.log` | A junk (build log ancien, ignoré) | **MOVED** en quarantaine |
| `docs/archive/` | archive intentionnelle (ignorée) | NE PAS TOUCHER |
| `docs/coord-automation*.log`, `docs/coord-polling*.log`, `docs/coord-responder*.log` | B (daemons/logs runtime) | NE PAS TOUCHER |
| `drizzle/meta/0036_snapshot.json` | ignoré (.gitignore `drizzle/meta`) | NE PAS TOUCHER (voir § Drizzle) |
| `drizzle/meta/0037_snapshot.json` | ignoré | NE PAS TOUCHER |
| `drizzle/meta/0040_snapshot.json` | ignoré | NE PAS TOUCHER |
| `drizzle/meta/0041_snapshot.json` | ignoré, présent sur disque (untracked/ignored) | NE PAS TOUCHER ; **décision COORD1** (voir § Drizzle) |

#### Fichiers suivis (tracked) hors working-tree modifié — constat

| Entrée | Classe | Action |
|---|---|---|
| `coord-coord-2026-12-29-060-22-2371-report.md` (racine, tracked) | A candidat (rapport coord ancien) mais **tracked** | NE PAS TOUCHER (git rm hors périmètre) → décision COORD1 |
| `heartbeat-coord-2026-12-29-060-22-2371.md` (racine, tracked) | A candidat (heartbeat ancien) mais **tracked** | NE PAS TOUCHER → décision COORD1 |

## Phase 2 — ANALYZE (R19)

Recherche en ligne réalisée (3 axes) : quarantaine sûre/réversible, corruption log NUL/UTF-16, hygiène artefacts ignorés. Sources et synthèse dans `docs/rsi-recherches/15b-rsi7b-workspace.md`.

**Principes appliqués :**
- Quarantaine datée réversible, jamais de suppression dure ; manifeste implicite = table ci-dessus + liste des moves.
- Classification avant action ; ambigu/actif → conserver + escalade COORD1.
- Pour log corrompu : préserver l'original en copie quarantaine, conserver les parties UTF-8 lisibles, ne pas « strip tous les NUL » globalement sur un contenu mixte, reconstruire un fichier UTF-8 propre sans BOM, vérifier 0 NUL.
- Artefacts régénérables (aux/out/log LaTeX, .vitest, debug scripts) = haute confiance ; assets/scripts de production graphique actifs = KEEP.

## Phase 3 — FIX (sans risque)

### 3a. Quarantaine (réversible)

- Dossier créé : `C:\Users\hj\AppData\Local\Temp\opencode\quarantine-cleanup-2027-01-02\`
- **23 éléments déplacés** (Move-Item, aucun Remove-Item) :

1. `.rsi-debug-formation.txt` → quarantaine
2. `.rsi-debug-libfiles.txt` → quarantaine
3. `.rsi-debug-todo.txt` → quarantaine
4. `.vitest/` (dir) → quarantaine
5. `check-all-import-patterns.mjs` → quarantaine
6. `check-all-imports.mjs` → quarantaine
7. `check-case-sensitivity.mjs` → quarantaine
8. `check-encoding.ps1` → quarantaine
9. `check-imports.js` → quarantaine
10. `check-imports.mjs` → quarantaine
11. `check-imports.ps1` → quarantaine
12. `remove-bom.ps1` → quarantaine
13. `scripts/fix-bom.mjs` → `scripts__fix-bom.mjs` en quarantaine
14. `scripts/scan-bom.mjs` → `scripts__scan-bom.mjs` en quarantaine
15. `build-t051.log` → quarantaine
16. `RepartitionRecettes.aux` → quarantaine
17. `RepartitionRecettes.out` → quarantaine
18. `RepartitionRecettes.log` (ignoré) → quarantaine
19. `ETAT-B7-TESTS-CRITIQUES.md` → quarantaine
20. `docs/W3B-1-registre-cache-audit.md` → `docs__W3B-1-registre-cache-audit.md`
21. `docs/W3B-2-modules-client-audit.md` → `docs__W3B-2-modules-client-audit.md`
22. `docs/W3D-8-jetons-registre-audit.md` → `docs__W3D-8-jetons-registre-audit.md`
23. `docs/W3E-3-parametres-api-routes-audit.md` → `docs__W3E-3-parametres-api-routes-audit.md`

+ 1 copie de sécurité du log corrompu : `phase1-coord-log.CORRUPTED-2027-01-02.md` (247127 octets, état au moment du backup).

### 3b. Réparation `docs/phase1-coord-log.md` (AUTORISÉE)

**Constat binaire (avant) :**
- Taille observée initiale : 245771 octets (puis 247127 au moment du backup — append daemon concurrent, attendu).
- NUL bytes : **8293** (8293 runs de 1 octet), tous dans la plage `211593..243110` (zone ~31,5 Ko).
- Motif : majoritairement UTF-16LE interlacé (`char, 0`) mais **mixte/non proprement décodable** (8458 paires non-alternantes sur 15759 ; contenu décodé partiellement lisible mais bruité/mojibake). => reconstruction par désentrelacement jugée **trop risquée**.
- Tête (0..211592) : UTF-8 propre, 0 NUL.
- Queue (243111..EOF) : UTF-8 propre, 0 NUL, contient messages récents dont `coordg-connect-001` et `PREUVE id=TAG-V1.0.1` / `CI 246 ... head_sha=17ae9df11`.

**Action (réversible, sans commit) :**
1. Copie de sécurité du fichier corrompu → `quarantine-cleanup-2027-01-02/phase1-coord-log.CORRUPTED-2027-01-02.md`.
2. Reconstruction : `head(0..211592)` + marqueur audit + `tail(243111..EOF)`.
   - Marqueur inséré : `# Log reconstitué 2027-01-02 — zone NUL archivée en quarantaine (RSI7b)` + offsets + chemin archive.
3. Écriture Node `fs.writeFileSync` (Buffer, UTF-8 sans BOM, pas de Set-Content — GV-04 respecté).
4. Vérification post-écriture : **taille 215989 octets, 0 NUL**, queue lisible conservée (marqueurs `TAG-V1.0.1`, `CI 246`, `coordg-connect-001` présents).

**Note race daemon :** le fichier a grandi pendant l'intervention (append daemon). La sauvegarde a capturé l'état 247127 ; la reconstruction a conservé la queue jusqu'à EOF de cet état. Un append concurrent ultérieur reste possible (fichier bus) ; le daemon reprendra normalement.

**Statut :** log réparé (0 NUL). Fichier NON committé (convention bus/daemon).

### 3c. Mojibake / régression `docs/rsi-rules.md`

- **Constat mission vs réalité :** la mission mentionnait un « mojibake dernière ligne (RSI4/§11.13) ». À l'inspection, le fichier de travail (138 octets) ne contenait plus de mojibake visible mais avait subi une **perte de contenu** (écrasement par automation/rsi-loop) : il ne restait que l'en-tête + 1 règle, tandis que HEAD contenait 8 règles (n9 + GV-01..GV-07). Le diff `M` confirmait la suppression des lignes GV/n9.
- **Action :** restauration du contenu HEAD (source non ambiguë) via `git show HEAD:docs/rsi-rules.md` puis `fs.writeFileSync` UTF-8 sans BOM (GV-04). Pas de Set-Content.
- **Vérification :** 2012 octets, 0 NUL, pas de BOM, fin de fichier = règle GV-07 intacte. `git diff -- docs/rsi-rules.md` redevient vide (retour à HEAD) — donc aucun commit nécessaire pour ce fichier (le dommage était local/non commité).

### 3d. Drizzle snapshots (`drizzle/meta/`)

- `drizzle/meta` est **ignoré** par `.gitignore` ligne 13 (`drizzle/meta`).
- Snapshots trackés : `0034_snapshot.json`, `0035_snapshot.json` (seulement). `0038` n'est pas sur disque/tracké.
- Présents sur disque mais **ignorés/untracked** : `0036_snapshot.json`, `0037_snapshot.json`, `0040_snapshot.json`, `0041_snapshot.json`.
- **Aucune action.** `0041` existe sur disque mais est ignoré (pas « manquant »). Pas de `git add` (interdit par périmètre + règle mission « NE COMMITTE PAS »). Décision COORD1 si la convention veut les tracker.

### 3e. Git refs/branches/stashes

Aucune action (périmètre 7a).

## Phase 4 — VERIFY

### Statut git après intervention (`git status --porcelain`)
Entrées restantes (attendues) :
- `M docs/coord-status.md` (bus, intact)
- `M docs/coord-tasks.md` (bus, intact)
- `M docs/heartbeat-coord-20270101-100000-B4A1.md` (bus, intact)
- `M docs/master-directives.md` (partagé, intact)
- `M docs/phase1-coord-log.md` (bus, **réparé** 0 NUL, non commité)
- `M docs/phase1-coord-registry.md` (bus, intact)
- `M docs/rsi-history.md` (interdit, intact)
- `M docs/rsi-pending-approvals.md` (interdit, intact)
- `M package-lock.json` / `M package.json` (interdit, intact)
- `M src/lib/limiteur-cles-api.test.ts` (WIP autre agent, intact)
- `?? docs/rsi-findings/rsi7b-hygiene-workspace-2027-01-02.md` (mon livrable)
- `?? docs/rsi-recherches/15b-rsi7b-workspace.md` (mon livrable)
- `?? RepartitionRecettes.pdf/.tex/_v1-9c.pdf` (graphique COORDN-G, conservé)
- `?? docs/rsi-recherches/agent-communication-standard.md` etc. (6 fichiers, autres agents, conservés)
- `?? logo.png`, `?? output/`, `?? photos/`, `?? templates/` (conservés)
- `?? scripts/generate-pdf.mjs`, `pdf-to-png.mjs`, `read-pdf.mjs` (graphique, conservés)

**Disparus du statut (quarantainés) :** les 23 éléments A/E listés en §3a + `RepartitionRecettes.log`/`build-t051.log` + `.rsi-debug-*` + `.vitest/` + `check-*`/`remove-bom.ps1` + `scripts/fix-bom.mjs`/`scan-bom.mjs` + `ETAT-B7-TESTS-CRITIQUES.md` + 4 audits W3.

**`docs/rsi-rules.md` n'apparaît plus en `M`** (restauré à HEAD, diff vide).

### Vérification log
- Scan binaire : **0 octet NUL**.
- Encodage UTF-8 lisible (queue conservée, marqueur présent).
- Contenu récent conservé (connect COORDN-G, PREUVE TAG-V1.0.1, CI 246).

### CI / push (GV-01/GV-02)
- Seuls mes 2 docs seront commités/poussés (pathspec). `rsi-rules.md` revenu à HEAD => non inclus. `phase1-coord-log.md` non commité.
- Vérification post-push à faire : `git log origin/main --oneline -1` (consigné dans le rapport final).

## Éléments EN ATTENTE décision COORD1 (aucune action prise)

1. **`docs/rsi-recherches/` (6 fichiers, non 14*)** : `agent-communication-standard.md`, `communication-directe.md`, `coord-optimization-rsi.md`, `coordn-g-rsi-001.md`, `coordn-rsi-self.md`, `da-registry.md` — récents (2027-01-02 01:49–02:14), possiblement actifs (COORDN-G). Les garder/committer/archiver ?
2. **Chaîne graphique COORDN-G non suivie** : `logo.png`, `output/`, `photos/`, `templates/`, `RepartitionRecettes.tex/pdf/v1-9c.pdf`, `scripts/generate-pdf.mjs|pdf-to-png.mjs|read-pdf.mjs` — travail graphique/DA actif visible dans le log. Ne pas déplacer ; décider du sort (commit, .gitignore, ou rangement).
3. **Rapports/heartbeats trackés à la racine (anciens, 2026-12-29)** : `coord-coord-2026-12-29-060-22-2371-report.md`, `heartbeat-coord-2026-12-29-060-22-2371.md` — candidats A mais trackés (nécessite décision + git rm). 
4. **`drizzle/meta/0041_snapshot.json` (et 0036/0037/0040)** : présents sur disque, ignorés par `.gitignore` (`drizzle/meta`). 0034/0035 sont trackés (exception historique). Confirmer convention : faut-il force-add 0041 / nettoyer les ignorés ?
5. **`docs/rsi-rules.md` — régression par automation** : la réécriture destructive venait de `scripts/rsi-loop.ts` (règle auto-appliquée qui a tronqué le fichier). Restauré localement à HEAD (donc plus de diff). **Action COORD1 recommandée** : durcir `rsi-loop.ts` pour qu'il ne remplace pas le fichier entier / qu'il préserve les règles existantes (sinon la perte se reproduira).
6. **`docs/phase1-coord-log.md`** : réparé sur disque, mais le daemon continue d'appendre ; le fichier reste `M` non commité. Confirmer qu'on ne doit jamais le committer (convention actuelle respectée).
7. **`src/lib/limiteur-cles-api.test.ts` modifié** (M) : WIP d'un autre agent — non touché.
8. **Fichiers bus modifiés (coord-status/tasks/registry/heartbeat/master-directives/rsi-history/rsi-pending-approvals)** : intacts, non touchés.

## Scores (estimation)

| Axe | Avant | Après | Commentaire |
|---|---:|---:|---|
| Propreté working tree (junk résiduel) | 35/100 | 80/100 | 23 éléments junk/debug/LaTeX-temp/audits W3 passés mis en quarantaine ; restent les artefacts graphique actifs + 6 docs recherche autres agents (volontairement conservés) |
| Intégrité log coord | 20/100 | 90/100 | 8293 NUL éliminés, tête+queue conservées, backup en quarantaine, 0 NUL vérifié (risque résiduel : race append daemon) |
| Hygiène docs/règles | 40/100 | 85/100 | `rsi-rules.md` restauré (perte contenu corrigée) ; cause racine (rsi-loop overwrite) non corrigée (hors périmètre code) |
| Risque de perte | 70/100 | 95/100 | Aucune suppression dure, tout réversible en quarantaine |
| **Global hygiène workspace (périmètre 7b)** | **41/100** | **88/100** | Amélioration nette sans action destructive |

## Limites / honnêteté
- Je n'ai pas pu garantir l'absence de race avec les daemons sur `phase1-coord-log.md` (fichier bus vivant) ; backup + reconstruction atomique côté contenu, mais une écriture daemon intercalée reste théoriquement possible.
- Les 6 docs `rsi-recherches` récents d'autres agents n'ont pas été déplacés par prudence (actifs). Idem chaîne graphique COORDN-G.
- Pas de commit du log (interdit par convention). Pas d'append rsi-history (interdit). 
- `rsi-rules.md` : "mojibake" annoncé par la mission non observé à l'état actuel ; problème réel = perte de contenu par automation, corrigé par restauration HEAD. Cause racine à traiter dans `scripts/rsi-loop.ts` (décision COORD1).
- Aucune modification git refs/branches/stashes.
