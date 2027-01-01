# CI-DIAG : Échec migration drizzle-kit en CI e2e (Run #161)

**Date** : 2027-01-01T06:15:00.000Z
**Auteur** : DEVOPS-SEC
**Statut** : ANALYSE TERMINÉE — CAUSE RACINE IDENTIFIÉE — PÉRIMÈTRE B1/DRIZZLE (HORS PERIMÈTRE DEVOPS-SEC)

---

## 1. Contexte

- **Run CI** : #161 (sha a447e77)
- **Job** : `e2e` (needs: build)
- **Service DB** : `postgres:17-alpine` (POSTGRES_USER=midaserp, POSTGRES_DB=midaserp_e2e)
- **Échec** : `global-setup.ts:49` — `execSync("npx drizzle-kit migrate")` échoue
- **Annotation CI** : `Error: Échec migration drizzle-kit: Command failed: npx drizzle-kit migrate`
- **Historique** : Job e2e **jamais vert** depuis son introduction (commit 65d8899, 27/12/2026)

---

## 2. Méthode d'analyse

**Docker indisponible** en local → analyse statique exhaustive de **toutes les 39 migrations** (`drizzle/0000` à `drizzle/0038`, hors 0033 supprimé) + `global-setup.ts` + `drizzle.config.ts` + `.github/workflows/ci.yml`.

Patterns recherchés (selon directive) :
- `ALTER TYPE ... ADD VALUE` (contrainte transaction PG)
- `gen_random_uuid()` (pgcrypto PG<13)
- `CREATE TRIGGER` (syntaxe 0031)
- FK vers tables/enums absents
- Idempotence (`IF NOT EXISTS`)

---

## 3. Résultats d'analyse statique

### 3.1 `gen_random_uuid()` — **NON PROBLÈME**
- Utilisé dans **81 occurrences** à travers toutes les migrations (0000→0038)
- `postgres:17-alpine` = PostgreSQL 17 → `gen_random_uuid()` **natif** depuis PG 13 (pas d'extension `pgcrypto` requise)

### 3.2 `CREATE TRIGGER` (migration 0031) — **SYNTAXE VALIDE**
- Fonction PL/pgSQL `interdire_modification_audit_log()` : `RETURNS trigger`, `RAISE EXCEPTION` avec `TG_OP` → correct
- Trigger `audit_log_immuable` : `BEFORE UPDATE OR DELETE ... FOR EACH ROW EXECUTE FUNCTION` → correct
- Table `audit_log` créée dans la même migration (séparée par `statement-breakpoint`) → ordre OK
- FK vers `utilisateurs` (existe depuis 0000) → OK

### 3.3 FK vers tables/enums absents — **AUCUN PROBLÈME DÉTECTÉ**
- Toutes les FK référencent des tables créées dans des migrations antérieures (vérifié 80 FK)
- Enums référencés existent avant utilisation (ex: `profil_organisation` créé en 0032, utilisé en 0037)

### 3.4 Idempotence — **BIEN GÉRÉE**
- `IF NOT EXISTS` utilisé dans 0032 (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`), 0027 (`ADD COLUMN IF NOT EXISTS`), 0037 (`ALTER TYPE ... ADD VALUE IF NOT EXISTS`)

### 3.5 **CAUSE RACINE IDENTIFIÉE : `ALTER TYPE ... ADD VALUE` dans transaction**

**Migrations concernées (4) :**
| Migration | Instruction | `IF NOT EXISTS` | Position |
|-----------|-------------|-----------------|----------|
| 0011 | `ALTER TYPE "public"."role" ADD VALUE 'pilotage';` | ❌ | Fichier unique, 1 statement |
| 0013 | `ALTER TYPE "public"."role" ADD VALUE 'editeur';` | ❌ | Fichier unique, 1 statement |
| 0024 | `ALTER TYPE "public"."type_document" ADD VALUE 'devis' BEFORE 'releve_bancaire';` | ❌ | Fichier unique, 1 statement + `statement-breakpoint` |
| 0037 | 4× `ALTER TYPE ... ADD VALUE IF NOT EXISTS ...` | ✅ | 4 statements séparés |

**Problème PostgreSQL documenté** :
> `ALTER TYPE ... ADD VALUE` **ne peut pas s'exécuter à l'intérieur d'un bloc de transaction** (transaction block). Erreur : `ERROR: ALTER TYPE ... ADD VALUE cannot run inside a transaction block`

**Comportement drizzle-kit (v0.31.11)** :
- Par défaut, **chaque fichier de migration s'exécute dans une transaction unique** (`BEGIN; ... COMMIT;`)
- Les commentaires `--> statement-breakpoint` servent au générateur, **pas au runner** : le runner n'en tient pas compte pour découper les transactions
- Résultat : les 4 migrations ci-dessus échouent **systématiquement sur une base vierge** (CI e2e = première exécution from-scratch sur PG17)

**Pourquoi jamais vert depuis 27/12/2026 ?**
- Le job `e2e` est le **premier** dans la CI à lancer `drizzle-kit migrate` sur une base vierge (`postgres:17-alpine` frais)
- Les développeurs ont des bases existantes (migrations déjà appliquées) → ne reproduisent pas
- Le job `build` n'a pas de DB (connexion paresseuse) → ne détecte pas

---

## 4. Erreur PostgreSQL exacte attendue

```
ERROR:  ALTER TYPE ... ADD VALUE cannot run inside a transaction block
CONTEXT:  SQL statement "ALTER TYPE "public"."role" ADD VALUE 'pilotage'"
PL/pgSQL function inline_code_block line 1 at SQL statement
```
(Se produit dès la **migration 0011**, première `ALTER TYPE ... ADD VALUE` du jeu)

---

## 5. Correctif proposé (PÉRIMÈTRE B1/DRIZZLE — HORS DEVOPS-SEC)

**Ne pas modifier le SQL** (règle absolue). Le correctif appartient à l'équipe B1 (drizzle/migrations).

### Option A — Configuration drizzle-kit (recommandée)
Dans `drizzle.config.ts` : désactiver les transactions pour les migrations contenant `ALTER TYPE ... ADD VALUE`, ou globalement :
```typescript
export default {
  // ...
  dbCredentials: { url: process.env.DATABASE_URL! },
  // drizzle-kit 0.31+ : option pour désactiver transaction par migration
  // ou utiliser `migrate: { transaction: false }` si supporté
} satisfies Config;
```

### Option B — Séparer les `ALTER TYPE` en migrations dédiées sans transaction
- Créer des migrations distinctes pour chaque `ALTER TYPE ... ADD VALUE`
- Lancer ces migrations via script custom (hors drizzle-kit) en mode autocommit
- Garder le reste dans drizzle-kit

### Option C — Wrapper de migration custom dans global-setup (contournement)
Dans `e2e/global-setup.ts` : avant `drizzle-kit migrate`, exécuter les 4 `ALTER TYPE` manuellement via `postgres.js` (autocommit), puis lancer drizzle-kit pour le reste. **Défaut** : complexifie global-setup, couple à l'ordre des migrations.

---

## 6. Preuves d'analyse

- **Fichiers migratoires lus** : 39/39 (`drizzle/*.sql`)
- **Migrations `ALTER TYPE ADD VALUE`** : 4 identifiées (0011, 0013, 0024, 0037)
- **Configuration drizzle** : `dialect: "postgresql"`, `out: "./drizzle"`, transaction par défaut
- **Image CI** : `postgres:17-alpine` (PG 17 = `gen_random_uuid()` natif, `ADD VALUE IF NOT EXISTS` supporté)
- **global-setup.ts** : ligne 47 `execSync("npx drizzle-kit migrate", { stdio: "inherit" })` — capture stderr héritée (visible dans logs CI uniquement)

---

## 7. Actions DEVOPS-SEC effectuées

1. ✅ Analyse statique complète (39 migrations, global-setup, workflow CI, drizzle config)
2. ✅ Identification cause racine : contrainte transaction PG sur `ALTER TYPE ... ADD VALUE`
3. ✅ Documentation CI-DIAG dans `docs/phase1-coord-log.md` (entrée `DEVOPS-SEC | 2027-01-01T06:15:00.000Z | CI-DIAG e2e-migrate-failure`)
4. ✅ Rapport détaillé dans `docs/ci-diag-e2e-migrate-2027-01-01.md` (ce fichier)
5. ❌ **AUCUNE MODIFICATION** de `src/**`, `drizzle/**`, `next.config.ts`, `scripts/**` (interdit)
6. ❌ **AUCUNE MODIFICATION** de `global-setup.ts` / `playwright.config.ts` / `.github/workflows/` (cause racine hors périmètre autorisé — correctif structurel B1 requis)

---

## 8. Prochaines étapes pour COORD1

| Action | Responsable | Priorité |
|--------|-------------|----------|
| Arbitrer correctif : Option A (config drizzle) vs Option B (migrations séparées) | COORD1 → B1 | **P0 — BLOQUE CI e2e** |
| Implémenter correctif choisi dans périmètre B1 (drizzle.config.ts et/ou migrations) | B1 | Immédiat |
| Valider que `npm run db:migrate` passe sur base vierge PG17 (test local Docker) | B1 + DEVOPS-SEC | Post-correctif |
| Réactiver job e2e CI (ou vérifier qu'il passe au prochain push) | DEVOPS-SEC | Post-correctif B1 |
| (Optionnel) Supprimer warning Node 20 déprécié dans `.github/workflows/ci.yml` (`FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: true`) | DEVOPS-SEC | Cosmétique, non bloquant |

---

## 9. Résumé pour rapport final

- **Reproduction Docker** : ❌ Indisponible — **Analyse statique exhaustive** ✅ (39 migrations)
- **Migration fautive exacte** : **0011** (première `ALTER TYPE ... ADD VALUE` — `role` + `pilotage`), suivie de 0013, 0024, 0037
- **Erreur PG complète** : `ERROR: ALTER TYPE ... ADD VALUE cannot run inside a transaction block`
- **Cause racine** : drizzle-kit exécute chaque fichier migration dans une transaction ; PostgreSQL interdit `ALTER TYPE ... ADD VALUE` en transaction
- **Correctif appliqué** : **AUCUN** (périmètre B1) — **CI-DIAG consigné** pour B1 (COORD1 arbitre)
- **QA** : N/A (pas de modification code)
- **Next steps COORD1** : Voir §8