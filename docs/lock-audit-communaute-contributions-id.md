# Lock audit — `/api/communaute/contributions/[id]`

- **Identifiant session** : `coord-20261229-233403-do0t`
- **Slug** : `audit-communaute-contributions-id`
- **Cible** : `src/app/api/communaute/contributions/[id]/route.ts` (GET, PATCH, DELETE)
- **Horodatage (date-heure locale)** : 2026-12-30 01:12:11
- **Statut** : libéré — libéré le 2026-12-30 01:25 — audit P1 livré

Périmètre verrouillé : contrôle auteur vs modérateur sur PATCH/DELETE (IDOR), validation zod,
`request.json()` non protégé, `id` non UUID, revalidation `actif`/`role` de la session,
absence de trace d'audit, suppression en cascade vs règle « jamais supprimé »,
`motifDecision` optionnel.

Contextes consultés (lecture seule) : `src/lib/communaute-auth.ts`, `src/lib/validation.ts`,
`src/db/schema.ts` (`contributions_communaute`, `contributions_communaute_signalements`),
`src/lib/audit.ts`, `src/db/schema-audit.ts`, `src/app/api/communaute/**`.
