# Verrou drizzle/ — A3 en attente

- statut: locké
- owner: COORD1
- horodatage: 2026-12-30T22:21:01.222Z
- tâche: AUCUNE écriture drizzle/ sans GO A3 (piège 0032_snapshot.json confirmé)
- motif: drizzle/meta/_journal.json porte idx 32 committé par 66d5a7a SANS git add -f du snapshot ignoré par .gitignore:13 → db:generate sur clone frais re-propose les objets
- commande prête: git add -f drizzle/meta/0032_snapshot.json (puis commit isolé pathspec) — **EXÉCUTÉE** par `f4c48c0` (piège D05 résolu : 33/33 snapshots trackés)
- accord: en attente du parent (registre escalade A4, section A3)

## Mise à jour — audit de cohérence drizzle (2026-12-31, sous GO COORD1)

- **GO A3 jamais délivré ; 3 commits de cohérence passés sous GO COORD1 audit `66d5a7a`, `f4c48c0`, `71aaddf` ; aucune exécution de migration autorisée — Q-PARENT-01 en attente.**
- Cohérence vérifiée (lecture seule) : `npx.cmd drizzle-kit check` → « Everything's fine » (exit 0) ; `npx.cmd tsx scripts/test-migration.ts` (audit statique) → OK, 33 migrations, journal ↔ SQL ↔ snapshots cohérents ; `npm.cmd run check:migrations` → exit 0 ; chaîne `id`/`prevId` des snapshots continue (0000→0032) ; `0032_snapshot.json` (tracké par `f4c48c0`) correspond exactement au SQL 0032 (table `parametres_financiers`, colonnes `billets.statut`/`rang_liste_attente`, `echeances.sens`/`recurrence`/`actif`, `evenements.capacite`, enum `profil_organisation`).
- Verdict `71aaddf` (0027 `ADD COLUMN IF NOT EXISTS`) : **ratifié** — migration **non appliquée nulle part** (preuve : `0024` ajoute la même colonne `contacts.adresse` sans `IF NOT EXISTS` et précède `0027` dans le journal → toute tentative échoue en 42701 et est rollbackée par le migrator, cf. `docs/coord-20261230-004111-3ouu-report.md` §3.4 ; aucun relevé d'application dans les docs, `docs/phase-4-migration-tests.md` = « À faire », go-live prod = « ? »). Aucun revert.
- Réserve ouverte : `.gitignore:13` (`drizzle/meta`) toujours actif → tout futur `*_snapshot.json` exige `git add -f` (ou retirer la règle sous GO).
- `docs/lock-t025-migration-doublon-0022.md` : **orphelin** (owner COORD1, TTL dépassé, aucun heartbeat actif — cf. `docs/conflits.md` ligne « lock-orphelin »).
