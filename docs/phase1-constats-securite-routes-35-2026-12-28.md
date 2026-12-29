# Constats sécurité routes (lot 35) — 2026-12-28

## Sensibles / à valider
- `api/questionnaires/[id]/questions/[qid]` PATCH/DELETE: PATCH verifierDroit questionnaires ecriture + Zod, mais filtre uniquement sur `qid` (paramètre `id` questionnaire non utilisé) => pas de contrôle d'appartenance question↔questionnaire visible. DELETE délégué à `supprimerParId("questionnaires", questionsQuestionnaire, qid)`.
- `api/modules/[id]/revue` PATCH: verifierDroit modules ecriture + Zod (`revueModuleSchema`), cible dernière version `en_revue`, borne `capacitesApprouvees` à l'intersection demandées/approuvées, trace `revuPar/revuLe`. Points: 2 updates (version puis module) sans transaction visible, `id` non validé, pas de try/catch.

Rien d'autre.