# Lock — audit lib DeepL (traduction)

- **ID coordination** : `coord-20261229-233403-do0t`
- **Slug** : `audit-lib-deepl`
- **Cible** : `src/lib/deepl.ts` — **fichier absent du dépôt** ; l'intégration
  DeepL vit réellement dans `src/lib/traduction.ts` (+ `src/lib/traduction.test.ts`),
  consommée par `src/scripts/traduire-vitrine.ts`, `src/scripts/traduire-interface.ts`,
  `src/components/selecteur-langue.tsx` et les pages `/vitrine*`, `/widget`.
- **Cible liée (cron de traduction)** : `src/scripts/traduire-vitrine.ts`
  (cron `0 3 * * *`, Dockerfile ligne 52) et, en second, `src/scripts/traduire-interface.ts`
  (cron `15 3 * * *`, Dockerfile ligne 53).
- **Contexte examiné** : `src/lib/env.ts`, `docker-compose.yml` (service `cron`),
  `docker-compose.prod.yml`, `scripts/provisionner-client.sh`, `Dockerfile`, `.dockerignore`,
  `.env.example`, `README.md` (§ Traduction automatique), `src/lib/texte-riche.ts`.
- **Horodatage** : 2026-12-30 03:07 (heure locale).
- **Statut** : **libéré — libéré le 12:36 — audit P1 livré**
- **Résultat** : 0 P1, 4 P2, 6 P3, 4 Info (détail dans la réponse de l'audit).
