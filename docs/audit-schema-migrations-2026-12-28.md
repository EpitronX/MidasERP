# Audit schéma Drizzle ↔ migrations SQL — 2026-12-28

Périmètre (lecture seule) :
- `src/db/schema.ts` (registre central)
- `src/db/schema-metier.ts` (métier client)
- `src/db/schema-webhooks.ts`
- `src/db/schema-audit.ts`
- `drizzle/0000_*.sql` → `drizzle/0031_*.sql`
- `drizzle/meta/_journal.json` et `drizzle/meta/00NN_snapshot.json`

## Verdict

**Aucun écart structurel table / colonne / type / nullabilité / défaut / clé primaire / FK / index / contrainte unique / enum** entre les 4 fichiers Drizzle et l'état cumulé des migrations SQL.

| Objet | Schémas TS | SQL cumulé | Écarts |
|---|---:|---:|---:|
| Tables | 76 | 76 | 0 |
| Colonnes | 76 tables couvertes | 76 tables couvertes | 0 |
| Types / nullabilité / défauts | — | — | 0 |
| Clés primaires (dont `preferences_notifications.utilisateur_id`, `devises.code`) | — | — | 0 |
| Clés étrangères | 75 (`references(...)`) | 75 (`FOREIGN KEY`) | 0 |
| `ON DELETE cascade` | 8 déclarations | 8 FK `ON DELETE cascade` | 0 |
| Index non uniques | 3 (`webhooks_livraisons_a_traiter_idx`, `audit_log_entite_idx`, `audit_log_horodatage_idx`) | 3 `CREATE INDEX` | 0 |
| Contraintes UNIQUE | 17 (dont `.unique()` de colonne et `unique().on(...)`) | 17 `CONSTRAINT ... UNIQUE` | 0 |
| Types enum PostgreSQL | 30 types / valeurs alignées | 30 `CREATE TYPE` + 3 `ALTER TYPE ADD VALUE` | 0 |

Points vérifiés explicitement :
- Les 3 `ALTER TYPE ... ADD VALUE` sont reflétés côté TS : `role` (+ `pilotage` 0011, + `editeur` 0013, cf. `schema-metier.ts:15-30`), `type_document` (+ `devis` 0024, `schema-metier.ts:553`).
- Les FK ajoutées par migrations (`utilisateurs.artiste_id` 0004, `*.responsable_id` 0026, `scanne_par` 0019, `taux_change_id` 0029, webhooks 0030, audit_log 0031, etc.) sont bien déclarées dans les schémas TS (certaines avec annotation `AnyPgColumn`, ex. `schema-metier.ts:58,85,113,131`).
- Les colonnes `version` ajoutées aux 15 tables métier par `0031_ajoute_audit_log_et_versions.sql` sont présentes dans `schema-metier.ts` (ex. `lieux:70`, `artistes:92`, `contacts:120`, `evenements:141`, `billets:209`, `paiements:248`, `mouvements:286`, `echeances:296`, `financements:307`, `adherents:316`, `cotisations:327`, `budget:393`, `materiel:405`, `echanges:414`, `consentements:425`).
- Les colonnes ajoutées par `0029` (`schema-metier.ts` `devises`, `taux_change`, `taux_tva`, `parametres_entite`, `imports_solde_ouverture`, `traductions_interface`) sont alignées avec `0029_mise_en_marche_onboarding_devises_i18n.sql`.
- `drizzle/meta/0031_snapshot.json` contient 76 tables, 75 FK, 3 index, aucune colonne divergente par rapport aux schémas TS.

## Constats hors structure (à connaître, non comptés comme écarts table/colonne/index/FK)

1. **Nombre réel de migrations : 32, pas 31.** `drizzle/meta/_journal.json` contient 32 entrées (`idx` 0 à 31, de `0000_neat_darkstar` à `0031_ajoute_audit_log_et_versions`) ; 32 fichiers `.sql` et 32 snapshots `drizzle/meta/0000_snapshot.json`→`0031_snapshot.json` existent. Aucun fichier SQL orphelin ni entrée de journal sans fichier.
2. **Horodatages `when` non monotones dans `drizzle/meta/_journal.json`** (les dates ne suivent pas l'ordre `idx`) :
   - `0023_ajoute_diffusion` : `1798376220438` < `1798388867299` (`0022_ajoute_page_demandes_amelioration`)
   - `0026_ajoute_responsable_assigne` : `1798393367360`
   - `0027_chatter_et_rgpd_adresse` : `1798388465573`
   - `0028_ajoute_prospection_multicanal` : `1798397498517`
   - `0029_mise_en_marche_onboarding_devises_i18n` : `1798388986331`
   (impact limité : `_journal.json` s'applique par `idx`/ordre de liste, mais ces valeurs rendent le tri par `when` incohérent.)
3. **Objets SQL non modélisables dans Drizzle** : `0031_ajoute_audit_log_et_versions.sql:41-49` crée la fonction `interdire_modification_audit_log()` et le trigger `audit_log_immuable` (`BEFORE UPDATE OR DELETE ON audit_log`), absents de `src/db/schema-audit.ts`. C'est attendu avec Drizzle mais à préserver si un `drizzle-kit push` est envisagé (le trigger serait sinon recréé/perdu selon la stratégie).
4. **Données de référence injectées par migration** : `0029_mise_en_marche_onboarding_devises_i18n.sql:77-82` insère 4 devises (`EUR`, `USD`, `CHF`, `GBP`) dans `devises`. Donnée non décrite dans les schémas TS (comportement normal) ; à garder en tête pour l'idempotence/les environnements neufs.
5. **Colonnes tableau avec défaut `[]`** : `cles_api.scopes` (`schema.ts:239`), `modules_versions.capacites_demandees` (`schema.ts:334`) et `capacites_approuvees` (`schema.ts:335`) utilisent `.default([])` côté TS ; le SQL généré correspondant est `DEFAULT '{}'` (`0021_ajoute_api_publique.sql:8`, `0017_ajoute_store_modules.sql`). Sémantiquement équivalent.

## Trigger audit immuable (0031)

La migration **0031** (`0031_ajoute_audit_log_et_versions.sql:41-49`) crée la fonction PostgreSQL `interdire_modification_audit_log()` et le trigger `audit_log_immuable` (`BEFORE UPDATE OR DELETE ON audit_log`). Ces deux objets ne sont pas modélisables via Drizzle (`src/db/schema-audit.ts`). Ils doivent être **préservés** en cas d'exécution d'un `drizzle-kit push` ; dans le cas contraire, le trigger serait recréé à partir du schéma TS ou supprimé, ce qui briserait le mécanisme d'immuabilité de la table d'audit.

## Note trigger audit

Mise en garde : la migration **0031** (`0031_ajoute_audit_log_et_versions.sql:41-49`) crée la fonction PostgreSQL `interdire_modification_audit_log()` et le trigger `audit_log_immuable` (`BEFORE UPDATE OR DELETE ON audit_log`). Ces deux objets ne sont pas modélisables via Drizzle (ils n'apparaissent pas dans `src/db/schema-audit.ts`). Ils doivent être **préservés** en cas d'exécution d'un `drizzle-kit push` ; dans le cas contraire, le trigger serait recréé à partir du schéma TS ou supprimé, ce qui briserait le mécanisme d'immuabilité de la table d'audit.

## Conclusion

Aucun écart de schéma concret (table, colonne, index, FK, unique, enum) détecté entre les 4 définitions Drizzle et les 32 migrations SQL + journal/snapshots. Seuls points d'attention : métadonnées de journal (32 entrées, horodatages non monotones), trigger d'immuabilité et insert de seed dans les migrations.
