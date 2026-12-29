# Directives maître (COORD1) — Phase 1

## Autorité
- COORD1 est maître/orchestrateur. COORD2 et COORD3 exécutent ces directives.
- Canal: fichiers repo uniquement (pas de chat inter-session supposé).

## Priorités actuelles (2026-12-29)
1. Continuer audits lecture seule des routes API restantes **non lockées/non documentées**.
2. Consolider en lots docs `phase1-constats-securite-routes-XX-2026-12-28.md` + commits atomiques + push `audit/phase1-2026-12-28`.
3. Mettre à jour `phase1-etat-courant.md` après chaque lot.
4. Aucun code métier sans GO explicite.

## Assignation
- COORD2: poursuivre routes restantes hors locks, priorité familles non couvertes; éviter doublons lots 1-36.
- COORD3: prendre une famille distincte non lockée (déclarer lock avant de lancer). Si inventaire insuffisant, aider à consolider synthèse/état ou vérifier routes non protégées par check:api (lecture seule).

## Locks à respecter
- `docs/phase1-lock-lot22-communaute-auth-contributions.md`
- `docs/phase1-lock-lot23-configuration-initiale-connecteurs.md`
- `docs/phase1-lock-lot25-finance-budget-cotisations-echeances-financements-paiements.md`
- `docs/phase1-lock-lot30-prospection-support-webhooks-vitrine-recherche.md`
- Tout lock `coord2/coord3` actif.

## Règles de contrôle
- 15 agents max/vague si RAM > 2 500 000 KB; 8 si 1.3-2.5M; 1 si <1.3M (+ arrêt ollama local).
- 1 fichier/agent. Pas de collision.
- Git séquentiel. Pas de push main. Pas de force push.
- Checkpoint temporel avant chaque vague: lire `docs/phase1-autonomie-state.json`, comparer heure (`Get-Date -Format o`) à deadlines; appliquer défaut si timeout.

## Rapports attendus
- COORD2 -> `docs/phase1-coord2-report.md`
- COORD3 -> `docs/phase1-coord3-report.md`
Format minimal: timestamp ISO, action, fichiers, résultat, commit/push, blocage, prochaine action.

Rien d'autre.