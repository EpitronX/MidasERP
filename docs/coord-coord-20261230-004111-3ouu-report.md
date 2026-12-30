# Rapport de récupération — `coord-20261230-004111-3ouu-report.md` (COORD1, 2e tentative)

**Statut : RESTAURATION RÉUSSIE** — contenu plus complet retrouvé dans git (blobs `dangling`), sections réinsérées sur place.

## 1. Note de chemin

Le chemin indiqué par COORD1 (`docs/coord-coord-20261230-004111-3ouu-report.md`, avec `coord-coord-`) **n'a jamais existé** (`git ls-files` + `Test-Path` → absents). Le rapport réel et tracké est **`docs/coord-20261230-004111-3ouu-report.md`** (confirmé par `docs/phase1-heartbeat-coord-20261230-004111-3ouu.md` qui le référence). La restauration a été faite **sur place** dans ce fichier ; créer le doublon `coord-coord-…` aurait fragmenté le rapport. Ce présent fichier ne fait que consigner l'opération.

## 2. État avant restauration

- **756 lignes**, 125 104 octets, UTF-8 sans BOM, CRLF, sans newline finale — identique au blob `HEAD` (`23f7a53`), donc **0 ` M`** en `git status` : la perte était déjà committée.
- Sections présentes : notice `## INTERRUPTION — perte documentée`, audit 1 (sections racine), audits **2→8**, `## Questions pour COORD1` (a→l + m), pré-analyses **T-015 / T-017 / T-018**, section **RSI**, **Audit 30** (`mouvements`).
- Sections manquantes : **Audits 10 → 29** (20 sections ; l'**Audit 9 n'existe dans aucune version**, le numérotage saute 8 → 10).

## 3. Recherche git (lecture seule)

- `git log -- <fichier>` : 4 commits (`86bd387`, `5c5e90d`, `533e473`, `23f7a53`) — plafonnent aux audits 2→8 (515 / 641 / 681 / 756 lignes).
- `git log -S "T-015"` / `-S "Audit 8"` : hits uniquement sur ces mêmes commits.
- **`git fsck --lost-found` (blobs `dangling`) → trouvaille décisive** : 4 commits perdus portent une version **1877 lignes** contenant les Audits 10→29 :
  - **source retenue : `c9651295a993a2356c020b2215a5b4a61048167e`** (MD5 `9F1FA9832C5263B095CED3D7C741A044`, identique à `858f009`, `32ba8a6`, `93d2bcb`).
- Diff `HEAD` vs source : **1167 insertions, 46 suppressions** — les 46 suppressions sont **exclusivement** le bloc `INTERRUPTION` + question `m)` + section `Audit 30` (présents seulement dans le courant) ; tout le reste (audits 1-8, questions, pré-analyses, RSI) est **identique octet pour octet**. Aucun conflit, aucune version intermédiaire combinée (29 **et** 30) n'existe.

## 4. Restauration effectuée

- Coupure dans le courant : index 693 (`## Audit 30`), reprise dans la source : index 684 (`## Audit 10`), séparateur ligne vide ajouté à la jonction.
- **Lignes avant : 756 → après : 1950** (756 + 1194).
- `git diff --numstat` vs `HEAD` : **`1194  0`** → pur ajout, **0 suppression, 0 duplication**, aucun contenu existant modifié.
- Encodage/fins de ligne conservés : UTF-8 sans BOM (premiers octets `23 20 52`), CRLF uniforme (1949 CR / 1949 LF), sans newline finale (comme avant).
- Vérification titres : `## Audit 10` … `## Audit 29` présents une seule fois chacun, entre `## RSI vague T-028/T-029/T-030` et `## Audit 30`.

## 5. Recommandations

1. **Ne pas purger les blobs `dangling`** avant commit de cette restauration (`git gc`/`prune` détruirait l'unique copie des audits 10-29).
2. **Commit suggéré** (par COORD1, hors périmètre de ce sous-agent — git en lecture seule ici) : `docs(coord): restauration audits 10-29 du rapport 3ouu depuis blobs dangling`.
3. La notice `## INTERRUPTION — perte documentée` et la **question m)** du rapport sont désormais **obsolètes** (elles affirment « non récupérable dans git » — l'analyse initiale des 25 blobs était erronée ou incomplète) : à réécrire ou supprimer par leur auteur, je ne touche pas au travail d'autrui.
4. La section « ce qui reste » de la notice (traces `coord-log.md` / locks `lock-audit-3ouu-*`) reste valable en complément, mais n'est plus le seul relais : **`docs/conflits.md`** (tableau consolidé 3ouu, ~514 lignes) et ces locks demeurent des relais partiels utiles pour cross-checker, sans être nécessaires à la restauration.
