# Lock — audit-validation-postfix

- **id** : `coord-20261229-233403-do0t`
- **slug** : `audit-validation-postfix`
- **cible** : `src/lib/validation.ts` (post-fix c50d214 — contrôle post-fix P1 lecture seule)
- **horodatage** : `2026-12-30T18:40:00+01:00` (date-heure locale)
- **statut** : **libéré** — libéré le 2026-12-30 18:54 — audit P1 livré
- statut: **libéré** — libéré le 2026-12-30 18:54 — audit P1 livré
- **parent** : sous-agent de `coord-20261229-233403-do0t`
- **note** : fichier initialement purgé par `scripts/clean-locks.ts` (TTL > 30 min) puis archivé par la même règle après libération ; recréé ici en statut libéré pour consigner la clôture de la vague 24.

## Périmètre verrouillé

Vérification post-fix (c50d214) de `src/lib/validation.ts` : `dateSchema`, helper `lireCorps`,
montants, emails, schémas dupliqués — audit strictement lecture seule.

Interdits pendant le lock :

- toute écriture dans `src/**` (audit strictement lecture seule) ;
- tout autre lock de fichier (1 fichier = 1 agent) ;
- toute question utilisateur (retour en markdown français uniquement).
