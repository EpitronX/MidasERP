# 17 — RSI9 : calibration ETA (reference class, PERT, cône d'incertitude)

**Date** : 2027-01-02  
**Mission** : RSI9 « Affinage de la calibration ETA » (R19 — recherche en ligne obligatoire).  
**Question** : comment calibrer des ETA de missions dev/ops de façon empirique, et quand utiliser des facteurs conservateurs (×2-3) vs des coefficients nominaux par type ?

---

## Axe 1 — Reference-class forecasting (RCF) & calibration empirique

### Sources
- Flyvbjerg, B. (2006). *From Nobel Prize to Project Management: Getting Risks Right.* Project Management Journal. (référence fondatrice RCF / « outside view »). https://doi.org/10.1177/875697280603700302
- Lovallo, D., & Kahneman, D. (2003). *Delusions of Success: How Optimism Undermines Executives' Decisions.* Harvard Business Review. https://hbr.org/2003/07/delusions-of-success-how-optimism-undermines-executives-decisions
- Batselier, J., & Vanhoucke, M. (2016). *Practical Application and Empirical Evaluation of Reference Class Forecasting for Project Management.* Project Management Journal, 47(5), 36-51. https://journals.sagepub.com/doi/abs/10.1177/875697281604700504
- Batselier, J., & Vanhoucke, M. (2023/2025 context) & revue critique : Wauters, M. et al. (2025). *Reference class forecasting: promises, problems, and a research agenda moving forward.* Production Planning & Control. https://www.tandfonline.com/doi/full/10.1080/09537287.2025.2578708
- Zarghami, S. A. (2024/2025). *An approach to support reference class forecasting when adequate project data are unavailable.* Results in Engineering, 22, 102333. https://doi.org/10.1016/j.rineng.2024.102333
- Batselier, J. et al. (2025). *Empirical comparison of weighted and non-weighted reference class forecasting.* Infrastructure Asset Management. https://doi.org/10.1680/jinam.24.00024
- Flyvbjerg, B., Budzier, A., et al. (2024). *Uniqueness Bias: Why It Matters, How to Curb It.* arXiv:2408.07710. https://arxiv.org/abs/2408.07710
- Flyvbjerg, B. et al. (2025). *The Uniqueness of IT Cost Risk: A Cross-Group Comparison of 23 Project Types.* Project Management Journal. https://doi.org/10.1177/87569728251340590
- Servranckx, T., Vanhoucke, M., & Aouam, T. (2021). *Practical application of reference class forecasting for cost and time estimations: Identifying the properties of similarity.* European Journal of Operational Research, 295(3), 1161-1179. https://ideas.repec.org/a/eee/ejores/v295y2021i3p1161-1179.html
- Green, K. C., & Armstrong, J. S. (2007). *Structured analogies for forecasting.* International Journal of Forecasting, 23(3), 365-376. https://doi.org/10.1016/j.ijforecast.2007.05.005 (calibration par analogies structurées / classe de référence)
- AACE International (2005). *18R-97: Cost Estimate Classification System — As Applied in Engineering, Procurement, and Construction for the Process Industries.* (matrice de classes d'estimation par maturité/précision ; principe de matrice de calibration). https://web.aacei.org/docs/default-source/toc/toc_18r-97.pdf

### Synthèse
- **Outside view (Kahneman/Lovallo, Flyvbjerg)** : les estimations « inside view » sont systématiquement optimistes (planning fallacy, biais d'unicité). RCF corrige en ancrant sur une **classe de référence** de cas comparables (distribution réelle).
- **La similarité de la classe de référence est décisive** (Batselier & Vanhoucke 2016 ; Servranckx et al. 2021) : RCF ne bat les méthodes classiques (EVM/Monte Carlo) que si la similarité projet↔classe est suffisamment élevée ; trop large = bruit, trop étroit = échantillon faible.
- **Biais d'unicité** (Flyvbjerg et al. 2024, N=219 projets IT) : +1 point de « perceived uniqueness » sur 10 ↔ +5 points de pourcentage de dépassement de coût (statistiquement significatif) ; projets « truly one-of-a-kind » ≈ +45 pp de dépassement vs « not-unique-at-all ». => traiter les missions « standard » (audit borné, fix chirurgical) comme non-uniques (classe de référence interne) et réserver les majorations fortes aux cas réellement incertains.
- **Limites RCF** (revue 2025, Wauters et al.) : disponibilité/qualité des classes de référence, risque de classes trop larges, pas une baguette magique ; nécessité de recalibrer localement.
- **Implication MidasERP RSI9** : construire une **base de calibration interne par type** (11 missions mesurées 2027-01-02) = mini reference-class interne. Le coefficient uniforme ×1.5-3 est un uplift « aveugle » ; la calibration par type + similarité (audit borné ≠ ops git sensibles) est plus fidèle au principe RCF.

---

## Axe 2 — PERT / three-point / schedule risk management & calibration

### Sources
- Wikipedia. *Three-point estimation.* (PERT : E=(O+4M+P)/6, σ=(P-O)/6). https://en.wikipedia.org/wiki/Three-point_estimation
- Malcolm, D. G. et al. (1959). *Application of a Technique for Research and Development Program Evaluation (PERT).* Operations Research. (référence historique). https://doi.org/10.1287/opre.7.5.646
- Sadeghi, N., Dehghani, M. S., & Ingolfsson, A. (2024). *Choice of Probability Distributions for Activity Durations in Project Networks with Limited Sample Size.* Journal of Construction Engineering and Management, ASCE. https://ascelibrary.org/doi/10.1061/JCEMD4.COENG-13753
- Ballesteros-Pérez, P. et al. (2024). *PERT 3.0: Ambiguity-free Project Risk Simulation Using Expert Insights.* IEOM. https://doi.org/10.46254/ap05.20240007
- Hulett, D. T. (pratique) / PMI. *Schedule Risk Analysis.* (référence pratique Monte Carlo planning). https://www.pmi.org/learning/library/schedule-risk-analysis-10471
- Vanhoucke, M., & Batselier, J. (2019). *A Statistical Method for Estimating Activity Uncertainty Parameters to Improve Project Forecasting.* Entropy, 21(10), 952. https://doi.org/10.3390/e21100952 (PMC: https://pmc.ncbi.nlm.nih.gov/articles/PMC7514283/)
- Karabulut, M. (2024). *Enhancing program evaluation and review technique (PERT) for construction project scheduling with Bayesian updating...* HUCE Journal. https://doi.org/10.31814/stce.huce2024-18(4)-11
- Nenni, M. E. et al. (2024). *Project Security Using Analytical Time Evaluation Techniques* (comparaison PERT/PNET/C-Z/PPERT vs simulation). WiPiEC Journal. https://doi.org/10.64552/wipiec.v10i2.72

### Synthèse
- **Three-point/PERT** donne une enveloppe [optimiste, probable] (et pessimiste) plutôt qu'un point ; utile quand l'incertitude est réelle. Mais la qualité dépend de la calibration des bornes.
- **Petits échantillons** (Sadeghi et al. 2024, 3 264 réseaux simulés) : pour n < 50 observations par activité, l'effort de « choisir la meilleure distribution » apporte peu vs une distribution normale simple. => pour MidasERP (N=1-3 par type), **ne pas sur-modéliser** : garder des coefficients simples par type + fourchette [opt,prob], recalibrer en continu.
- **PERT classique sous-estime la queue** (merge event bias / incertitude) (Nenni et al. 2024 ; littérature PERT) : le risque de dépassement se matérialise surtout sur les tâches à dépendances/coordination. => cohérent avec pattern RSI9 P-GIT-SENSIBLE (ops git + coordination = dépassement).
- **Recalibration progressive** (Vanhoucke & Batselier 2019) : mettre à jour les paramètres d'incertitude avec les données réelles de projet améliore la prévision. => fonde la règle E7 renforcée (consigner l'écart ETA/réel à chaque [ETAT-FIN]).
- **Implication MidasERP RSI9** : garder la fourchette [opt,prob] (PERT-like) ; `prob` = borne de planning wall-clock ; appliquer un plafond ×2-3 **seulement** pour les risques quota/modèle (incertitude exogène forte), pas pour le travail nominal où les coefficients par type sont mesurés.

---

## Axe 3 — Cône d'incertitude & écart empirique réel/estimé

### Sources
- Boehm, B. W. (1981). *Software Engineering Economics.* Prentice-Hall. (cône d'incertitude originel). https://en.wikipedia.org/wiki/Cone_of_Uncertainty
- Little, T. (2006). *Schedule Estimation and Uncertainty Surrounding the Cone of Uncertainty.* IEEE Software. https://toddlittleweb.com/Papers/Little%20Cone%20of%20Uncertainty.pdf
- Little, T. (2006). *Agility, Uncertainty, and Software Project Estimation.* (complément). https://www.toddlittleweb.com/Papers/Agility,%20Uncertainty%20and%20Estimation.pdf
- Jørgensen, M. (et al.). *The role of outcome feedback in improving the uncertainty assessment of software development effort estimates.* ACM/ICSE context. https://doi.org/10.1145/13487689.13487693
- Jørgensen, M., & Moløkken-Østvold, K. (2004/2002 contexte) ; étude maintenance/dev : Moløkken-Østvold, K. et al. (2002). *An empirical study of maintenance and development estimation accuracy.* JSS. https://doi.org/10.1016/s0164-1212(02)00021-3
- Bonnet, S. et al. (2022). *An empirical study on a single company’s cost estimations of 338 software projects.* Empirical Software Engineering. https://dl.acm.org/doi/10.1007/s10664-022-10245-z
- PMC/Entropy (Vanhoucke & Batselier 2019, recalibration). https://pmc.ncbi.nlm.nih.gov/articles/PMC7514283/

### Synthèse
- **Cône d'incertitude (Boehm)** : l'incertitude diminue avec l'avancement. Mais l'interprétation naïve (« ça se resserre automatiquement ») est contestée empiriquement.
- **Little (2006, Landmark, ~106 projets, 3 ans)** : la précision d'estimation suit une **distribution log-normale** ; le ratio réel/estimé initial ~p10 (les estimations initiales sont des cibles optimistes) ; **la bande d'incertitude relative restante est ~constante** sur les phases (facteur ~3-4 entre p10/p90), contrairement à la lecture « le cône se resserre tout seul ». => l'incertitude ne disparaît pas magiquement ; il faut recalibrer.
- **Jørgensen (feedback)** : le feedback sur l'écart réel/estimé n'améliore pas automatiquement la calibration (surconfiance persistante) sauf stratégie explicite. => impose un mécanisme **formel** : consigner l'écart à chaque [ETAT-FIN] (E7 renforcé), pas seulement « y penser ».
- **Sous/sur-estimation dépend du contexte** (Jørgensen/Moløkken 2002 : 63% à ±25% sur un échantillon, biais non systématique uniforme ; Bonnet 2022 : sous-estimation ~12.6% non significative globalement mais significative sur les 20% plus gros). => pas de facteur unique universel ; la **taille/type** compte (cohérent avec P-GIT-SENSIBLE / P-AUDIT).
- **Implication MidasERP RSI9** : (1) séparer les types (audit borné surestimé, ops git sensible sous-estimé) au lieu d'un facteur unique ; (2) rendre le feedback obligatoire et formaté (`ETA_decl=[a,b] reel=R écart=%` à chaque [ETAT-FIN]) pour contrer la surconfiance/sous-calibration ; (3) traiter ×2-3 comme marge de risque exogène (quota/modèle), pas comme coefficient nominal.

---

## Conclusion opérationnelle (appliquée à RSI9)

1. **Reference class interne** = 11 missions mesurées 2027-01-02, par type (remplace l'uplift uniforme). 
2. **Coefficients nominaux par type** (audit lecture-seule [0.4×,0.7×], fix chirurgical ≤5 [0.7×,1.0×], fix multi+QA [1.0×,1.3×], ops git sensibles [1.5×,2.5×], docs [0.8×,1.0×], vague = max×[1.2,1.5]+[10,20] min, QA ≥1600 +10 min).
3. **×2-3 = risque quota/modèle uniquement** (incertitude exogène), jamais le nominal.
4. **E7 renforcé** : écart consigné à chaque [ETAT-FIN] (`ETA_decl=[a,b] reel=R écart=%`) → boucle de recalibration (anti-surconfiance, Jørgensen).
5. **Limite** : N petit (1-3/type) → coefficients provisoires, recalibrer au fil des missions.

**Traçabilité** : gravé dans `docs/master-directives.md` (directive n°10), `docs/coord-protocol.md` (§11.14), `docs/rsi-findings/rsi9-eta-calibration-2027-01-02.md`.