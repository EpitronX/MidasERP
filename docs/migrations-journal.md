32 migrations 0000-0031.
_journal.json: timestamps non monotones (observation).
0029 seed idempotent (ON CONFLICT DO NOTHING).
0031 trigger audit hors Drizzle: ne pas modifier.

---

## RSI Couche 1 — Vague W1 Findings (2027-01-01)

### W1-F13 : Migration 0033 absente (gap numérotation)
- **Constat** : Chaîne migrations 0000 → 0038, mais 0033 manquant entre 0032 (`ajoute_previsionnel_billetterie_anti_surreservation.sql`) et 0034 (`add_fk_cles_api_brevo_quota.sql`).
- **Journal `_journal.json`** : Pas d'entrée pour 0033.
- **Snapshots `meta/`** : Pas de `0033_snapshot.json`.
- **Hypothèse** : Migration 0033 créée puis supprimée/non committée lors réconciliation (commit 84443ef a réconcilié 0032/0034). Aucune trace dans git log des migrations.
- **Impact** : Traçabilité incomplète — gap dans numérotation séquentielle.
- **Action** : Documenté ici pour traçabilité. **Ne pas créer migration 0033 rétroactivement** (risque désynchronisation `check:migrations`). Si besoin, prochaine migration sera 0039.

### W1-F14 : Migration 0035 nom non descriptif
- **Fichier** : `drizzle/0035_fantastic_flatman.sql`
- **Contenu** : Création table `rate_limit_counters` (limiteur Postgres multi-instance, T-024).
- **Convention violée** : Nommage `NNNN_description.sql` descriptif attendu.
- **Cause** : Génération automatique Drizzle (nom aléatoire) non revu avant commit.
- **Impact** : Lisibilité historique réduite.
- **Action** : **Migration déjà appliquée = NE PAS RENOMMER** (risque `check:migrations` échec). Documenté ici pour traçabilité. Prochaines migrations : respecter convention `NNNN_description.sql` explicite.