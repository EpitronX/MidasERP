# Recherche R19 — RSI11 : outillage ETA (calibration automatisée / reference-class forecasting en pratique)

**Date** : 2027-01-02  
**Auteur** : agent RSI11 (iceman-free, sous-agent)  
**Périmètre** : complément outillage à la recherche 17 (27 sources sur l'estimation) — focus : automatisation CLI, reference-class forecasting en pratique, calibration par historique.

## Sources (3)

### S1 — Flyvbjerg, B. (2006). "From Nobel Prize to Project Management: Getting Risks Right". Project Management Journal, 37(3), 5-15. (Reference Class Forecasting)
- **Idée clé** : le "reference class forecasting" (RCF, Kahneman/Tversky) corrige le biais d'optimisme en ancrant l'estimation sur la distribution réelle d'une classe de projets passés, pas sur le cas interne "vu de l'intérieur". Mise en pratique : (1) identifier une classe de référence pertinente, (2) établir une distribution empirique (médiane/p90), (3) positionner le cas courant dans la distribution.
- **Application MidasERP** : la matrice `docs/eta-matrice-calibration.md` = classes de référence par type de mission (10 types) + distribution [optimale, probable] issue des réels observés. Le script `scripts/eta-calcul.ts` est l'outil de "lookup + ajustement" (classe → base → coefficients) : il rend la RCF actionnable en CLI plutôt que narrative.
- **Limite** : N petit (0-3 par type) => distribution fragile ; règle U3 impose recalibrage médiane glissante N=5.

### S2 — McConnell, S. (2006). "Software Estimation: Demystifying the Black Art". Microsoft Press.
- **Idée clé** : estimation par fourchettes (pas de point unique), "cone of uncertainty" qui se resserre avec l'information, et calibration historique : collecter effort réel vs estimé par catégorie, puis ajuster les facteurs. Recommande des sorties en plage (best case / most likely / worst case) et d'éviter la fausse précision.
- **Application MidasERP** : sortie `[optimale, probable]` (2 bornes) = version opérationnelle légère (pas de PERT 3 points complet dans le CLI v1, mais la matrice documente l'esprit). Les coefficients (volume fichiers, QA globale, vague parallèle, risque modèle) sont des "adjustment factors" explicites et traçables — exactement le pattern McConnell "count/compute/adjust + calibrate with history".
- **Lien outil** : un calculateur CLI évite la re-dérivation manuelle (erreur de calcul, oubli de coefficient) ; il rend la calibration reproductible.

### S3 — Spolsky, J. (2007). "Evidence-Based Scheduling". Joel on Software. https://www.joelonsoftware.com/2007/10/26/evidence-based-scheduling/
- **Idée clé** : collecter les durées réelles par tâche (estimation vs elapsed), calculer le "velocity/history" par contributeur, puis projeter par simulation (Monte Carlo) sur l'historique. Le point central : l'historique mesuré bat l'intuition ; l'outil doit rendre la collecte quasi-gratuite.
- **Application MidasERP** : règle E7 (`ETA_decl=[a,b] reel=R écart=%`) est le mécanisme de collecte. `eta-calcul.ts` standardise le côté "estimation déclarée" (sortie `ETA_decl=...`) pour que la comparaison réel/estimé soit mécanique. Le recalibrage U3 (médiane glissante N=5) est la version déterministe légère de la mise à jour de distribution (sans Monte Carlo, adapté au faible volume).
- **Évolution possible (v1.2/v1.3 backlog)** : alimenter la matrice depuis un log structuré (JSONL) des ETA_decl/reel pour recalibrage semi-auto — human-in-the-loop (gouvernance U5).

## Synthèse outillage (implications pour eta-calcul.ts)

| Principe | Source | Traduction dans l'outil |
|---|---|---|
| Classe de référence par type | S1 Flyvbjerg | 10 types embarqués (miroir matrice v1.0) |
| Fourchette, pas point unique | S2 McConnell | sortie `[opt, prob]` + rappel "point unique interdit" |
| Ajustement explicite traçable | S2 McConnell | coefficients listés dans "Calcul détaillé" |
| Collecte estimation/réel standardisée | S3 Spolsky | ligne `ETA_decl=...` prête à copier (E7) |
| Recalibrage sur historique | S1/S2/S3 | doc = source humaine versionnée ; script = miroir ; U3/U5 gouvernent la mise à jour |

## Limites / honnêteté
- Pas de simulation Monte Carlo (volume N insuffisant) ; le script est un calculateur déterministe de fourchette, pas un modèle probabiliste.
- La "confiance" affichée est un indicateur qualitatif issu de la matrice (N observations), pas une probabilité calibrée.
- Le script ne lit pas l'historique réel (pas de log ETA structuré encore) — recalibrage manuel gouverné (U5).
