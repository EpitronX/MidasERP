# Audit de cohérence du bus — SLOT 10/10 (Vague 1)

- **Auteur** : subagent slot 10/10, coordinateur COORD2 `coord-20261230-194902-a7f3`
- **Date d'exécution (UTC)** : `2026-12-30T20:04:11Z` → `2026-12-30T20:15:03Z`
- **Branche** : `phase-2-conception-design` (HEAD `9a0c717 docs(rsi): consolidation vague 3`)
- **Mode** : **lecture seule absolue** — aucun fichier modifié hors ce rapport, aucun commit/push, aucun changement de branche, aucun sous-agent lancé.
- **Statut** : **AUDIT FAIT**

> **Avertissement de méthode** : les fichiers de bus sont **réécrits en continu pendant l'audit** (le log a grandi de 100 821 à 108 520 octets et `coord-tasks.md` a été tronqué/réécrit de 95 629 à 77 524 octets entre deux lectures). Chaque chiffre ci-dessous est un **instantané horodaté** ; les relevés diffèrent légèrement d'une mesure à l'autre.

---

## 1. Octets NUL — **CONFIRMÉ (gravité : CRITIQUE)**

### 1.1 `docs/phase1-coord-log.md`

| Mesure                       | Valeur (instantané 20:15:03Z)                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Taille totale                | 108 520 octets (100 821 octets au premier scan à 20:04, croissance continue)                                       |
| Nombre d'octets NUL (`0x00`) | **916** — **confirmé**                                                                                             |
| Bloc                         | **continu, offsets 91014 → 91929** (916 octets d'affilée) — offset ~91014 du signalement **confirmé au byte près** |
| Début du bloc                | juste après une ligne se terminant par `…ACK e9ad absent \| EN_COURS\n`                                            |
| Fin du bloc                  | suivi de `\n\| REPORT \| 2026-12-30T21:20:00Z \| COORD2-RSI…`                                                      |
| Décodage UTF-8 strict        | **OK** (`UTF8Encoding($false,$true)` ne lève aucune exception) : NUL est un octet UTF-8 valide                     |

**Lisible en UTF-8 ? OUI**, mais le bloc NUL corrompt l'affichage : tout outil lisant le fichier entier rencontrera ~916 caractères nuls en milieu de table (au milieu de la section « RSI post-vague »), ce qui peut tronquer une lecture `Get-Content`/parseur selon l'outil.

### 1.2 `docs/coord-tasks.md` — signalement divergent : **INFIRMÉ sur le principe**

| Source                                                       | Taille | NUL     | Bloc          |
| ------------------------------------------------------------ | ------ | ------- | ------------- |
| **Disque** (20:04:11Z)                                       | 91 601 | **998** | 90320 → 91317 |
| **Disque** (20:08:21Z, après réécriture par un autre acteur) | 77 524 | **998** | 76214 → 77211 |
| **`git show HEAD:docs/coord-tasks.md`**                      | 90 737 | **998** | 89456 → 90453 |

- Le signalement « 998 NUL dans git HEAD vs **0 sur disque** » est **FAUX côté disque** : le fichier **contient bien 998 octets NUL sur disque**, exactement comme dans HEAD.
- **Confirmé** : 998 NUL dans git HEAD.
- Le **décalage d'offset** entre HEAD (89456) et disque s'explique par les réécritures concurrentes du working tree (le bloc glisse avec les insertions/suppressions au-dessus).
- UTF-8 strict : **OK** sur disque également.
- **Gravité : CRITIQUE** — corruption binaire identique dans les deux fichiers de bus principaux, bloc contigu de ~1 Ko (probablement un tronçon copié depuis un fichier binaire ou un `write` avec tampon mal dimensionné).

---

## 2. Doublon registry `coord-20261230-025006-m3d7` — **CONFIRMÉ (gravité : MAJEURE)**

Fichier `docs/phase1-coord-registry.md` (instantané 20:09Z, taille 22 234 octets, 0 NUL, UTF-8 OK) :

| Ligne   | Statut affiché                                                                                                                                                       |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L65** | `\| coord-20261230-025006-m3d7 \| 2026-12-30T02:50:06+01:00 \| doublon (ID conservé : ligne la plus récente en fin de table, 2026-12-30T18:25:00+01:00) \| …`        |
| **L86** | `\| coord-20261230-025006-m3d7 \| 2026-12-30T18:25:00+01:00 \| libre - veille, 3 audits P1 livrés (0 P1/3 P2/9 P3), vivier saturé, ACK COORD1 absent pour m3d7 \| …` |

- **Confirmé** : 2 occurrences, statuts **contradictoires** (`doublon` vs `libre - veille`).
- **Amplification du constat** : le problème n'est pas isolé — **27 IDs sur 52 sont en double** dans ce registry (79 lignes d'ID, 52 uniques), dont `coord-20261230-025001-9hol`, `coord-20261230-024941-lcln`, `coord-20261230-014917-e9ad`, `coord-20261230-125747-k3m9`, `coord-20261230-144137-efje`, etc.
- **`docs/phase1-coord-registry.json`** : `m3d7` aussi en double (**L282** et **L354**), avec statuts divergents (`"actif - actif (ACK COORD1 Acmis)…"` vs `"actif - audit P1 src/lib/api.ts livré…, lock libéré"`), + 3 autres IDs en double (`-`, `coord-20261230-024941-lcln`, `coord-20261230-014927-l79q`, `coord-20261230-014953-g2xx`).
- **Note d'état** : `docs/coord-registry.md` (l'autre registry) ne contient `m3d7` qu'**une fois (L49)** — état sain.

---

## 3. Commit « fantôme » `b2f4f45` — **INFIRMÉ comme fantôme ; incohérence reformulée (gravité : MINEURE)**

| Vérification                                                      | Résultat                                                                                                                                                    |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git cat-file -t b2f4f45`                                         | **`commit`** — le commit **existe**                                                                                                                         |
| `git log --oneline --all \| findstr b2f4f45`                      | **présent** : `b2f4f45 test(t-048h): demandes-amelioration - plafond 429/431, auth, MATRICE + lock`                                                         |
| `git merge-base --is-ancestor b2f4f45 HEAD`                       | **exit 0** → **ancêtre de HEAD**, pas orphelin                                                                                                              |
| Date                                                              | `2026-12-30 20:36:43 +0100` (= 19:36:43Z)                                                                                                                   |
| Fichiers touchés                                                  | `docs/lock-t048h-demandes-amelioration.md` + `src/app/api/public/demandes-amelioration/route.test.ts` (**2 fichiers, 254 insertions**) — **PAS `route.ts`** |
| `git log -1 -- src/app/api/public/demandes-amelioration/route.ts` | **`5ba1d86`** (T-048e, rate-limit 429) — **confirmé**                                                                                                       |

**Verdict** : `b2f4f45` **n'est pas un commit fantôme** (existe, atteignable, sur la branche). La nuance est que `coord-tasks.md` L151 décrit correctement cette répartition : « COMMIT `b2f4f45` (test colocalisé…) ; plafond/429/431 livrés par T-048e (`5ba1d86`) ». Le constat de départ reposait sur une comparaison `route.ts` vs commit de test : **les deux hashes sont tous deux réels et le fichier de tâches les attribue déjà correctement**. Aucune correction requise ; signalé à titre informatif.

---

## 4. Locks orphelins / incohérences lock ↔ tâche — **CONFIRMÉ (gravité : MAJEURE)**

Instantané 20:14:17Z. 144 fichiers `docs/lock-*.md` : ~92 `libéré` (dont variantes longues), **13 `locké`**, **30 sans champ `statut` exploitable**, 1 `annulé`, 1 `payé`.

### 4.1 Lock `locké` mais tâche `FAIT` / livrée (ou absente de la file)

| Lock (statut)                               | Tâche dans `coord-tasks.md`                                                                                     | Incohérence                                                                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `lock-t048e-p21-post-ecriture.md` (`locke`) | **T-048e = FAIT** (L148, L154, L252 — 3 lignes)                                                                 | **Lock actif sur tâche FAIT** — le lock lui-même le reconnaît (« tache T-048e est FAIT (5ba1d86) → signalé, non bloquant ») |
| `lock-t049-commandes-payee.md` (`locké`)    | **aucune ligne T-049** dans la file (note L148 : « T-049 déjà pris… livraisons consignées dans rapport 2783 »)  | **Lock actif, tâche jamais tableautée** ; livraison annoncée en note seulement                                              |
| `lock-t050-universign-timeout.md` (`locké`) | **aucune ligne T-050** ; note L153 (T-051) : « timeout déjà livré selon rapport 2783, **lock encore `locké`** » | **Lock actif sur livraison déjà consignée** — incohérence explicitement reconnue dans le fichier lui-même                   |
| `lock-audit-4035-stripe-lib.md` (`locké`)   | aucune tâche correspondante                                                                                     | Lock d'audit orphelin                                                                                                       |
| `lock-audit-hdz4-push.md` (`locké`)         | aucune tâche correspondante                                                                                     | Lock d'audit orphelin                                                                                                       |
| `lock-audit-v0hf-budget-id.md` (`locké`)    | aucune tâche correspondante                                                                                     | Lock d'audit orphelin                                                                                                       |

### 4.2 Inverse : tâche non `FAIT` mais lock absent ou double ligne

| Tâche             | Lignes (instantané 20:14)                                            | Lock                                                                          | Incohérence                                                                                                                                     |
| ----------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **T-048d**        | **L147 `A_FAIRE`** + **L153 `BLOQUE (fix absent, escalade parent)`** | `lock-t048d-paiement-preuve-e9ad.md` = `locké` (posé 19:34:51Z par e9ad)      | **Doublon de ligne avec statuts contradictoires** ; la ligne L147 dit « libre (lock à créer par le preneur) » alors que le lock **existe déjà** |
| **T-048f**        | **L149 `FAIT`** + **L155 `EN_COURS`**                                | locks libérés (`lock-t048f-*`)                                                | **Doublon de ligne, statuts contradictoires**                                                                                                   |
| **T-048b**        | L144 `A_FAIRE`                                                       | `lock-t048b-brevo-quota-cle-interne.md` = `locké (BLOQUÉ — arbitrage COORD1)` | Lock actif sur tâche `A_FAIRE` (documenté : attente d'arbitrage — **cohérent mais fragile**)                                                    |
| **T-045**         | L139 `BLOQUE (fix absent, escalade parent)`                          | `lock-t045.md` = `locké` (19:14:37+01:00)                                     | Cohérent (bloqué = lock maintenu)                                                                                                               |
| **T-046b**        | L141 `EN_COURS`                                                      | `lock-t046b-banniere-r3x9.md` = `locké`                                       | Cohérent                                                                                                                                        |
| **T-048g**        | L150 `EN_COURS` (2× — même ligne listée deux fois par extraction)    | `lock-t048g-openreplay.md` = `locké`                                          | Cohérent                                                                                                                                        |
| **T-049 / T-050** | **aucune ligne**                                                     | locks `locké`                                                                 | Voir 4.1                                                                                                                                        |

### 4.3 Autres doublons de lignes de tâches détectés

`coord-tasks.md` contient des **lignes dupliquées** : **T-007** (L29 + L31, `FAIT`/`FAIT`), **T-048e** (3×), **T-048f** (2×, divergents), **T-048d** (2×, divergents), **T-048g** (2×), **T-048h** (2×). Les paires **T-048d** et **T-048f** sont les seules **divergentes** (statuts opposés).

**Bilan section** : **6 locks actifs sans tâche `FAIT` cohérente** (dont 3 sur tâches déjà livrées/absentes) + **2 doublons de tâches à statuts opposés** (T-048d, T-048f).

---

## 5. Horodatages futurs — **CONFIRMÉ (gravité : MAJEURE)**

- **Heure réelle système (UTC)** au début : `2026-12-30T20:04:11Z` ; fin : `2026-12-30T20:15:03Z`.
- **12 lignes** du log portent un horodatage **postérieur à l'heure réelle** (dérive maximale **+65 min**).

**Les 3 lignes les plus futures** (instantané 20:15:03Z) :

1. `2026-12-30T21:20:00Z` — `| REPORT | … | COORD2-RSI | T-033 erreurs (session slot 8) | FAIT — commit c822cc5…` (**+65 min**)
2. `2026-12-30T21:00:00Z` — `| RSI POST-VAGUE 1 | … | COORD2-RSI | Vague 1 — 7/10 FAIT…` (**+45 min**)
3. `2026-12-30T20:55:00Z` — `| REPORT | … | coord-20261230-154130-2783 | src/components/banniere-consentement-suivi.tsx | T-046b…` (**+40 min**, 2 occurrences à 20:55)

Puis `20:30:00Z` (×2, coord-20261230-154130-2783), et d'autres. **Dérive d'horodatage entre acteurs confirmée** : plusieurs acteurs écrivent `+40 à +65 min` d'avance (heure locale suffixée `Z` ou valeur planifiée, cf. causes déjà documentées dans `lock-rapport-bus-horodatages-20261230.md` et `lock-t050-universign-timeout.md` : « heure locale suffixée Z »).

---

## 6. Formats hétérogènes du log — **CONFIRMÉ (gravité : MINEURE)**

Instantané **20:15:03Z** — `docs/phase1-coord-log.md`, 485 lignes :

| Variante                                                                      | Compte                                                                                                                                                                   |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lignes **avec `\|` initial**                                                  | **290**                                                                                                                                                                  |
| Lignes **sans `\|`** (format « brut »)                                        | **187**                                                                                                                                                                  |
| Lignes vides                                                                  | 9                                                                                                                                                                        |
| `type=CONNECT` (et autres `type=X`)                                           | **62 lignes avec `type=`** (dont **37 `type=CONNECT`**) ; variants : `type=CONNECT` 37, `type=REPORT` 4, `type=FIX` 4, `type=ACK` 2, `type=NETTOYAGE` 1, `type=UPDATE` 1 |
| Token brut en 1re colonne (`REPORT \|`, `AUDIT \|`, `TASK \|`, `CONNECT \|`…) | **162** (dont `REPORT` 98, `AUDIT` 25, `TASK` 10, `CONNECT` 6, `WAIT` 5, `RSI` 3…)                                                                                       |
| Fuseau **`Z`** (UTC)                                                          | **220**                                                                                                                                                                  |
| Fuseau **`+01:00`**                                                           | **140**                                                                                                                                                                  |
| Date **sans offset** (`AAAA-MM-JJ HH:MM:SS`, espace)                          | **55**                                                                                                                                                                   |

**Trois axes d'hétérogénéité** : (a) délimiteur `|` absent sur ~39 % des lignes ; (b) marqueur de type `type=X` (62) vs token brut en colonne 1 (162) — `CONNECT` s'écrit donc **deux façons** (37 vs 6) ; (c) trois formats d'heure (`Z`, `+01:00`, sans offset). Un parseur unique du log échouera sur la majorité des lignes.

---

## 7. Rapports orphelins — **CONFIRMÉ (gravité : MINEURE)**

- **85 fichiers** `docs/coord-*report*.md` ; **27 ne sont référencés dans aucun** de `phase1-coord-registry.md`, `phase1-coord-registry.json` ni `phase1-coord-log.md`.

**Les plus récents (mtime)** :

| Fichier                                                                                                                   | Dernière écriture           | Réf. ailleurs dans `docs/`                                              |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------- |
| `coord-coord-20261230-161304-23VR-report.md`                                                                              | 2026-12-30T21:09:34 (local) | 7 fichiers                                                              |
| `coord-20261230-160431-c411-report.md`                                                                                    | 2026-12-30T21:08:41         | **53 fichiers** (très référencé, mais **absent du registry et du log**) |
| `coord-2783-report-backup.md`                                                                                             | 2026-12-30T21:04:50         | backup explicite                                                        |
| `coord-t046b-audit-report.md`                                                                                             | 2026-12-30T20:51:33         | —                                                                       |
| `coord-t048h-audit-report.md`, `coord-t045-audit-report.md`, `coord-t048d-audit-report.md`, `coord-t048a-audit-report.md` | 2026-12-30T20:34:46         | —                                                                       |

Autres orphelins (plus anciens) : 8 rapports du `2026-12-29`, `coord-coord-20261230-004111-3ouu-report.md`, `coord-coord-20261230-010210-cvc4-report.md`, `coord-coord-20261230-010236-bng9-report.md`, `coord-coord-20261230-013902-nluo-report.md`, `coord-hygiene-vague2-report.md`, `coord-t048*-audit-report.md` (5), `coord-cloture-coord--20261230-report.md`.

**Remarque** : le cas `c411` est le plus significatif — un rapport massivement cité par les locks et audits mais **jamais enregistré dans le registry ni le registre de log**.

---

## 8. Fichiers de bus modifiés non committés — **CONFIRMÉ (gravité : MAJEURE)**

`git status --porcelain -- docs/` (instantané 20:13Z) : **134 entrées** — **53 modifiées (`M`)** + **81 non suivies (`??`)**.

**Fichiers de bus modifiés non committés** (les plus sensibles) :

```
M docs/phase1-coord-log.md          ← contient les 916 NUL
M docs/phase1-coord-registry.md     ← contient les doublons m3d7
M docs/coord-tasks.md               ← contient les 998 NUL + doublons T-048d/f
M docs/coord-log.md
M docs/coord-registry.md
M docs/coord-status.md
M docs/coord1-report.md
M docs/master-directives.md
M docs/handoff-coordinateurs.md
M docs/conflits.md
M docs/heartbeat-coord-20261230-153132-hdz4.md
M docs/heartbeat-coord-20261230-160429-4b17.md
M docs/heartbeat-coord-20261230-160431-c411.md
M docs/lock-t048e-api-publique-ratelimit.md
M docs/lock-t048e-limiteur-api-publique.md
M docs/lock-audit-3ouu-adherents-route.md
M docs/lock-audit-3ouu-billets-route.md
(+ 11 autres locks, 13 heartbeats phase1, 5 rapports coord)
?? docs/lock-coord-tasks.md / lock-coord-git.md   ← locks sur fichiers de bus non suivis
?? ~60 locks d'audit + 4 heartbeats + rapports (dont ce rapport)
```

**Tout le travail de la Vague 1 sur le bus est non committé** ; HEAD (`9a0c717`) ne reflète pas l'état réel du working tree.

---

## Synthèse des anomalies

| Gravité      | #                                                                                          | Anomalies                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **CRITIQUE** | **2**                                                                                      | (1) 916 NUL contigus dans `phase1-coord-log.md` @91014-91929 ; (2) 998 NUL dans `coord-tasks.md` (disque **et** HEAD)                                                                                                                                                                                                                                                                                              |
| **MAJEURE**  | **4**                                                                                      | (3) 27 IDs en double dans `phase1-coord-registry.md` (m3d7 L65/L86 `doublon` vs `libre`) + 5 IDs en double dans le JSON ; (4) 6 locks actifs incohérents (T-048e FAIT, T-049/T-050 sans ligne, 3 locks d'audit orphelins) + 2 doublons de tâches divergents (T-048d, T-048f) ; (5) 12 lignes du log horodatées dans le futur (jusqu'à +65 min) ; (6) 134 fichiers `docs/` non committés (bus entier non versionné) |
| **MINEURE**  | **3**                                                                                      | (7) formats de log hétérogènes (290/187 délimiteur, 62/162 type, 220/140/55 fuseaux) ; (8) 27 rapports orphelins (dont `c411` cité 53×) ; (9) 30 locks sans champ `statut` exploitable                                                                                                                                                                                                                             |
| **INFIRMÉ**  | **2**                                                                                      | « 0 NUL sur disque pour `coord-tasks.md` » (FAUX : 998 sur disque) ; « commit fantôme `b2f4f45` » (existe, ancêtre de HEAD, attribution déjà correcte dans `coord-tasks.md`)                                                                                                                                                                                                                                       |
| **TOTAL**    | **9 anomalies confirmées** (2 critiques, 4 majeures, 3 mineures) + 2 signalements infirmés |

---

## Questions pour COORD1

1. **NUL (critique)** : faut-il une réparation `phase1-coord-log.md` / `coord-tasks.md` (suppression du bloc `0x00` à offset 91014-91929 respectivement 76214-77211) ? Qui a le périmètre d'écriture — les fichiers étant verrouillés/protégés, une réparation demande une autorisation explicite.
2. **Registry** : 27 IDs en double dans `phase1-coord-registry.md` — faut-il un dédoublonnage scripté (garder la ligne la plus récente, comme déjà indiqué en L65) et une règle d'unicité imposée aux prochains writers ?
3. **Locks T-049/T-050** : livraisons consignées dans `coord-coord-20261230-154130-2783-report.md` mais locks encore `locké` et aucune ligne de tâche — libération + création des lignes T-049/T-050, ou annulation ?
4. **Doublons T-048d / T-048f** : lequel fait foi (`A_FAIRE` vs `BLOQUE` ; `FAIT` vs `EN_COURS`) ? T-048f a deux affirmations opposées sur la même cible.
5. **Horodatages futurs (+40 à +65 min)** : confirmer que la règle « `new Date().toISOString()` uniquement » (arbitrage L5 de `coord-tasks.md`) doit être réappliquée aux 12 lignes concernées, et par qui.
6. **Commit du bus** : tout le bus (134 fichiers `docs/`) est non committé — faut-il un commit de consolidation dédié après réparation des NUL, pour figer un état sain avant la suite ?
7. **30 locks sans `statut`** : les considérer comme `libéré` (nettoyage) ou exiger un champ `statut` systématique ?

---

**Statut : AUDIT FAIT** — lecture seule respectée, aucune écriture hors `docs/coord-a7f3-slot10-coherence-bus.md`.
