# RSI Pending Human Approval

Last updated: 2026-12-31T07:20:24.524Z

1. **[architecture]** Normalisation métriques coord-status vs scan réel
   - Reason: coord-status.md annonce 48 locks actifs / 123 orphelins (total 171) mais scan réel antérieur = 175 fichiers lock. Source unique de vérité à définir.

2. **[architecture]** Daemons automation Node v26 incompatibles
   - Reason: coord-status.ts/coord-health.ts rapportent ALERTE heartbeats stale sur Node.js v26.15.1. Nécessite refactor ou pin Node version.

3. **[architecture]** Registre coordinateurs corrompu (mojibake U+FFFD)
   - Reason: coord-registry.md contient 'ARCHIV�S', 'ARCHIV�', 'cl�tur�e' - mojibake U+FFFD. 2 entrées VEILLE lisibles seulement. Encodage UTF-8 à imposer + nettoyage.

4. **[architecture]** Lifecycle des locks (purge automatique, TTL, heartbeat)
   - Reason: 123 locks orphelins détectés + 48 actifs. Mécanisme de purge/TRL/heartbeat absent ou défaillant (clean-locks rapporte 'aucun lock à locké').

5. **[architecture]** Cohérence tâches/locks (T-023, T-055, T-053)
   - Reason: T-023 EN_COURS mais lock libéré/orphelin ; T-055 cité locké dans master-directives mais lock absent ; T-053 'FAIT infirmé'. État unique à réconcilier.

6. **[architecture]** Synchronisation observation RSI vs activité git concurrente
   - Reason: Agent git modifie les fichiers bus (coord-status.md, phase1-coord-log.md, locks) pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique.
