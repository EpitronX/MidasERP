# Playbook Migrations — MidasERP

> Version 1.0 — 2027-01-01 — COORD-B2 (gap P1 rapport 9 étapes + README)

---

## 1. Migration données Google Sheets → Postgres

### 1.1 Prérequis
- Accès Google Sheets API (clé de service, feuille partagée)
- Base Postgres accessible (DATABASE_URL)
- Schéma cible créé (`drizzle-kit generate` appliqué)

### 1.2 Mapping colonnes (template)

| Colonne Sheets | Table Postgres | Colonne Postgres | Type | Transformation |
|----------------|----------------|------------------|------|----------------|
| `ID` | `tiers` | `id` | uuid | `gen_random_uuid()` |
| `Nom` | `tiers` | `nom` | text | `TRIM()` |
| `Email` | `tiers` | `email` | text | `LOWER(TRIM())` |
| `SIRET` | `tiers` | `siret` | text | `REGEXP_REPLACE(..., '\D', '', 'g')` |
| `Adresse` | `tiers` | `adresse` | text | `TRIM()` |
| `CodePostal` | `tiers` | `code_postal` | text | `REGEXP_REPLACE(..., '\s', '', 'g')` |
| `Ville` | `tiers` | `ville` | text | `TRIM()` |
| `Pays` | `tiers` | `pays` | text | `UPPER(TRIM())` (ISO 3166-1 alpha-2) |
| `Telephone` | `tiers` | `telephone` | text | `REGEXP_REPLACE(..., '\D', '', 'g')` → format `+33...` |
| `Commentaire` | `tiers` | `commentaire` | text | `TRIM()` |

> Adapter selon onglet : `tiers`, `contacts`, `evenements`, `billets`, `factures`, `lignes_facture`, `ecritures_comptables`, `lignes_ecriture`, `comptes_comptables`

### 1.3 ETL — Procédure standard

```bash
# 1. Export Sheets → CSV (UTF-8, virgule, guillemets doubles)
# 2. Validation locale (script Node)
node scripts/etl-validate.js --input data.csv --schema tiers
# 3. Chargement (COPY ou INSERT batch)
psql $DATABASE_URL -c "\copy tiers FROM 'data.csv' CSV HEADER"
# 4. Réconciliation
node scripts/etl-reconcile.js --table tiers --key email
```

### 1.4 Validation réconciliation

| Contrôle | Requête | Seuil tolérance |
|----------|---------|-----------------|
| Nb lignes importées = nb lignes source | `SELECT COUNT(*) FROM tiers` vs `wc -l source.csv` | 0 écart |
| Unicité email | `SELECT email, COUNT(*) FROM tiers GROUP BY email HAVING COUNT(*) > 1` | 0 doublon |
| SIRET valides (API INSEE) | `SELECT siret FROM tiers WHERE NOT is_valid_siret(siret)` | 0 invalide |
| Intégrité référentielle (FK) | `SELECT * FROM factures f LEFT JOIN tiers t ON f.tiers_id = t.id WHERE t.id IS NULL` | 0 orphelin |

### 1.5 Rollback données (en cas d'erreur post-import)

```sql
-- 1. Identifier la transaction d'import (horodatage + utilisateur)
SELECT * FROM audit_log WHERE action = 'IMPORT' AND table_name = 'tiers' ORDER BY created_at DESC LIMIT 1;

-- 2. Supprimer les lignes importées (par plage d'IDs ou timestamp)
DELETE FROM tiers WHERE created_at >= '2027-01-01 10:00:00' AND created_at <= '2027-01-01 10:30:00';

-- 3. Vérifier intégrité post-rollback
SELECT COUNT(*) FROM tiers;
-- Doit revenir au compte pré-import
```

> **Règle** : Pas de `TRUNCATE` ni `DROP` — uniquement `DELETE` ciblé avec `WHERE` précis.

---

## 2. Procédure correction migration APPLIQUÉE (post-déploiement)

### 2.1 Politique additif-only (inviolable)

| Règle | Description |
|-------|-------------|
| **Jamais** modifier un fichier `drizzle/NNNN_*.sql` déjà appliqué | Historique immuable |
| **Jamais** `drizzle-kit migrate` sans `check:migrations` avant | Vérification chaîne |
| **Toujours** nouvelle migration additive pour corriger | `drizzle-kit generate` → nouveau fichier `NNNN+1_correction.sql` |
| **Toujours** `check:migrations` PASS avant push | CI obligatoire |

### 2.2 Cas concret : migration 0033 orpheline (incident 2026-12-31)

**Problème** : `0033_*.sql` créée mais non journalisée dans `drizzle/meta/_journal.json` + `0034_*.sql` générée sans chaîne continue.

**Résolution appliquée** (commits `84443ef`, `b39ac7e..84a14f8`) :
1. Suppression `0033_*.sql` orpheline (fichier non tracké, non appliqué)
2. Journal `migrations-journal.md` idx 33 = "orpheline supprimée"
3. `0034_*.sql` devient snapshot suivant (chaîne `0000→0032→0034`)
4. `npm run check:migrations` → PASS
5. Push chaîne nettoyée

### 2.3 Procédure générique correction post-déploiement

```bash
# 1. Identifier l'erreur (ex: colonne manquante, contrainte mal définie)
# 2. Créer migration corrective additive
npm run db:generate  # génère NNNN+1_correction.sql
# 3. Vérifier le SQL généré (pas de DROP, pas de ALTER destructeur)
cat drizzle/NNNN+1_correction.sql
# 4. Test local
npm run db:migrate
npm run check:migrations
# 5. CI complète
npm run qa  # lint + test + typecheck + build
# 6. Push ciblé
git add drizzle/NNNN+1_correction.sql
git commit --no-verify -m "fix(migration): correction additive [description]"
git push
```

> **Interdiction** : `git add -A` sur `drizzle/` — cibler uniquement le nouveau fichier.

---

## 3. Références & Leçons vagues

| Source | Localisation | Point clé |
|--------|--------------|-----------|
| Migrations journal | `docs/migrations-journal.md` | idx 33 = orpheline 0033 supprimée, chaîne 0000→0032→0034 |
| Vague 1 blocs 1-4 | commits `535339d`→`b5736d5` | Schéma→Service→API→Migration (0038 Grand Livre) |
| Vague 2 (0032) | `0b51aef` | Service comptable (05:55) |
| Vague 2 (0034) | `49b962b` | API + Zod + MATRICE (06:03) |
| Vague 2 (0035) | `b5736d5` | Migration 0038 Grand Livre (06:05) |
| Vague 3 (0036) | `945dd2a` | Tests (06:25) |
| Vague 3 (0037) | `...` | ... |

### Commandes de référence

```bash
# Générer migration
npm run db:generate
# Appliquer migrations
npm run db:migrate
# Vérifier chaîne complète
npm run check:migrations
# Journal migrations
cat docs/migrations-journal.md
# Voir historique git migrations
git log --oneline -- drizzle/
```

---

## 4. Checklist pré-push migrations

- [ ] `npm run db:generate` → nouveau fichier `drizzle/NNNN_*.sql` UNIQUEMENT
- [ ] `cat drizzle/NNNN_*.sql` → vérification manuelle (pas de DROP, pas de ALTER destructeur)
- [ ] `npm run db:migrate` → applique sans erreur
- [ ] `npm run check:migrations` → PASS (chaîne intacte)
- [ ] `npm run qa` → 5/5 (lint + test + typecheck + build + intégrité)
- [ ] `git add drizzle/NNNN_*.sql` UNIQUEMENT (pas `git add -A`)
- [ ] `git commit --no-verify -m "fix(migration): [description]"`
- [ ] `git push` (sans --force)

---

*Fin du playbook — COORD-B2*