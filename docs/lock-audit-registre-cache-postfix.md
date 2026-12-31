# Verrou d'audit — audit-registre-cache-postfix

- **ID coordinateur** : coord-20261229-233403-do0t
- **Slug** : audit-registre-cache-postfix
- **Cible** : `src/lib/registre-cache.ts`
- **Référence correctif** : commit `8fa390f` — `fix(securite): P1 fail-open registre-cache (borne de grace + invalidation 403/404) + durcissement env (https prod, min length secrets, rejet placeholders)`
- **Horodatage (date-heure locale)** : 2026-12-30 15:19:15
- note COORD1: horodatage heure locale signalé (2026-12-30 15:19:15, sans fuseau), valeur réelle inconnue, lock clos — historique intouchable, COORD1 2026-12-30T21:50:31Z
- **Statut** : libéré — libéré le 2026-12-30 15:37 — audit P1 livré
- statut: libéré — libéré le 2026-12-30 15:37 — audit P1 livré
- **Mode** : lecture seule — aucun fichier source modifié lors de cet audit.

## Périmètre

Vérification du correctif P1 fail-open sur le cache registre :
fail-open → fail-closed (borne de grâce), invalidation sur refus 403/404,
secret/timing-safe, fuites de données, dégradations si registre absent, erreurs 500.
Contexte lu : `src/lib/*-registre.ts`, `src/proxy.ts`, `src/lib/env.ts`.
