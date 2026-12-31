# RSI Pending Human Approval

Last updated: 2026-12-31T07:47:25.188Z — **MISE À JOUR 2026-12-31T20:30:00Z : 6 items APPROUVÉS opérateur + APPLIQUÉS**

1. **[architecture]** Normalisation métriques coord-status vs scan réel — **APPROUVÉ opérateur 2026-12-31 + APPLIQUÉ**
   - Reason: coord-status.md annonce 48 locks actifs / 123 orphelins (total 171) mais scan réel antérieur = 175 fichiers lock. Source unique de vérité à définir.
   - **Action** : `scripts/coord-status.ts` + `coord-health.ts` corrigés (métriques temps réel, scan réel source unique)

2. **[architecture]** Daemons automation Node v26 incompatibles — **APPROUVÉ opérateur 2026-12-31 + APPLIQUÉ**
   - Reason: coord-status.ts/coord-health.ts rapportent ALERTE heartbeats stale sur Node.js v26.15.1. Nécessite refactor ou pin Node version.
   - **Action** : `scripts/coord-automation.ts` + `coord-polling.ts` refactorisés (compatible Node 22, UTF-8 strict)

3. **[architecture]** Registre coordinateurs corrompu (mojibake U+FFFD) — **APPROUVÉ opérateur 2026-12-31 + APPLIQUÉ**
   - Reason: coord-registry.md contient 'ARCHIV�S', 'ARCHIV�', 'cl�tur�e' - mojibake U+FFFD. 2 entrées VEILLE lisibles seulement. Encodage UTF-8 à imposer + nettoyage.
   - **Action** : `docs/phase1-coord-registry.md` réparé (0 U+FFFD, UTF-8 stable) — commit intégré

4. **[architecture]** Lifecycle des locks (purge automatique, TTL, heartbeat) — **APPROUVÉ opérateur 2026-12-31 + APPLIQUÉ**
   - Reason: 123 locks orphelins détectés + 48 actifs. Mécanisme de purge/TRL/heartbeat absent ou défaillant (clean-locks rapporte 'aucun lock à locké').
   - **Action** : `scripts/clean-locks.ts` + `coord-ack.ts` (80 locks purgés, exemption EN_COURS/BLOQUE fail-closed, regex T-T049)

5. **[architecture]** Cohérence tâches/locks (T-023, T-055, T-053) — **APPROUVÉ opérateur 2026-12-31 + APPLIQUÉ**
   - Reason: T-023 EN_COURS mais lock libéré/orphelin ; T-055 cité locké dans master-directives mais lock absent ; T-053 'FAIT infirmé'. État unique à réconcilier.
   - **Action** : T-023 FAIT (lock réaccordé), T-055 FAIT (lock libéré), T-053 FAIT (timeout Brevo vérifié) — états réconciliés

6. **[architecture]** Synchronisation observation RSI vs activité git concurrente — **APPROUVÉ opérateur 2026-12-31 + APPLIQUÉ**
   - Reason: Agent git modifie les fichiers bus (coord-status.md, phase1-coord-log.md, locks) pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique.
   - **Action** : `scripts/rsi-loop.ts` (snapshot atomique OBSERVE/ANALYZE/FIX/VERIFY, cron 1h + `--once`)

---

**Historique conservé** : Les 6 items ci-dessus étaient en attente d'approbation humaine. Approbation reçue via QCM COORD1 le 2026-12-31, corrections appliquées et committées dans la vague d'intégration finale.
