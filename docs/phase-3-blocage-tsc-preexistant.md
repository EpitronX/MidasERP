# Blocage QA — Erreurs TypeScript pré-existantes

## Constat
Lors de l'exécution de la QA séquentielle (lint → test → tsc → build) pour valider les tests unitaires questionnaires (src/app/api/questionnaires/route.test.ts et [id]/route.test.ts), l'étape `npx.cmd tsc --noEmit` échoue sur des erreurs **pré-existantes** dans le working tree, sans rapport avec les fichiers de test ajoutés.

## Erreurs tsc exactes (non liées aux fichiers de test)

| Fichier | Ligne | Erreur | Cause |
|---------|-------|--------|-------|
| src/app/api/parametres-financiers/route.ts | — | `parametresFinanciersSchema` introuvable dans `@/lib/validation` (TS2724) | Table/schéma absent de `src/db/schema-metier.ts` |
| src/app/api/parametres-financiers/route.ts | — | `validation.donnees` de type `unknown` (TS18046) | Conséquence de l'erreur ci-dessus |
| src/app/billets/billet-form.tsx | — | `statut`, `rangListeAttente` absents du type `billets` (TS2339) | Colonnes absentes de `src/db/schema-metier.ts` |
| src/app/echeances/echeance-form.tsx | — | `sens`, `recurrence`, `actif` absents du type `echeances` (TS2339) | Colonnes absentes de `src/db/schema-metier.ts` |
| src/lib/billetterie-anti-surreservation.ts | — | `statut`, `rangListeAttente` absents (TS2339/TS2769/TS2353) | Colonnes absentes de `src/db/schema-metier.ts` |
| src/lib/previsionnel-tresorerie.ts | — | `parametresFinanciers` absent de `@/db/schema-metier` (TS2305) | Table absente du schéma |
| src/lib/previsionnel-tresorerie.ts | — | `sens`/`recurrence`/`actif` absents (TS2339) | Colonnes absentes de `src/db/schema-metier.ts` |

## Vérification
`grep` sur `src/db/schema-metier.ts` ne retourne aucune occurrence de : `parametresFinanciers`, `statut`, `rangListeAttente`, `recurrence`, `sens`. Ces erreurs existent indépendamment des fichiers de test ajoutés.

## Conséquence
- `npm.cmd run lint` ✅ VERT
- `npm.cmd test` ✅ VERT (297 tests dont 13 nouveaux)
- `npx.cmd tsc --noEmit` ❌ ROUGE (erreurs pré-existantes)
- `npm.cmd run build` ⏭️ non exécuté (arrêt au 1er échec)

## Action requise
Résoudre ces erreurs TypeScript pré-existantes (ajouter les tables/colonnes manquantes dans `src/db/schema-metier.ts` ou corriger les références dans les fichiers sources) afin de débloquer la QA complète et permettre les commits de code.

---
Statut : BLOQUÉ (pré-existant, hors périmètre des correctifs P1)
Dernière mise à jour : 2026-12-29
