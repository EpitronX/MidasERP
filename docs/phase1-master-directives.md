# Directives maître (COORD1) — Phase 1

## Autorité
- COORD1 est maître/orchestrateur. COORD2 et COORD3 exécutent ces directives.
- Canal: fichiers repo uniquement (pas de chat inter-session supposé).

## Priorités actuelles (2026-12-29)
1. Exécuter le GO métier P1 sûr (4 zones) sous garde-fous, par patchs atomiques.
2. Continuer audits lecture seule routes restantes non lockées/non documentées en parallèle si slots libres.
3. Consolider docs lots + commits atomiques + push `audit/phase1-2026-12-28`.
4. Mettre à jour `phase1-etat-courant.md` et rapports coord après chaque lot.

## GO métier (référence)
- Voir `docs/phase1-business-go-matrix.md` (GO explicite utilisateur, 4 zones, garde-fous).
- Sans preuve de GO dans la matrice: pas de code métier.

## Assignation
- COORD2: Zone 1 Billetterie/scan + Zone 2 Paiements/cotisations/Stripe/webhook idempotence. Locks distincts, 1 fichier/agent.
- COORD3: Zone 3 Contacts/consentements RGPD + Zone 4 GED/signature. Locks distincts, 1 fichier/agent.
- COORD1: arbitrage, contrôle QA, intégration, résolution conflits.

## Garde-fous obligatoires
- Aucun push sur `main`, aucun force push.
- Aucune migration destructive / suppression de données.
- Aucun secret en code/log. Pas de bypass auth/RBAC.
- QA avant commit code: `npm run lint` + `npm test` + `npx tsc --noEmit` + `npm run build`.
- Si QA échoue: pas de commit, rollback du patch, documenter.

## Locks à respecter
- `docs/phase1-lock-lot22-communaute-auth-contributions.md`
- `docs/phase1-lock-lot23-configuration-initiale-connecteurs.md`
- `docs/phase1-lock-lot25-finance-budget-cotisations-echeances-financements-paiements.md`
- `docs/phase1-lock-lot30-prospection-support-webhooks-vitrine-recherche.md`
- Tout lock `coord2/coord3` actif.

## Règles de contrôle
- 15 agents max/vague si RAM > 2 500 000 KB; 8 si 1.3-2.5M; 1 si <1.3M (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
- 1 fichier/agent. Pas de collision.
- Git séquentiel.
- Checkpoint temporel avant chaque vague: lire `docs/phase1-autonomie-state.json`, comparer heure (`Get-Date -Format o`) aux deadlines; appliquer défaut si timeout.

## Rapports attendus
- COORD2 -> `docs/phase1-coord2-report.md`
- COORD3 -> `docs/phase1-coord3-report.md`
Format minimal: timestamp ISO, action, fichiers, résultat, commit/push, blocage, prochaine action.

Rien d'autre.