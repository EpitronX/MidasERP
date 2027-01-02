# RSI9 — Affinage de la calibration ETA (2027-01-02)

**Mission** : « rsi eta, stp affine stp » (directive opérateur).  
**Périmètre** : `docs/master-directives.md` (section directive n°10 — base de calibration ONLY), `docs/coord-protocol.md` (§11.14, UTF-16 LE BOM), ce finding, `docs/rsi-recherches/17-rsi9-eta-calibration.md`.  
**Aucune modification** : `docs/rsi-history.md`, `docs/rsi-rules.md`, `docs/rsi-pending-approvals.md`, `docs/rsi-findings/rsi6*/rsi7*/rsi8*`, `src/**`, `.github/**`, `TERMINE/README`.

---

## 1. OBSERVE — données réelles mesurées (11 missions, 2027-01-02)

Sources : mesures fournies par COORD1 (réelles), horodatages bus (`docs/phase1-coord-log.md`), commits (`git log --format='%h %ad' --date=iso`).

| # | Mission | Type | ETA déclarée [opt, prob] | Réel mesuré | Écart vs opt | Écart vs prob | Écart vs borne sup |
|---|---------|------|--------------------------:|------------:|-------------:|--------------:|-------------------:|
| 1 | RSI6a audit infra démo | Audit lecture-seule ~15 fichiers | [45, 70] | ~35 min | −22% | −50% | −50% |
| 2 | RSI6b audit config/seed/migrations | Audit lecture-seule ~20 fichiers | [45, 70] | ~25 min | −44% | −64% | −64% |
| 3 | RSI6c audit parcours démo | Audit lecture-seule multi-zones | [45, 70] | ~35 min | −22% | −50% | −50% |
| 4 | RSI7a hygiène git (ops destructives + docs) | Ops git sensibles (2 rounds) | [40, 60] | ~75 min | +88% | +25% | **+25% (dépassement)** |
| 5 | RSI7b hygiène workspace | Audit + quarantaine + log | [40, 60] | ~30 min | −25% | −50% | −50% |
| 6 | RSI8 gouvernance ETA | Docs + recherche | [30, 45] | ~30 min | 0% | −33% | −33% |
| 7 | FIX-UI (4 fichiers, pages+config) | Fix chirurgical multi (≤5 fichiers) | [60, 90] | ~45 min | −25% | −50% | −50% |
| 8 | FIX-INFRA (7 fichiers infra) | Fix multi-fichiers | [60, 90] | ~50 min | −17% | −44% | −44% |
| 9 | FIX-CONFIG (10 fichiers src/lib) | Fix multi + QA globale 1638 tests | [45, 70] | ~55 min | +22% | −21% | −21% |
| 10 | Hardening rsi-loop (1 fichier + test) | Fix chirurgical | [25, 40] | ~25 min | 0% | −38% | −38% |
| 11 | Réparation UU diagnostic | Diagnostic | [15, 30] | ~20 min | +33% | −33% | −33% |

**Lecture brute** : 8/11 missions terminent ≤ borne optimale ou proche ; 2/11 dans la fourchette ; 1/11 (RSI7a, ops git sensibles) dépasse la borne supérieure (+25%). Les audits lecture-seule sont systématiquement sur-estimés (réel ≈ 50-64% sous la borne probable). Les ops git sensibles sont le seul type sous-estimé.

---

## 2. ANALYZE — patterns d'écart (confiance par pattern)

| Pattern | Observation | Effet mesuré | Confiance | Interprétation |
|---------|-------------|--------------|:---------:|----------------|
| P-AUDIT | Audits lecture-seule sous-passent systématiquement l'optimal | Réel = 36-56% de la borne prob ; 50-64% sous prob (3/3) | **0.90** | iceman-free rapide sur périmètres bornés ; l'estimation intuitive ×1.5-3 était trop conservatrice pour la lecture seule |
| P-FIX-QA | Fixes multi-fichiers avec QA globale collent au probable | FIX-CONFIG réel 55 min dans [45,70] ; FIX-INFRA réel 50 min sous prob mais proche opt | **0.75** | La QA globale tire le réel vers le probable ; la taille (>5 fichiers) ajoute de la variance |
| P-GIT-SENSIBLE | Ops git destructives dérapent (×2 rounds) | RSI7a réel 75 min vs prob 60 (+25%), 2 rounds coordination + STOP | **0.70** | Coordination inter-agents + risque rejet push + opérations destructives = facteur ×1.5-2.5 réel. N=1 mais écart fort et mécanisme explicable |
| P-QA-LOURDE | QA globale 1600+ tests ajoute ~+10 min fixes | FIX-CONFIG : 1638 tests, réel au-dessus de l'opt (+22%) malgré périmètre borné | **0.60** | Coût fixe d'exécution QA (1638 tests) non négligeable ; N=1 direct |
| P-COORD | Coordination inter-agents (STOP/push rejetés) ajoute [10,20] min aux vagues parallèles | Observé sur RSI7a (2 rounds) ; cohérent avec overhead Amdahl/straggler | **0.60** | Généralisé prudemment ; à recalibrer sur plus de vagues parallèles |

**Synthèse** : le facteur uniforme ×1.5-3 (directive n°10 initiale) est **trop grossier**. Il sur-pénalise les audits lecture-seule (travail nominal rapide) et sous-pénalise les ops git sensibles. La calibration doit être **par type de mission** et distinguer **risque quota/modèle** (où ×2-3 reste pertinent) du **travail nominal** (où les coefficients mesurés s'appliquent).

---

## 3. FIX — coefficients affinés gravés

### 3.1 Coefficients par type (gravés dans `docs/master-directives.md` directive n°10 + `docs/coord-protocol.md` §11.14)

| Type de mission | Coefficient [opt, prob] | Base |
|-----------------|-------------------------:|------|
| Audit lecture-seule (périmètre borné, ~15-20 fichiers) | [0.4×, 0.7×] de l'estimation intuitive | RSI6a/6b/6c (N=3) |
| Audit lecture-seule large (693 fichiers, couche 1) | ≈ 2 h (référence fixe) | Couche 1 |
| Fix chirurgical ≤5 fichiers (sans QA globale lourde) | [0.7×, 1.0×] de l'estimation intuitive | Hardening rsi-loop, FIX-UI (N=2) |
| Fix multi >5 fichiers avec QA globale | [1.0×, 1.3×] de l'estimation intuitive | FIX-CONFIG, FIX-INFRA (N=2) |
| Ops git sensibles (destructives, multi-rounds, push/rejet) | [1.5×, 2.5×] de l'estimation intuitive | RSI7a (N=1, confiance 0.70) |
| Docs / addendum / gouvernance | [0.8×, 1.0×] de l'estimation intuitive | RSI8 (N=1) |
| Migrations / drizzle | 20-40 min (référence fixe) | Historique |
| Vague parallèle (scopes disjoints) | wall-clock = max(membres) × [1.2, 1.5] + [10,20] min coordination | Amdahl/straggler |
| Majoration QA globale (suite ≥1600 tests) | +10 min fixes sur la borne probable | FIX-CONFIG (N=1) |

### 3.2 Règle de calibration (gravée)

- La fourchette `[opt, prob]` sert au **planning** (**`prob` = borne de wall-clock**). `opt` = meilleur cas sans incident.
- Le **plafond ×2-3** est réservé aux **risques QUOTA/modèle** (429, épuisement, timeouts provider) — **PAS au travail nominal**.
- En cas de risque quota identifié, annoncer explicitement la **majoration quota** en sus de la fourchette nominale.
- **E7 renforcé** : l'écart ETA/réel est **OBLIGATOIREMENT consigné à chaque [ETAT-FIN]** (format : `ETA_decl=[a,b] reel=R écart=%`).

### 3.3 Fichiers modifiés / créés

- `docs/master-directives.md` : table de calibration remplacée par la base RSI9 (11 missions, coefficients par type + règle) + référence base OPÉRATIONNELLE `docs/eta-matrice-calibration.md`. UTF-8 sans BOM conservé.
- `docs/coord-protocol.md` §11.14 : ETA-01 référence RSI9 + coefficients ; ETA-07 renforcé (format [ETAT-FIN] obligatoire) ; lien vers `17-rsi9-eta-calibration.md` + référence base OPÉRATIONNELLE matrice. UTF-16 LE BOM conservé (vérifié).
- `docs/eta-matrice-calibration.md` (NOUVEAU, addendum COORD1) : matrice opérationnelle (Tableau 1 base par type, Tableau 2 coefficients, Tableau 3 règles U1-U5) — consultation obligatoire à chaque attribution. UTF-8 sans BOM.
- `docs/rsi-recherches/17-rsi9-eta-calibration.md` : recherche R19 (3 axes + 2 sources matrice/reference-class calibration ajoutées). UTF-8.
- `docs/rsi-findings/rsi9-eta-calibration-2027-01-02.md` : présent rapport. UTF-8.

---

## 4. VERIFY — R19 + application immédiate

### 4.1 Recherche R19 (2-3 axes, URLs citées)

Voir `docs/rsi-recherches/17-rsi9-eta-calibration.md` (synthèse + sources). Axes couverts :
1. **Reference-class forecasting / calibration empirique** (Flyvbjerg, Batselier & Vanhoucke, Lovallo/Kahneman outside view, uniqueness bias).
2. **PERT / three-point / schedule risk** (PERT moderne, distributions, Monte Carlo, incertitude d'activité).
3. **Cône d'incertitude / écart réel-estimé empirique** (Little/Landmark lognormal, Jørgensen, Boehm, recalibration progressive).

### 4.2 Application immédiate — ETA re-affinés du reste de la vague en cours

Calibration RSI9 appliquée (travail nominal, pas de risque quota/modèle signalé sur ces tâches ; majoration quota non ajoutée) :

| Tâche restante | Type | ETA re-affiné [opt, prob] | Prob (wall-clock planning) | Justification RSI9 |
|----------------|------|--------------------------:|---------------------------:|--------------------|
| Intégration + CI | Ops git/intégration (sensible) + CI | [20, 30] min | [20, 25] min | Ops git sensibles [1.5×,2.5×] sur base courte MAIS intégration bornée (3 commits déjà prêts) → fourchette serrée ; risque rejet push = sensible |
| Tuto démo | Docs / addendum | [30, 40] min | [30, 35] min | Docs [0.8×,1.0×] ; périmètre connu (tuto démo) |
| RSI re-validation finale | Audit lecture-seule + synthèse docs | [30, 40] min | [30, 35] min | Audit borné [0.4×,0.7×] + part docs [0.8×,1.0×] → borne prob modérée |
| Rapport final | Docs / synthèse | [20, 25] min | [20, 25] min | Docs [0.8×,1.0×], format connu |
| **TOTAL restant (séquentiel)** | — | **[100, 135] min** | **[105, 120] min** | Somme séquentielle (pas de vague parallèle) ; prob = planning wall-clock |

**Note** : ces ETA sont nominales (sans majoration quota). Si un risque quota/modèle (429, épuisement, timeout provider) survient, appliquer la majoration ×2-3 **en sus** et émettre [ETAT ETA-RÉVISÉE] (ETA-04/E7). Toute dérive sera consignée au [ETAT-FIN] au format `ETA_decl=[a,b] reel=R écart=%`.

### 4.3 Vérifications locales (pré-commit)

- `docs/master-directives.md` : UTF-8 sans BOM (vérifié par bytes initiaux `35,32,68,105`), section calibration remplacée uniquement.
- `docs/coord-protocol.md` : UTF-16 LE BOM (`255,254`) conservé, §11.14 contient RSI9 + E7 renforcé + lien 17.
- Aucun autre fichier du périmètre interdit modifié par cette mission.

### 4.4 Limites / honesteté

- N petit par type (1 à 3 observations) : coefficients **provisoires**, à recalibrer (ETA-07/E7).
- Mesures « réel mesuré » fournies par COORD1 (granularité minute, pas horodatage début/fin par mission dans un journal dédié) : suffisantes pour calibration d'ordre de grandeur, pas pour une métrologie fine.
- Le facteur ops git sensibles (0.70 confiance) repose sur 1 incident (RSI7a) mais mécanisme causal clair (2 rounds + STOP + rejet push) ; conserver marge haute.
- Biais de contexte : même modèle (iceman-free), même journée, même repo — la généralisation hors contexte demande recalibration.
