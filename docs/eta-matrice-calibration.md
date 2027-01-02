# Matrice opérationnelle de calibration ETA — MidasERP

**Version** : 1.0 (RSI9)  
**Date** : 2027-01-02  
**Statut** : opérationnel — COORD1 consulte ce document à **chaque attribution de mission**.  
**Références** : directive n°10 (`docs/master-directives.md`) ; §11.14 (`docs/coord-protocol.md`) ; règles E1-E8 (inchangées) ; finding `docs/rsi-findings/rsi9-eta-calibration-2027-01-02.md` ; recherche R19 `docs/rsi-recherches/17-rsi9-eta-calibration.md`.

> La matrice **enrichit** E1-E8 sans les remplacer. Elle fournit la base par type + les coefficients pour produire une fourchette [optimale, probable] défendable.

---

## Tableau 1 — Base par type de mission (données mesurées 2027-01-01/02)

| Type de mission | Base [opt, prob] (planning) | Réel observé (référence) | N obs | Confiance |
|-----------------|----------------------------:|--------------------------|------:|:---------:|
| Audit lecture-seule ≤20 fichiers (borné) | [15, 25] min | 25-35 min (RSI6b ~25, RSI6c ~35, RSI7b ~30) | 3 | 0.90 |
| Audit lecture-seule large multi-zones | [25, 40] min | ~35 min (RSI6a) | 1 | 0.70 |
| Fix chirurgical ≤5 fichiers sans QA globale | [15, 30] min | ~25 min (hardening rsi-loop) | 1 | 0.65 |
| Fix multi >5 fichiers avec QA globale | [45, 70] min | 45-55 min (FIX-UI ~45, FIX-INFRA ~50, FIX-CONFIG ~55) | 3 | 0.75 |
| Ops git sensibles (branches/stashes/refs/destructif) | [40, 60] min × coeff coord 1.5-2.5 | ~75 min (RSI7a, 2 rounds) | 1 | 0.70 |
| Docs/gouvernance + R19 | [25, 40] min | ~30 min (RSI8) | 1 | 0.70 |
| Intégration/push/alignement | [20, 30] min | — (en cours, se calibrera) | 0 | provisoire |
| Tutoriels/guides ops | [30, 45] min | — | 0 | provisoire |
| RSI re-validation | [30, 40] min | ~40 min (RSI5) | 1 | 0.60 |
| Diagnostic/réparation urgence | [15, 30] min | ~20 min (réparation UU) | 1 | 0.65 |

**Note** : « Base » = fourchette nominale de départ avant coefficients du Tableau 2. Les types à N=0/1 sont **provisoires** (recalibrer dès premières mesures).

---

## Tableau 2 — Coefficients multiplicatifs / majorations

| Facteur | Effet sur ETA | Condition d'application |
|---------|---------------|-------------------------|
| Volume fichiers | +5 min / 10 fichiers au-delà de 20 | Ajouter sur la borne probable (et +50% sur opt) quand le périmètre dépasse 20 fichiers |
| QA globale 1600+ tests | +10 min sur la borne probable | Quand la mission inclut une exécution QA globale (suite ≥1600 tests) |
| Vague parallèle (scopes disjoints) | wall-clock = max(membres) × [1.2, 1.5] + [10, 20] min coordination | **JAMAIS la somme**. Fourchette vague = [max(optimales)×1.2 , max(probables)×1.5] + [10,20] coordination |
| Risque modèle (429 / quota épuisé / timeout provider) | plafond ×2-3 en **RISQUE** uniquement | **Jamais en nominal**. Annoncer explicitement la majoration quota en sus de la fourchette nominale |
| STOP / pushs rejetés / rework coordination | +[10, 20] min chacun | Par incident de coordination (rejet push, STOP, round supplémentaire). Cumulable |
| Ops git sensibles (destructif, refs/stash/branch) | multiplicateur ×1.5-2.5 sur la base du type | Déjà intégré au type « Ops git sensibles » ; ne pas double-compter sauf incident supplémentaire |

**Rappel** : le plafond ×2-3 est réservé aux **risques QUOTA/modèle** (incertitude exogène). Il ne sert PAS à gonfler le travail nominal.

---

## Tableau 3 — Règles d'usage (opérationnelles)

| # | Règle | Prescription |
|---|-------|--------------|
| U1 | Calcul de l'ETA | `ETA = base du type (Tableau 1) ×/ + coefficients (Tableau 2) → fourchette [optimale, probable]`. Documenter la base et les coefficients appliqués dans l'ACCUSÉ. |
| U2 | Sens des bornes | **« probable »** = borne utilisée pour le planning wall-clock / engagement de communication. **« optimale »** = meilleur cas sans incident (pas une promesse). Point unique interdit. |
| U3 | Mise à jour routine (E7 renforcé) | À chaque **[ETAT-FIN]**, consigner obligatoirement `ETA_decl=[a,b] reel=R écart=%` (bus/finding). Recalibrage de la base par **médiane glissante N=5** observations par type (quand N≥5 atteint ; sinon moyenne prudente). |
| U4 | Seuil de revue de matrice | Écart > **±50%** (réel vs borne probable) → **revue de matrice** obligatoire : type mal défini ? facteur manquant ? risque non classé ? consigner la cause et l'ajustement proposé. |
| U5 | Gouvernance du document | La matrice vit dans ce doc — **versionné, horodaté, référencé** par directive n°10 (`docs/master-directives.md`) et §11.14 (`docs/coord-protocol.md`) comme **base OPÉRATIONNELLE**. Toute modification = commit tracé + mention dans finding RSI. |

---

## Exemple rapide (application)

- Mission : « Fix 8 fichiers avec QA globale 1638 tests, risque quota faible »
  - Type = Fix multi >5 fichiers avec QA globale → base [45,70]
  - Coeff QA globale 1600+ tests → +10 min sur prob => [45,80]
  - Pas de risque quota annoncé → pas de ×2-3
  - **ETA = [45, 80] min** (prob 80 pour planning). ACCUSÉ : `ETA_decl=[45,80] base=fix-multi+QA`.

- Mission : « Audit lecture-seule 15 fichiers »
  - Type = Audit ≤20 fichiers → base [15,25]
  - Aucun coeff additionnel
  - **ETA = [15, 25] min**.

---

## Historique des versions

| Version | Date | Changement | Auteur |
|---------|------|------------|--------|
| 1.0 | 2027-01-02 | Création initiale (RSI9) — 10 types, 6 coefficients, 5 règles d'usage, données 11 missions | COORD1/RSI9 (iceman-free) |
