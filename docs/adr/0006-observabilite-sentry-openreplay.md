# ADR 0006 - Observabilité optionnelle Sentry/OpenReplay

- **Date** : 2026-12-28
- **Statut** : accepté

## Contexte

L'équipe souhaite intégrer Sentry pour le suivi d'erreurs et OpenReplay pour le monitoring utilisateur. Ces outils sont souhaitables mais pas critiques : l'application doit fonctionner correctement même s'ils ne sont pas configurés.

## Décision

- **Sentry** : intégré via le SDK client, initialisé uniquement si la variable d'environnement `SENTRY_DSN` est présente. En son absence, toutes les tentatives d'envoi d'erreurs se repoussent silencieusement sans planter l'application.
- **OpenReplay** : initialisé conditionnellement via la variable `OPENREPLAY_KEY`. Si absente, les modules de session et de replay s'instancient avec des no-op.
- **Variables d'environnement** : `SENTRY_DSN`, `OPENREPLAY_KEY`. Aucune autre config n'est requise.
- **Dégradation** : si une variable manque, les fonctionnalités concernées sont simplement désactivées ; aucune erreur n'est levée au démarrage ou à l'exécution.

## Conséquences

- L'application démarre toujours, même sans DSN OpenReplay/Sentry.
- Les erreurs non critiques n'impactent pas le flux utilisateur.
- En production, les équipes peuvent activer ces outils en injectant les vars correspondantes.
- Aucune dépendoption n'est ajoutée au `package.json` au-delà de ce qui est déjà conditionnel.

## Limites acceptées

- Aucune traçabilité centrale si les variables ne sont pas configurées.
- Les données de session/utilisateur ne sont pas recueillies par défaut.

## Alternatives

- Intégration obligatoire : écarté, trop contraignant pour un déploiement multi-tenant optionnel.
- Service tiers externe (ex. Datadog) : à considérer plus tard, hors scope actuel.
