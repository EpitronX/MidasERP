# RSI4 — Sous-parallélisme par défaut (ordonnancement séquentiel non justifié)

- **Date** : 2027-01-02
- **Label** : `RSI4-sous-parallelisme-2027-01-02`
- **Périmètre** : docs/protocole coordination uniquement (`docs/coord-protocol.md`, `docs/master-directives.md`, `.opencode/agents/coord-enfant.md`, `docs/rsi-history.md`, `docs/rsi-rules.md`). Aucun `src/**`, `drizzle/**`, `scripts/**`.
- **Déclencheur** : incident réel v1.0.1 P0 (reconnu par COORD1) — sérialisation de tâches à scopes de fichiers disjoints alors que des slots agents étaient libres.
- **Méthode** : RSI 4 phases (OBSERVE → ANALYZE → FIX → VERIFY) + recherche R19 (3 axes, sources URL citées).

## 1. OBSERVE — preuves factuelles

### 1.1 Timeline incidente (v1.0.1 P0)

| Fait | Preuve / détail |
|---|---|
| P0 #2 / #3 portaient sur le **même fichier** `src/lib/ledger.ts` (+ `prorata`) | Sérialisation **légitime** (contrainte R4/G1 : 1 fichier = 1 agent max). |
| P0 #4 livré (commit `92026cc`) pendant que B8 enchaînait seul #2/#3 | B8 occupait le fil critique ledger ; #4 était sur un périmètre disjoint. |
| Dettes P1 à scopes **disjoints** existantes : (a) test `origine_id` dans `src/integration/`, (b) rate limit jeton `cles-api` dans `src/app/api/cles-api/` | Fichiers/répertoires sans intersection avec `src/lib/ledger.ts` ni entre eux. |
| Slots agents libres après chaque livraison P0 | Capacité disponible (plafond 10, G1-G10) non réaffectée. |
| 2 agents parallèles actifs sur `src/integration` et `src/app/api/cles-api` (autre fil) | Preuve qu'un dispatch parallèle disjoint était techniquement en cours au même moment — mais les dettes P1 disjointes du fil B8 n'ont pas été dispatchées. |
| Incidents modèles (429 / quota) survenus le 2027-01-01 | Ont renforcé un réflexe de prudence/sérialisation (peur de consommer du quota), alors que le quota est une contrainte de capacité, pas une dépendance de fichiers. |

### 1.2 Constat opérationnel

- **Sous-parallélisme observé** : travail disjoint sérialisé par habitude alors que des slots étaient libres.
- **Aucune règle explicite** n'imposait (i) de cartographier le graphe de dépendances fichiers avant d'ordonner, (ii) de dispatcher en parallèle les scopes disjoints, (iii) de re-mapper les slots libres après chaque livraison.
- **R4/G1** (« 1 fichier = 1 agent max ») était la seule contrainte de concurrence formalisée — nécessaire mais insuffisante (elle interdit le conflit, elle ne prescrit pas le parallélisme quand il est sûr).

## 2. ANALYZE — pattern, cause racine, impact

### 2.1 Pattern

**« Sous-parallélisme par défaut »** : en l'absence de règle de décision d'ordonnancement, le coordinateur sérialise par défaut, y compris des tâches à scopes de fichiers disjoints.

- **Confiance** : 0,85 (incident observé + reconnu par COORD1 ; mécanisme causal clair ; généralisable à tout COORDN sans règle explicite).
- **Sévérité** : Moyenne (pas de régression fonctionnelle, mais perte de débit/temps).

### 2.2 Cause racine (primaire)

**Absence de règle de décision d'ordonnancement basée sur le graphe de dépendances de fichiers.** Le protocole définissait un plafond (10) et une contrainte de conflit (R4/G1), mais pas l'obligation de maximiser le parallélisme sûr.

### 2.3 Causes contributives

1. **Vision tunnel du critical path** : concentration sur la chaîne P0 (#2→#3 sur ledger) sans re-mapping des slots libres après chaque livraison.
2. **Généralisation abusive de R4** : la contrainte « même fichier → pas en parallèle » a été étendue mentalement à « prudence → sérialiser plus largement », au-delà de son périmètre.
3. **Crainte excessive du quota partagé** : les incidents 429/quota (2027-01-01) ont biaisé la décision vers la sérialisation, alors que des rapports partiels honnêtes sont déjà prévus et que le quota ne crée pas de dépendance de données.
4. **Pas d'auto-audit de slot libre** : aucun signal n'obligeait à détecter « un agent livre + un slot est libre + du travail disjoint existe ».

### 2.4 Coût

- **Délai** : allongement du calendrier v1.0.1 (dettes P1 disjointes repoussées derrière la chaîne ledger au lieu d'être absorbées en parallèle).
- **Sous-utilisation de capacité** : slots agents gaspillés alors que le plafond (≤10) le permettait.
- **Risque de récurrence** : élevé tant que la règle n'est pas gravée (tout COORDN retombe sur l'heuristique « sérialiser par prudence »).

### 2.5 Conditions de récurrence

- Plusieurs tâches en file dont certaines partagent un fichier et d'autres non.
- Pression incident (quota/429) favorisant le réflexe conservateur.
- Coordinateur sans checklist d'ordonnancement explicite.

## 3. FIX — règle gravée (catégorie `regle`/`config`)

**Règle n°9 — « Ordonnancement par graphe de dépendances (anti sous-parallélisme) »** gravée dans :

1. `docs/master-directives.md` — section `## Directive opérateur n°9 (2027-01-02) - Ordonnancement par graphe de dépendances (anti sous-parallélisme)`.
2. `docs/coord-protocol.md` — **§11.12 « Dispatch parallèle obligatoire par scopes disjoints »** (fichier UTF-16 LE BOM, écriture via Node Buffer UTF-16LE + BOM, octets vérifiés).
3. `.opencode/agents/coord-enfant.md` — section `## Ordonnancement (obligatoire, anti sous-parallélisme)` (points a-d) pour que chaque COORDN l'applique.
4. `docs/rsi-rules.md` — règle ajoutée (catégorie regle).
5. `docs/rsi-history.md` — entrée JSONL `RSI4-sous-parallelisme-2027-01-02`.

### Contenu normatif de la règle

- **(a)** AVANT toute attribution séquentielle, cartographier les scopes de **FICHIERS** des tâches (graphe de dépendances fichier).
- **(b)** Scopes **disjoints** → **dispatch parallèle OBLIGATOIRE** (≤10, G1-G10).
- **(c)** Sérialisation UNIQUEMENT si dépendance fichier / vrai ordre — **justification tracée au bus** (`[ETAT id=X-SERIAL] raison`).
- **(d)** Re-mapper les slots libres après **CHAQUE** livraison.
- **(e)** Quota partagé ≠ raison de sérialiser (rapports partiels honnêtes prévus).
- **(f)** Auto-audit : si un agent livre pendant qu'un slot est libre ET que du travail disjoint existe → alerte COORD1.

## 4. VERIFY

- [x] Findings RSI4 rédigé (ce document).
- [x] Recherche R19 rédigée : `docs/rsi-recherches/12-rsi4-sous-parallelisme.md` (3 axes, URLs citées).
- [x] n°9 gravée dans `docs/master-directives.md`.
- [x] §11.12 gravé dans `docs/coord-protocol.md` (UTF-16 LE BOM préservé, octets vérifiés).
- [x] `coord-enfant.md` édité (section Ordonnancement a-d).
- [x] `docs/rsi-history.md` append JSONL.
- [x] `docs/rsi-rules.md` mis à jour.
- [ ] Commit unique pathspec explicite + push (preuve hash post-push en rapport final).

## 5. Scores / verdict RSI

| Dimension | Score | Justification |
|---|---:|---|
| Technique (docs) | 100 % | Règle formalisée, encodage coord-protocol préservé (UTF-16 LE BOM), aucune régression code (périmètre docs uniquement). |
| Coordination | 100 % | Cause racine traitée (règle de décision explicite) ; (a)-(f) couvrent cartographie, dispatch, traçabilité, remap, quota, auto-audit. |
| Livrabilité | 100 % (local) / conditionnée au push | Artefacts complets ; livrabilité finale = hash vérifié après push. |
| Fonctionnalité code | N/A | Aucune modification code (interdits respectés). |

**Verdict R18** : **VALIDÉ 100 %** sur le périmètre RSI4 (règle/protocole/docs). Aucun item « architecture »/migration/sécurité impliqué (catégorie `regle/config` uniquement) → pas de human-in-the-loop requis. La conformité finale dépend de la preuve push (hash).

## 6. Limites / reste à faire

- La règle est **déclarative** (protocole) : son application dépend de la discipline des COORDN/COORD1 (mitigée par l'auto-audit (f) et la trace bus `[ETAT id=X-SERIAL]`).
- Pas d'outillage automatique de calcul du graphe de dépendances (choix hors périmètre ; serait une évolution `script`, à traiter séparément si décidée).
- Les incidents quota/429 restent gérés par la chaîne de fallback modèle (addendum RSI2) — orthogonaux à l'ordonnancement, désormais explicitement non bloquants pour le parallélisme.
