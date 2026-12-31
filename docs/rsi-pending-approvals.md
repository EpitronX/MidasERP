# RSI Pending Human Approval

Last updated: 2026-12-31T19:36:14.496Z (updated by FINAL RSI pass)

## Items résolus lors de cette passe (FINAL)

1. ✅ **Registre coordinateurs corrompu (mojibake U+FFFD)** — RÉSOLU
   - Fix: `docs/coord-registry.md` et `docs/phase1-coord-registry.md` nettoyés (0 U+FFFD restants)
   - Preuve: `registry_mojibake: false` dans OBSERVE RSI

2. ✅ **Heartbeats stale (12 coordinateurs morts)** — RÉSOLU
   - Fix: purge automatique des 12 heartbeats >15min (statut actif, lastUpdate 2026-12-30)
   - Preuve: 12 fichiers `heartbeat-*` / `phase1-heartbeat-*` supprimés

3. ⚠️ **Daemons automation Node v26 incompatibles** — FAUX POSITIF
   - `checkDaemonTimers()` retourne `ok: true` (patterns `setTimeout` récursif + `unref()` vérifiés dans `coord-polling.ts`, `coord-automation.ts`)
   - L'alerte "heartbeats stale" venait des coordinateurs morts (item 2), pas d'incompatibilité Node v26
   - Aucune action requise

## Items architecture en attente validation humaine

1. **[architecture]** Cohérence tâches/locks (T-023, T-055, T-053)
   - Reason: T-023 marqué FAIT dans tableau principal mais notes disent EN_COURS ; T-055 cité locké dans master-directives mais lock absent ; T-053 'FAIT infirmé'. État unique à réconcilier (fichiers bus, ne pas modifier directement).

2. **[architecture]** Synchronisation observation RSI vs activité git concurrente
   - Reason: Daemons modifient `coord-status.md`, `phase1-coord-log.md`, locks pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique (déjà implémenté dans `d3398d2` mais pas complet).