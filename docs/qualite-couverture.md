# Rapport de Couverture de Code — MidasERP

**Date de mesure** : 2026-12-31  
**Outil** : Vitest v5.1.2 avec `@vitest/coverage-v8` (provider V8 natif Node.js)  
**Commande exécutée** : `npm run coverage` (équivalent `vitest run --coverage`)  
**Durée du run** : 5,69 s (import 72 %, tests 13 %, transform 9 %, worker 6 %)  
**Tests exécutés** : 933 tests dans 100 fichiers (tous passent)  
**Environnement** : Node.js 22, TypeScript strict, Vitest `node` (pas jsdom), alias `@` → `src`

---

## Résumé global

| Métrique      | Couverture | Détail (couvert / total) |
|---------------|------------|--------------------------|
| **Statements** | **76,43 %** | 3 040 / 3 977 |
| **Branches**   | **71,34 %** | 1 730 / 2 425 |
| **Functions**  | **69,03 %** | 457 / 662 |
| **Lines**      | **77,48 %** | 2 835 / 3 659 |

---

## TOP 15 — Modules les moins couverts (par % statements)

| # | Fichier | % Stmts | % Branches | % Funcs | % Lines | Lignes non couvertes (échantillon) |
|---|---------|---------|------------|---------|---------|-------------------------------------|
| 1 | `src/lib/introspection.ts` | 0 % | 0 % | 0 % | 0 % | 29–70 |
| 2 | `src/lib/push.ts` | 7,14 % | 0 % | 0 % | 8,69 % | 20–30, 48–124 |
| 3 | `src/lib/fichiers-stockage.ts` | 8,1 % | 0 % | 0 % | 8,1 % | 34, 39–117, 132–141 |
| 4 | `src/lib/sav-quota.ts` | 10 % | 33,33 % | 25 % | 11,11 % | 29–69 |
| 5 | `src/components/entite-suivi.tsx` | 16,07 % | 23,52 % | 15,38 % | 14,58 % | 64–184 |
| 6 | `src/lib/prospection.ts` | 20 % | 0 % | 33,33 % | 20 % | 37–120 |
| 7 | `src/lib/diffusion.ts` | 21,81 % | 31,25 % | 30 % | 16,66 % | 38–70, 139–232 |
| 8 | `src/lib/reservation.ts` | 22,64 % | 31,57 % | 33,33 % | 20,83 % | 77–215 |
| 9 | `src/lib/whatsapp.ts` | 23,8 % | 33,33 % | 60 % | 23,8 % | 26–27, 69–123 |
| 10 | `src/db/index.ts` | 25 % | 16,66 % | 33,33 % | 20 % | 14–22, 29–32, 37 |
| 11 | `src/app/api/sav/tickets/[id]/route.ts` | 31,7 % | 21,87 % | 100 % | 28,94 % | 33–72, 86–114 |
| 12 | `src/app/api/sav/tickets/[id]/messages/route.ts` | 32,35 % | 20,68 % | 100 % | 31,25 % | 39–99 |
| 13 | `src/lib/sandbox.ts` | 33,33 % | 20 % | 50 % | 33,33 % | 37, 62–89 |
| 14 | `src/lib/webhooks.ts` | 28,84 % | 26,08 % | 60 % | 28,57 % | 55–182 |
| 15 | `src/db/seed.ts` | 38,7 % | 25 % | 62,5 % | 37,5 % | 54–73 |

> **Note** : Le classement est fait sur le pourcentage de *statements* (le plus bas d'abord). Les modules à 0 % ou < 10 % sont typiquement des intégrations externes (Web Push, WhatsApp, UniversalSign, stockage fichiers, introspection) ou des scripts de bootstrap/seed.

---

## Ce que la couverture unitaire **ne capture pas** (par convention projet)

1. **Aucun test de base de données réelle** — Les tests unitaires utilisent des stubs/mocks purs (`vi.stubEnv`, fonctions pures dans `src/lib/`). Pas de conteneur Postgres, pas de transactions de test, pas de `drizzle` en mode test.
2. **Aucun test HTTP réel / intégration API** — Pas de `supertest`, pas de `fetch` vers un serveur Next.js démarré. Les routes API sont testées via leurs handlers purs extraits dans `src/lib/`.
3. **Pas de tests React / DOM** — Pas de `jsdom`, pas de `@testing-library/react`. Les Server Components et Client Components ne sont pas rendus en test.
4. **Intégrations optionnelles dégradées** — Stripe, DeepL, Brevo, VAPID, UniversalSign, WhatsApp, Extism/WASM, Registre central : si les variables d'env manquent, le code sort silencieusement (early return). Ces branches ne sont pas couvertes car l'environnement de test ne les configure pas.
5. **Middleware Next.js / en-têtes de sécurité** — `next.config.ts` (headers, rewrites) et le middleware d'authentification cookie ne sont pas exercés par Vitest.
6. **Scripts CLI / cron** — `src/scripts/*.ts` (traduction, purge, webhooks, prospection, etc.) ne sont pas invoqués dans la suite de tests.
7. **Migrations Drizzle** — Les fichiers SQL dans `drizzle/` ne sont pas validés par la couverture TypeScript.

---

## Recommandations

### Court terme (prochaine itération)
- **Cibler les 5 premiers modules** (`introspection`, `push`, `fichiers-stockage`, `sav-quota`, `entite-suivi`) : ce sont des fichiers « feuilles » (peu de dépendances) où l'ajout de tests unitaires purs est à faible coût.
- **Extraire la logique pure** de `src/lib/reservation.ts`, `src/lib/diffusion.ts`, `src/lib/webhooks.ts` vers de nouvelles fonctions testables dans `src/lib/` (pattern projet : logique pure → test unitaire).
- **Ajouter un seuil minimal** (`--coverage-threshold`) dans `vitest.config.ts` pour éviter la régression (ex. 70 % statements global, 50 % par fichier).

### Moyen terme
- **Couvrir les routes API critiques** : `sav/tickets`, `stripe/webhook`, `universign` — créer des handlers purs testables (pattern `supprimerParId`, `validerCorps` déjà en place).
- **Tests de contrats (schema Zod)** : valider que les schémas `validation.ts` rejettent bien les entrées invalides (déjà bien couverts à 96,6 %, maintenir).
- **Documenter les « zones d'ombre »** : chaque module < 30 % doit avoir un commentaire `// @test-gap: raison` pour tracer l'intention.

### Long terme / Architectural
- **Évaluer l'ajout de tests d'intégration légers** (Testcontainers Postgres + `drizzle` migré) pour les parcours critiques (paiement, billetterie, abonnement) — hors périmètre « unitaire seulement » actuel, mais nécessaire pour la confiance déployable.
- **Séparer la config Vitest** : un preset `coverage` (avec seuils) et un preset `watch` (rapide, sans couverture) pour le développement quotidien.

---

## Annexe — Commandes de référence

```bash
# Couverture complète (utilisée pour ce rapport)
npm run coverage

# Couverture avec seuils (à ajouter dans vitest.config.ts)
# vitest run --coverage --coverage.thresholds.lines=70 --coverage.thresholds.functions=60 --coverage.thresholds.branches=65 --coverage.thresholds.statements=70

# Rapport HTML détaillé (ouvrir coverage/index.html)
npx vitest run --coverage --reporter=html
```

---

*Rapport généré automatiquement dans le cadre de la mission « outillage qualité — mesure de couverture + réalignement hooks » (T-112).*