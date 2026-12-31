# RSI Pending Human Approval

Last updated: 2026-12-31T22:44:50.752Z

1. **[architecture]** Daemons automation Node v26 incompatibles
   - Reason: coord-status.ts/coord-health.ts rapportent ALERTE heartbeats stale sur Node.js v26.15.1. Nécessite refactor ou pin Node version.

2. **[architecture]** Cohérence tâches/locks (T-023, T-055, T-053)
   - Reason: T-023 EN_COURS mais lock libéré/orphelin ; T-055 cité locké dans master-directives mais lock absent ; T-053 'FAIT infirmé'. État unique à réconcilier.

3. **[architecture]** Synchronisation observation RSI vs activité git concurrente
   - Reason: Agent git modifie les fichiers bus (coord-status.md, phase1-coord-log.md, locks) pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique.

4. **[config]** Couverture de tests non mesurée (@vitest/coverage-v8 absent ou non exécuté)
   - Reason: Ajouter @vitest/coverage-v8 aux devDependencies et configurer vitest.config.ts pour rapport couverture. Seuil minimal à définir.

