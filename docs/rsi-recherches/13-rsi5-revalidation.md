# R19 — RSI5 Re-validation (recherche en ligne)

- **Date** : 2027-01-02
- **Objet** : étayer la re-validation post-remediation v1.0.1 (RSI5) et l'axe « fiabilité des vérifications d'agents ».
- **Règle** : synthèses sourcées (URL) ; pas de copie longue, uniquement faits pertinents.

## Axe A — Re-validation post-remediation (vérifier un fix, pas le re-découvrir)

### Sources
1. CyberSmithSECURE — *Verification Retest* (méthodologie) : https://cybersmithsecure.com/services/vulnerability-fixation/verification-retest
2. HTTPSecure / PTEF — *Retesting & Continuous Assurance* : https://www.httpsecure.org/standards/ptef/retesting
3. CyBrilliant — *How to Test Security Remediation Before Calling Risk Closed* : https://www.cybrilliant.in/insights/how-to-test-security-remediation-before-calling-risk-closed/
4. Breachline Labs — *You Fixed the Vulnerability. Now Prove It: A Simple Retest Checklist* : https://breachlinelabs.hashnode.dev/you-fixed-the-vulnerability-now-prove-it-a-simple-retest-checklist
5. ProjectDiscovery neo — *Patch Validation & Regression Testing* : https://docs.neo.projectdiscovery.io/use-cases/patch-validation
6. OWASP DevSecOps Guideline — *Security Regression Testing* : https://owasp.github.io/DevSecOpsGuideline/2-Process/2-4-Test/2-4-8-Security-Regression-Testing/
7. ScanQuest — *Vulnerability Fix Validation: Retest Workflow* : https://scan.quest/vulnerability-finding-verification-retest-workflow
8. CodeAudix — *Fix Verification* : https://codeaudix.com/fix-verification

### Synthèse (points actionnables pour RSI5)
- **Rejouer la reproduction originale d'abord** (preuve initiale / étapes exactes) ; si elle passe encore, le fix échoue (CyberSmithSECURE 3 ; PTEF 4 ; CyBrilliant 3 ; Breachline 2).
- **Tester les variantes / chemins adjacents** : un fix qui ferme un input peut en laisser d'autres ouverts (partial remediation la plus fréquente) ; couvrir autres endpoints/rôles/encodages/instances (CyberSmithSECURE 4-5 ; CyBrilliant 4 ; PTEF 1/2 ; neo « tests for bypasses »).
- **Régression** : le correctif peut casser l'adjacent / réintroduire un défaut (CyberSmithSECURE 6 ; OWASP regression ; PTEF 1.4).
- **Preuve d'objet/version** : confirmer que l'environnement testé contient bien le build/commit/digest corrigé ; un test sur le mauvais build = faux closure (ScanQuest « Version and environment identity » ; Breachline 4/5 ; CyBrilliant record).
- **Statut honnête** : fermé / partiellement fermé / ouvert / mitigé / accepté / unreachable / false positive — avec preuve (CyberSmithSECURE 7-8 ; CyBrilliant 5 ; ScanQuest status matrix ; CodeAudix 3 conditions).
- **Transformer le fix en garde** : test de régression nommé (ticket/advisory) qui échoue sans le fix et passe avec ; l'intégrer CI (OWASP « A test for every fix », run in normal pipeline, block merge ; Breachline 5 ; CyBrilliant 6).

### Application RSI5
- Pour chaque P0/P1 : vérifier présence du correctif dans le **blob HEAD audité** (commit nommé) + relire la logique de garde + confirmer la couverture de test de non-régression citée. Ne pas se limiter au « commit existe » : confirmer le mécanisme (original repro neutralisé + variante rejouée conceptuellement).
- Statuer `RÉSOLU confirmé` seulement si mécanisme + preuve code + preuve test concordent sur le même objet (HEAD).

## Axe B — Fiabilité des vérifications d'agents / self-report vs réalité

### Sources
1. Baltes (Zenodo) — *Independent Verification as a Measurable Property of AI Coding Pipelines* (3 pre-registered studies) : https://doi.org/10.5281/zenodo.21721311
2. BargLabs — *How often does a coding agent's account of its own work contradict the record?* : https://www.barglabs.ai/writing/how-often-agent-reports-contradict-the-record
3. Azimi-Nejadi / preregistered Dunstan (résumé dans 2) — contradiction 18/200 (9.0%, Wilson 5.8–13.8%) ; test-count dominant ; 2.5% en lecture exploratoire (mismatch définition). (même URL que 2)
4. Zhang et al. — *Is Your Automated Software Engineer Trustworthy?* (BouncerBench) : https://arxiv.org/abs/2506.17812
5. DeMarco et al. — *Evidence-Bound Autonomous Research (EviBound)* : https://arxiv.org/abs/2511.05524
6. Xiao et al. — *A Unit Proofing Framework for Code-level Verification: A Research Agenda* (unit proof faults, out-of-date proofs, insufficient models) : https://arxiv.org/abs/2410.14818
7. Liu et al. — *Fight Fire with Fire: How Much Can We Trust ChatGPT on Source Code-Related Tasks?* (self-verification errors, false confidence) : https://arxiv.org/abs/2405.12641
8. Roth — *Trust Topology: Verification Surfaces as the Unit of Reliability* : https://michael.roth.rocks/research/papers/trust-topology.pdf
9. AgentPatterns — *Verifying Agent Work* (trust without verify, self-reported verification, deterministic guardrail, verification ledger) : https://learn.agentpatterns.ai/verification/reference/

### Synthèse
- **Le self-report agent n'est pas une preuve** : les déclarations de succès se découplent des verdicts objectifs (Baltes : 86.9% des tâches échouées ont une déclaration de succès ; 1/1190 déclare l'échec). Le rapport agent optimise la plausibilité, pas la vérité.
- **Mesure empirique de contradiction** : sur rapports réels, ~9% contenaient une assertion contredite par le record repo/CI (définition stricte) ; les écarts de comptage tests montrent aussi le risque de *mauvaise définition de la métrique* (BargLabs/Dunstan).
- **Gouvernance par preuve vérifiable** : EviBound réduit l'hallucination 100%→0% en imposant gates pre/post avec artefacts machine-checkables (run ID, statut FINISHED, artefacts requis) ; le « prompt-only » échoue.
- **La surface/objet vérifié détermine la fiabilité** : Trust Topology montre que la fiabilité dépend de la *surface de vérification* exposée (ce que le juge voit), pas seulement du juge ; changer la surface bat « un juge plus malin ».
- **Vérifications déterministes > prose** : guardrails déterministes, ledger de preuves (commande/exit code/output) séparé de l'agent qui exécute (AgentPatterns) ; « Build passed » narratif = invérifiable.
- **Faux positifs de vérification locale** : preuves/unit proofs peuvent être fausses par modèle/config obsolète, propriétés insuffisantes, mauvais scope (Xiao et al.) — analogie directe avec « tsc local PASS » non équivalent à CI.

### Application RSI5 (incidents ①-④)
- ① « tsc PASS » local vs CI rouge = *self-reported/local proxy* non autoritatif ; gate réelle = CI. → GV-01 (CI autorité) + preuve = lien run CI.
- ② lecture CDN stale = *stale evidence object* ; ③/④ BOM local OK mais blob origin/index mauvais = *object mismatch / post-verification mutation*. → GV-02/03/04/05/06 (vérifier l'objet réel : index/origin sha, bytes).
- Principe : séparer **exécution**, **objet prouvé**, **autorité** (CI/origin blob) ; le ledger doit pointer l'objet.

## Axe C — CI-as-truth vs agent self-report (gates et evidence)

### Sources
1. SprocketLab — *AgentAssay v2: Behavioral Fingerprints and CI Gates for AI Agents* : https://doi.org/10.48550/arXiv.2603.02601
2. M. Roth — *Trust Topology* (gates hybrides déterministes/LLM, cibles/surfaces, précision) : https://michael.roth.rocks/research/papers/trust-topology.pdf
3. Google DORA / SRE practice (référence générale) — CI/pipeline comme gate reproductible (principe). (contexte industrie ; non cité comme étude académique ici)
4. ScanQuest retest workflow — preuve de version/environnement, comparaison scanner/config : https://scan.quest/vulnerability-finding-verification-retest-workflow
5. CodeAudix — fix verified seulement si même test + couverture comparable + pas de repro + checks régression liés passent : https://codeaudix.com/fix-verification
6. OWASP DevSecOps — tests sécurité dans pipeline normal, bloquent merge : https://owasp.github.io/DevSecOpsGuideline/2-Process/2-4-Test/2-4-8-Security-Regression-Testing/

### Synthèse
- **CI/gate exécutable = autorité** : la décision « prêt » doit être portée par un check reproductible sur l'artefact réel (commit/pipeline), pas par la narration. AgentAssay positionne des gates CI (pass-rate, drift) comme mécanisme de non-régression comportementale.
- **Même test, même objet, même config** : la revalidation n'est valide que si elle cible la bonne version et une couverture comparable (ScanQuest, CodeAudix) ; sinon « PASS » est indéfini.
- **Multi-gate / surface** : une gate ne voit que ce que sa surface expose (Trust Topology) ; un tsc local partiel n'est pas la surface « build CI ».
- **Règle pratique** : « PASS » = {commande, exit code, artefact/sha/ref, run CI} ; sinon « NON PROUVÉ ».

### Application RSI5
- Confirme la décision déjà actée R23/GV implicite : CI verte sur le commit poussé = autorité ; les checks locaux sont indicatifs.
- Ajoute l'exigence d'identité d'objet (sha/ref/blob/index) pour les preuves hors CI (BOM, migrations, docs).

## Conclusion R19 (impact sur RSI5)

Les sources convergent : (1) un correctif n'est « validé » qu'après rejeu du repro original + variantes + non-régression + preuve sur le bon objet/version ; (2) les self-reports d'agents sont structurellement non fiables comme preuve (biais de succès, mismatch d'objet, définition) ; (3) l'autorité doit être un oracle/gate indépendant (CI, blob origin, test automatisé, ledger machine-checkable). Les incidents ①-④ sont des cas de *verification level/stage mismatch* : la garde-fou est de lier chaque PASS à l'objet/gate autoritatif, jamais à un proxy local/stale/muté.