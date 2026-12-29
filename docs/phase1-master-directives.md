# Directives maître (COORD1) — Phase 1

## Autorité
- COORD1 est maître/orchestrateur. COORD2..N exécutent ces directives.
- Canal: fichiers repo uniquement (pas de chat inter-session supposé).
- COORD1 ne termine jamais un tour sans action active.

## Scaling N coordinateurs
- Tout nouveau coordinateur utilise le prompt universel, s'auto-attribue un ID libre (COORD2..N), crée son rapport `docs/phase1-coordN-report.md` et son lock, et lit les directives avant toute action.
- COORD1 publie les directives et arbitre.

## Priorités actuelles (2026-12-29)
1. Exécuter le GO métier P1 sûr (4 zones) sous garde-fous, par patchs atomiques.
2. Continuer audits lecture seule routes restantes non lockées/non documentées en parallèle si slots libres.
3. Consolider docs lots + commits atomiques + push `audit/phase1-2026-12-28`.
4. Mettre à jour `phase1-etat-courant.md` et rapports coord après chaque lot.

## GO métier (référence)
- Voir `docs/phase1-business-go-matrix.md` (GO explicite utilisateur, 4 zones, garde-fous).
- Sans preuve de GO dans la matrice: pas de code métier.

## Assignation
- COORD2..N: exécution par zones/fichiers assignés (ex. COORD2 Zones 1-2 Billetterie/scan + Paiements/cotisations/Stripe/webhook idempotence ; COORD3 Zones 3-4 Contacts/consentements RGPD + GED/signature). Locks distincts, 1 fichier/agent.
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
- Tout lock `coord2..N` actif.

## Règles de contrôle
- 15 agents max/vague si RAM > 2 500 000 KB; 8 si 1.3-2.5M; 1 si <1.3M (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
- 1 fichier/agent. Pas de collision.
- Git séquentiel.
- Checkpoint temporel avant chaque vague: lire `docs/phase1-autonomie-state.json`, comparer heure (`Get-Date -Format o`) aux deadlines; appliquer défaut si timeout.

## Scheduler 15 slots (obligatoire)
- `slots_cible=15` si RAM > 2_500_000 KB, `8` si 1_300_000-2_500_000, `1` si < 1_300_000 (+ `ollama stop qwen2.5-coder:14b-instruct-q3_K_M`).
- Maintenir `slots_cible` agents actifs en continu. À chaque background-result, relancer immédiatement pour combler.
- File de priorité des slots: (1) correctifs P1 GO (fichiers distincts) (2) QA si code modifié (3) audits routes non lockées (4) audits P1 ciblés (5) docs/état/synthèse/rapports.
- Git séquentiel ne bloque pas les slots. Aucun tour sans >=1 agent actif.
- COORD1 vérifie rapports coord2..N; si un coord inactif >15 min sans lock actif, réassigner son périmètre.

## Rapports attendus
- COORD2..N -> `docs/phase1-coordN-report.md` (ex. `docs/phase1-coord2-report.md`, `docs/phase1-coord3-report.md`)
Format minimal: timestamp ISO, action, fichiers, résultat, commit/push, blocage, prochaine action.

Rien d'autre.