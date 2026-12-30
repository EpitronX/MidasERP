# Lock — Audit lib push (web-push)

- **Id coordonnateur** : coord-20261229-233403-do0t
- **Slug** : audit-lib-push
- **Cible verrouillée** : `src/lib/push.ts`
- **Horodatage (date-heure locale)** : 2026-12-30 02:04
- **Statut** : **libéré** — libéré le 2026-12-30 02:11 — audit P1 livré

## Périmètre

Audit P1 de la lib web-push en lecture seule :

- gestion des clés VAPID (`sAssurerVapidConfigure`, exposition éventuelle)
- `notifier()` : droits des destinataires, périmètre rôles, préférences
- `notifierMention()` : contrôle du destinataire, extrait de corps envoyé
- traitement des erreurs (purge 404/410, autres codes, erreurs de nettoyage)
- requêtes DB protégées ou non (filtre `actif`, RLS, limites)
- fuite d'informations dans les charges de notification
- DoS (nombre d'abonnements, concurrence, timeout) et journalisation

Contexte lu (sans modification) : `src/lib/validation.ts`,
`src/db/schema-metier.ts` (`abonnements_push`, `preferences_notifications`),
`src/app/api/push/*`, `src/app/api/chatter/route.ts`, `src/lib/chatter.ts`,
`src/lib/autorisation.ts`, `src/lib/rls.ts`, `src/lib/env.ts`,
`docker-compose*.yml`.
