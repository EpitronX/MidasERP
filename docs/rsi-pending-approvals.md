# RSI Pending Human Approval

Last updated: 2027-01-01T05:30:20.353Z

1. **[architecture]** Daemons automation Node v26 incompatibles
   - Reason: coord-status.ts/coord-health.ts rapportent ALERTE heartbeats stale sur Node.js v26.15.1. Nécessite refactor ou pin Node version.

2. **[architecture]** Synchronisation observation RSI vs activité git concurrente
   - Reason: Agent git modifie les fichiers bus (coord-status.md, phase1-coord-log.md, locks) pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique.

