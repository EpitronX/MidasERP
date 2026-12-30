# Lock — T-048e limiteur API publique

- id: T-048e
- owner: COORD1-vague3
- tâche: T-048e - FAIT (commit 5ba1d86 ; statut aligné RSI vague 3)
- fichiers cibles: `src/lib/limiteur-api-publique.ts` + 11 routes `src/app/api/public/*`
- horodatage: 2026-12-30T19:20:04Z
- statut: libéré (nettoyage RSI vague 3) (statut antérieur, doublon — COORD1 2026-12-30T21:20:26Z)
- note: reposé par COORD1 après incident clean-locks (purge involontaire, script sans dry-run) ; libéré car T-048e = FAIT dans coord-tasks.md (5ba1d86) — arbitrage COORD1 2026-12-30
- contexte: doublon connu avec `docs/lock-t048e-api-publique-ratelimit.md` (statut `annulé`, arbitrage COORD1) — ce lock est le lock actif du périmètre
- libéré par : COORD1 — contrôle file vs locks (RSI fin vague 3 ; clôture 2026-12-30T20:52:53+01:00)
- statut : libere (tache T-048e FAIT, commits 5ba1d86 + 5989f57, QA vert) — normalise par efje lors du RSI vague 1, 2026-12-30T21:30:00Z
- note COORD1: MULTI_STATUT constaté (2 lignes `statut`, L8 la plus ancienne / L12 la plus récente) ; horodatage **futur actif** `2026-12-30T21:30:00Z` (L12) **non corrigé** — lock `libéré` → règle « annotation seule » appliquée (cause racine identifiée : heure locale suffixée Z ; valeur réelle UTC non réécrite pour préserver l'historique) — COORD1 2026-12-30T21:20:26Z
- note COORD1: horodatage futur signalé (21:30:00Z), valeur réelle inconnue, lock libéré — historique intouchable, COORD1 2026-12-30T21:40:06Z (cause racine : heure locale suffixée Z)
