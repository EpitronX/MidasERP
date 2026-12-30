# Lock — Audit API publique v1 (helpers `src/lib/api-publique-v1.ts`)

- **Identifiant de coordination** : `coord-20261229-233403-do0t`
- **Slug** : `audit-lib-api-publique-v1`
- **Cible audité** : `src/lib/api-publique-v1.ts`
- **Horodatage (date-heure locale)** : 2026-12-30 13:57:53
- **Statut** : 🔓 **libéré — libéré le 14:22 — audit P1 livré**
- **Périmètre contextuel** : `src/app/api/public/v1/*` (routes déjà auditées en lot 23-35), `src/lib/api-publique-scopes.ts`, `src/lib/autorisation.ts` (jeton Bearer Ed25519, scopes `table:droit`)
- **Focus** : `reponseProbleme` (RFC 7807), parsing pagination curseur (base64url), validation `limite`/`tri`/`champs`, validation des réponses, fuite d'informations, injection, coercion de types, dégradation si env absente

> Ce verrou garantit qu'un seul sous-agent travaille sur ce fichier. Toute autre session doit lire ce document avant d'intervenir sur la cible.
