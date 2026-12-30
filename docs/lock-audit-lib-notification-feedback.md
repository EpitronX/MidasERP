# Lock — Audit lib notification feedback (Brevo)

- **Id coordonnateur** : coord-20261229-233403-do0t
- **Slug** : audit-lib-notification-feedback
- **Cible verrouillée** : `src/lib/notification-feedback.ts`
- **Horodatage (date-heure locale)** : 2026-12-30 02:12
- **Statut** : libéré — libéré le 02:50 — audit P1 livré

## Périmètre

Audit P1 en lecture seule de la lib de notification email de feedback (Brevo) :

- exposition possible de la clé API (`BREVO_CLE_API_TRANSACTIONNEL`)
- injection via le titre / la description utilisateur dans le sujet ou le corps du mail
  (HTML ? en-tête SMTP ?)
- respect du quota Brevo (`src/lib/brevo-quota.ts`)
- gestion des erreurs et repli non bloquant (D13)
- appel bloquant dans une route (latence / timeout)
- validation des entrées côté lib et côté appelant

Contexte lu (sans modification) : `src/lib/env.ts`, `src/lib/brevo-quota.ts`,
`src/lib/validation.ts` (`demandeAmeliorationSchema`),
`src/app/api/public/demandes-amelioration/route.ts`,
`src/app/api/public/v1/demandes-amelioration/route.ts`,
`src/lib/notification-feedback.test.ts`, `.env.example`.

## Règle de verrou

Fichier de lock : seul document créé pour cette tâche. Aucun fichier source
modifié pendant l'audit.
