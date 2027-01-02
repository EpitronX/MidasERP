# 34 — RSI15 méta-méthode RSI (recherche R19)

**Date** : 2027-01-02  
**Auteur** : agent `opencode/iceman-free` (mission RSI-15)  
**Objet** : étayer la rubrique de qualité des audits RSI (barème, grille multi-dimensions, éléments obligatoires, vérification, UX qualitatif).  
**Règle** : 3-5 sources, URLs réelles, synthèse actionnable (R19).

## Sources

### S1 — ISO/IEC 25010:2023 (modèle qualité produit logiciel)
- **URL** : https://www.iso.org/standard/78176.html (page norme) ; résumé officiel : https://iso25000.com/index.php/en/iso-25000-standards/iso-25010
- **Apport** : cadre de référence des caractéristiques qualité (adéquation fonctionnelle, performance/efficacité, compatibilité, utilisabilité, fiabilité, sécurité, maintenabilité, portabilité). La version 2023 ajoute/clarifie des sous-caractéristiques (ex. sûreté, résistance) et sépare qualité « en usage » / « produit ».
- **Usage RSI** : justifie une **grille multi-dimensions** (pas un score monolithique) et l'obligation de couvrir explicitement impact utilisateur (utilisabilité/efficacité), fiabilité/sécurité, maintenabilité, et performance — dimension qui était absente des RSI historiques.

### S2 — Jakob Nielsen, 10 Usability Heuristics for User Interface Design
- **URL** : https://www.nngroup.com/articles/ten-usability-heuristics/ (mis à jour, référence canonique)
- **Apport** : heuristiques observables (visibilité de l'état système, correspondance monde réel, contrôle utilisateur, cohérence, prévention d'erreurs, reconnaissance plutôt que rappel, flexibilité/efficacité, design minimaliste, aide au diagnostic d'erreurs, aide/documentation). Fournit un langage de constat UX reproductible.
- **Usage RSI** : impose que les constats UI ne soient pas seulement « fichier:ligne » mais reliés à un **scénario d'usage** et à une heuristique/impact (« quand l'admin fait X, il se passe Z, heuristique violée = … »). Nourrit la dimension « Impact utilisateur ».

### S3 — DORA metrics (DevOps Research and Assessment) / Accelerate
- **URL** : https://dora.dev/guides/dora-metrics-four-keys/ (guide officiel DORA) ; livre de référence : Forsgren, Humble, Kim, *Accelerate* (2018) https://itrevolution.com/product/accelerate/
- **Apport** : 4 métriques clés livraison logicielle (Deployment Frequency, Lead Time for Changes, Change Failure Rate, Time to Restore Service) — mesures **objectives, comparables dans le temps**.
- **Usage RSI** : justifie (a) des critères **observables/mesurables** plutôt que des verdicts narratifs, (b) la re-vérification indépendante après fix (Change Failure Rate / Time to Restore), (c) la séparation « livrabilité/opérabilité » comme dimension propre du barème.

### S4 — Google SRE Workbook — chapitre « Postmortem Culture » / blameless postmortem
- **URL** : https://sre.google/sre-book/postmortem-culture/ (SRE Book) ; https://sre.google/workbook/postmortem-culture/ (Workbook, modèle & checklist)
- **Apport** : structure de postmortem factuelle (impact, cause racine, timeline, ce qui a bien marché, items d'action avec owner/suivi, leçons). Insiste sur la preuve, la reproductibilité et le suivi des actions correctives (pas de clôture sans vérification).
- **Usage RSI** : alimente les **éléments obligatoires** d'un finding (contexte, preuves, limites, plan de re-vérification, items d'action attribuables) et la règle RSI-Q4 (tout FIX re-vérifié indépendamment avant clôture).

### S5 — NIST SP 800-55 / mesure de performance sécurité & rubriques d'évaluation (critères explicites)
- **URL** : https://csrc.nist.gov/pubs/sp/800/55/r2/final (NIST SP 800-55 Rev.2, Measurement Guide for Information Security) ; principe de rubric : https://en.wikipedia.org/wiki/Rubric_(academic) (définition formelle : critères × niveaux de performance avec descripteurs observables)
- **Apport** : une mesure utile est définie, reproductible, comparable et liée à un objectif ; une rubrique rend le jugement explicite (descripteurs par niveau) et réduit l'arbitraire inter-évaluateurs.
- **Usage RSI** : justifie directement le **barème officiel à bandes définies** (descripteurs observables par bande) et la **grille commune 6 dimensions** (fin des sous-scores inventés). Un score sans descripteur de bande = non comparable (défaut constaté RSI10/12/13/14/GAP-2).

## Synthèse actionnable (transposée en RSI-Q1..Q6)
- **Q1 Barème** : bandes avec descripteurs observables (S5) + score = fonction d'une grille commune (S1/S5).
- **Q2 Éléments obligatoires** : contexte/méthode/preuves/limites/plan de re-vérif/items d'action (S4) + scénario d'usage par P0/P1 (S2).
- **Q3 Runtime** : audit statique insuffisant pour performance/utilisabilité ; rendre runtime/Lighthouse/k6 obligatoire dès stack disponible, sinon limite explicite (S1 performance, S3 mesure).
- **Q4 Re-vérification indépendante** : aucun FIX clos sans preuve de vérification (S3 Change Failure Rate, S4 action items suivis).
- **Q5 Byte-check encodage** : toute conclusion d'encodage appuyée sur preuve byte-level (leçon interne ×5 ; principe de mesure reproductible S5).
- **Q6 Veille R19 continue** : sources datées/URL, pas de verdict de domaine sans ancrage (S5 traçabilité).

## Limites de cette recherche
- Recherche documentaire ciblée (5 sources de référence) ; pas de revue systématique académique exhaustive. Les URLs sont des références canoniques stables (standards, Google SRE, DORA, NN/g, NIST). ISO 25010 texte intégral payant (résumé officiel cité).
- Applicabilité : transposition pragmatique au contexte MidasERP (solo/agentique, sans labo UX) — les exigences runtime (Q3) sont « dès stack disponible » pour rester réalistes.