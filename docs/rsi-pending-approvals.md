# RSI Pending Human Approval

Last updated: 2027-01-01T09:50:00.000Z

1. **[architecture]** Daemons automation Node v26 incompatibles
   - Reason: coord-status.ts/coord-health.ts rapportent ALERTE heartbeats stale sur Node.js v26.15.1. Nécessite refactor ou pin Node version.

2. **[architecture]** Synchronisation observation RSI vs activité git concurrente
   - Reason: Agent git modifie les fichiers bus (coord-status.md, phase1-coord-log.md, locks) pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique.

3. **[config]** Couverture de tests non mesurée (@vitest/coverage-v8 absent ou non exécuté)
   - Reason: Ajouter @vitest/coverage-v8 aux devDependencies et configurer vitest.config.ts pour rapport couverture. Seuil minimal à définir.

---

## RSI Couche 1 — Vague W1 (src/db/ + drizzle/) — 2027-01-01

4. **[architecture]** Infrastructure tests schémas Drizzle manquante
   - Reason: 5 fichiers schémas critiques (schema.ts, schema-metier.ts, schema-audit.ts, schema-webhooks.ts, index.ts) ont **0 tests** structurels (tables, enums, FK, indexes, contraintes). Seed/bootstrap scripts aussi sans tests.
   - Impact: Régressions DDL non détectées, pas de validation CI structurelle.
   - Options: (a) Snapshot testing Drizzle (`drizzle-kit introspect` + comparaison JSON), (b) Tests unitaires schémas via `drizzle-orm` introspection, (c) Intégration Testcontainers PG + `drizzle` migré.
   - Décision requise : choisir approche + estimer effort (Taille M/L).

5. **[architecture]** Pool sizing DB centralisé via variables d'env
   - Reason: `src/db/index.ts` utilise `postgres()` sans `max`/`idle_timeout` configurables (W1-F02 corrigé localement avec `DB_POOL_MAX`/`DB_IDLE_TIMEOUT` defaults 10/30s). Besoin convention transverse : tous points d'entrée DB (index.ts, scripts, tests, migrations) utilisent mêmes variables.
   - Décision requise : Valider variables `DB_POOL_MAX`, `DB_IDLE_TIMEOUT` dans `.env.example` + `docker-compose*.yml` + scripts bootstrap.

6. **[architecture]** Convention précision `numeric` standardisée
   - Reason: Champs montants/prix sans précision explicite (W1-F04, F08, F09). PostgreSQL `numeric` sans précision = précision variable, risque arrondis.
   - Convention proposée :
     - Montants financiers : `numeric(15,2)` (cohérence `lignes_ecriture.montant` migration 0038)
     - Prix/tarifs : `numeric(10,2)`
     - Compteurs/entiers : `integer` ou `numeric(10,0)`
   - Impact: Nouvelles migrations additives sur schema.ts + schema-metier.ts (prix, montant, budget, paiements).
   - Décision requise : Valider convention + plan migrations (Taille M).

