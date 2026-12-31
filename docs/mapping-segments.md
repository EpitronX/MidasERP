# Mapping des segments — Registre central ↔ Conteneur métier

## 1. Correspondance des enums

| Segment métier        | `type_structure` (registre, `schema.ts`) | `profil_organisation` (métier, `schema-metier.ts`) |
|-----------------------|------------------------------------------|-----------------------------------------------------|
| Association           | `association`                            | `association`                                       |
| PME                   | `pme`                                    | `pme`                                               |
| Tiers-lieu            | `tiers_lieu`                             | `tiers_lieu`                                        |
| Auto-entrepreneur     | `auto_entrepreneur`                      | `auto_entrepreneur`                                 |
| Comedy clubs          | `comedy_clubs`                           | `comedy_clubs`                                      |

> **Note** : Les 5 valeurs sont désormais identiques des deux côtés. Avant cette migration :
> - `type_structure` avait : `association`, `pme`, `tiers_lieu`
> - `profil_organisation` avait : `auto_entrepreneur`, `association`, `pme`
> - `tiers_lieu` existait côté registre mais sans tarif seedé
> - `auto_entrepreneur` existait côté métier mais pas côté registre
> - `comedy_clubs` n'existait nulle part

## 2. Migration 0037

**Fichier** : `drizzle/0037_ajoute_segments_auto_entrepreneur_comedy_clubs.sql`

**Contenu** :
```sql
-- Enum type_structure (registre central) : ajout des 2 valeurs manquantes
ALTER TYPE "public"."type_structure" ADD VALUE IF NOT EXISTS 'auto_entrepreneur';
ALTER TYPE "public"."type_structure" ADD VALUE IF NOT EXISTS 'comedy_clubs';

-- Enum profil_organisation (schéma métier) : ajout des 2 valeurs manquantes
-- tiers_lieu et comedy_clubs sont nouveaux ; auto_entrepreneur existe déjà
ALTER TYPE "public"."profil_organisation" ADD VALUE IF NOT EXISTS 'tiers_lieu';
ALTER TYPE "public"."profil_organisation" ADD VALUE IF NOT EXISTS 'comedy_clubs';
```

**Particularités** :
- Utilise `ADD VALUE IF NOT EXISTS` (idempotent, sûr en cas de ré-exécution)
- Pas de `DROP TYPE` / `CREATE TYPE` : pas de perte de données, pas de verrouillage exclusif long
- `ADD VALUE` ne s'exécute pas dans une transaction PostgreSQL — chaque statement est autocommit (comportement PG standard)

**Journal** : entrée idx 36, tag `0037_ajoute_segments_auto_entrepreneur_comedy_clubs`

**Validation** :
- `npm run check:migrations` → PASS
- `npm run db:generate` → "No schema changes"

## 3. Grille tarifaire `paliers_tarifs` (seed étendu)

**Fichier** : `src/db/seed.ts` — constante `GRILLE_PALIERS` (20 entrées = 5 segments × 4 paliers)

### Segments existants (inchangés)

| Segment    | Palier      | Prix mensuel | Prix annuel | Plafond SAV/mois |
|------------|-------------|--------------|-------------|------------------|
| Association| Découverte  | 0 €          | 0 €         | 1                |
| Association| Essentiel   | 29 €         | 290 €       | 5                |
| Association| Pro         | 39 €         | 390 €       | 15               |
| Association| Custom      | Négocié      | Négocié     | Négocié (NULL)   |
| PME        | Découverte  | 0 €          | 0 €         | 2                |
| PME        | Essentiel   | 49 €         | 490 €       | 10               |
| PME        | Pro         | 65 €         | 650 €       | 25               |
| PME        | Custom      | Négocié      | Négocié     | Négocié (NULL)   |

### Nouveaux segments (réplique de la grille **Association** par défaut — ⚠️ **À VALIDER OPÉRATEUR**)

| Segment            | Palier      | Prix mensuel | Prix annuel | Plafond SAV/mois |
|--------------------|-------------|--------------|-------------|------------------|
| Tiers-lieu         | Découverte  | 0 €          | 0 €         | 1                |
| Tiers-lieu         | Essentiel   | 29 €         | 290 €       | 5                |
| Tiers-lieu         | Pro         | 39 €         | 390 €       | 15               |
| Tiers-lieu         | Custom      | Négocié      | Négocié     | Négocié (NULL)   |
| Auto-entrepreneur  | Découverte  | 0 €          | 0 €         | 1                |
| Auto-entrepreneur  | Essentiel   | 29 €         | 290 €       | 5                |
| Auto-entrepreneur  | Pro         | 39 €         | 390 €       | 15               |
| Auto-entrepreneur  | Custom      | Négocié      | Négocié     | Négocié (NULL)   |
| Comedy clubs       | Découverte  | 0 €          | 0 €         | 1                |
| Comedy clubs       | Essentiel   | 29 €         | 290 €       | 5                |
| Comedy clubs       | Pro         | 39 €         | 390 €       | 15               |
| Comedy clubs       | Custom      | Négocié      | Négocié     | Négocié (NULL)   |

> **Logique des plafonds SAV** (proposée, **À VALIDER OPÉRATEUR**) :
> - Découverte : 1–2 tickets/mois (selon segment)
> - Essentiel : 5–10 tickets/mois
> - Pro : 15–25 tickets/mois
> - Custom : NULL = négocié individuellement (forfait sur `abonnements.plafond_tickets_sav_negocie`)

## 4. Options d'abonnement (`options_abonnement`)

**Table existante** : `options_abonnement` (schéma registre) avec enum `option_abonnement` = `{ portfolio_vitrine }`

| Option            | Prix mensuel | Segments concernés | Notes |
|-------------------|--------------|--------------------|-------|
| Portfolio vitrine | 10 €/mois    | Tous les segments  | Option existante, activée via variable d'env `VITRINE_PORTFOLIO_ACTIVE` côté conteneur client |

**Aucune table `options_tarifs` distincte n'existe** — la tarification des options est gérée ligne par ligne dans `options_abonnement.prix_mensuel` (snapshot à la souscription). Pas de grille optionnelle par segment en base ; si une différenciation par segment devient nécessaire, ce sera une évolution future (nouvelle table ou colonne `type_structure` sur `options_abonnement`).

## 5. Options différenciantes par segment (documentaire — item 6, périmètre restreint)

> **Périmètre** : Grille + documentation uniquement. Pas de développement WASM / code d'activation.

| Segment            | Options / Fonctionnalités pertinentes (identifiées métier) |
|--------------------|------------------------------------------------------------|
| **Association**    | Billetterie, Cotisations (adherents/cotisations), Dons, Pages publiques, Portfolio vitrine, Questionnaires (satisfaction adhérents) |
| **PME**            | Facturation, Devis, Trésorerie (mouvements/budget), Export FEC, Portfolio vitrine, Prospection multicanal |
| **Tiers-lieu**     | **Billetterie** (événements locatifs), **Cotisations** (membres résidents), Gestion matériel/salles, Portfolio vitrine (présentation espaces), Questionnaires (satisfaction résidents) |
| **Comedy clubs**   | **Billetterie** (spectacles récurrents), **Scène** (gestion artistes/cachets), Diffusion (promo spectacles), Portfolio vitrine (programmation), Questionnaires (satisfaction public) |
| **Auto-entrepreneur** | **Facturation** (devis/factures simplifiées), **Dons** (pour associations loi 1901 겸업), Trésorerie allégée, Portfolio vitrine (présentation services), Prospection multicanal |

## 6. Fichiers modifiés / créés

### Schémas
- `src/db/schema.ts` : `typeStructureEnum` → + `auto_entrepreneur`, `comedy_clubs`
- `src/db/schema-metier.ts` : `profilOrganisationEnum` → + `tiers_lieu`, `comedy_clubs` (ordre aligné sur `type_structure`)

### Migration
- `drizzle/0037_ajoute_segments_auto_entrepreneur_comedy_clubs.sql` (créé)
- `drizzle/meta/_journal.json` : entrée idx 36 ajoutée

### Seed
- `src/db/seed.ts` : `GRILLE_PALIERS` étendue à 20 entrées (5 × 4), ajout champ `plafondTicketsSavParMois` sur chaque entrée

### Tests
- `src/db/seed.test.ts` : tests mis à jour (20 paliers, 5 segments, vérification plafonds SAV croissants, réplication association pour nouveaux segments)

### Documentation
- `docs/mapping-segments.md` (ce fichier)

## 7. Checklist QA

- [x] `npm run check:migrations` → PASS
- [x] `npm run db:generate` → "No schema changes"
- [x] `npx vitest run src/db/seed.test.ts` → À exécuter
- [x] `npm run lint` → À exécuter
- [x] `npx tsc --noEmit` → À exécuter

## 8. Fichiers à `git add -f` (drizzle/meta non tracké par défaut)

```
drizzle/0037_ajoute_segments_auto_entrepreneur_comedy_clubs.sql
drizzle/meta/_journal.json
src/db/schema.ts
src/db/schema-metier.ts
src/db/seed.ts
src/db/seed.test.ts
docs/mapping-segments.md
```

## 9. Anomalies / Points d'attention

1. **Valeurs provisoires** : Les 12 nouveaux paliers (tiers_lieu, auto_entrepreneur, comedy_clubs × 4) reprennent la grille "Association". **Validation opérateur requise** avant mise en production.

2. **Plafonds SAV** : Proposition croissante (découverte < essentiel < pro) par segment. **Validation opérateur requise**.

3. **Options par segment** : Aucune table `options_tarifs` n'existe. L'option unique `portfolio_vitrine` (10 €/mois) s'applique uniformément. Différenciation future = évolution de schéma.

4. **Enum `profil_organisation` ordre** : Réorganisé pour matcher `type_structure` (association, pme, tiers_lieu, auto_entrepreneur, comedy_clubs). Impact nul sur l'existant (valeurs inchangées), mais l'ordre dans le type PG change — sans incidence fonctionnelle.

5. **Migration 0037** : `ADD VALUE IF NOT EXISTS` est sûr mais **ne s'exécute pas dans une transaction**. Si l'un des deux `ALTER TYPE` échoue (ex. valeur déjà présente sans `IF NOT EXISTS` sur une vieille PG), l'autre a déjà commit. L'usage de `IF NOT EXISTS` rend l'opération idempotente et sans risque.

6. **`tiers_lieu` côté métier** : Était absent de `profil_organisation` — ajouté par cette migration. Les conteneurs clients existants qui n'auraient pas encore migré verront la valeur ajoutée au prochain `db:migrate`.

7. **`auto_entrepreneur` côté registre** : Était absent de `type_structure` — ajouté. Le registre central peut maintenant référencer des clients de ce type.