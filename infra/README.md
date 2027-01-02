# Infrastructure partagée du VPS

Deux services tournent ici, une seule fois par serveur, rien de spécifique
à un client :

- **Traefik** : reverse-proxy qui route `<sous-domaine>.midaserp.com` vers
  le conteneur du bon client. Chaque client a son propre conteneur
  applicatif et sa propre base Postgres (voir `../docker-compose.yml` et
  `../docker-compose.prod.yml`, lancés par
  `../scripts/provisionner-client.sh`).
- **Unleash** (+ sa base dédiée `unleash-db`) : feature flags
  (open-source), instance unique partagée par l'éditeur pour déployer une
  amélioration UI progressivement sur tous les clients (voir
  `../README.md` "Feature flags (Unleash)"). Ne contient aucune donnée
  client, uniquement des drapeaux de fonctionnalité et leur ciblage.

## Installation (une fois par VPS)

```bash
cd infra
cp .env.example .env   # renseigner ACME_EMAIL, UNLEASH_DB_PASSWORD,
                        # UNLEASH_DOMAINE et UNLEASH_API_TOKEN
docker compose up -d
```

Traefik découvre automatiquement les conteneurs clients (et Unleash) par
leurs labels Docker dès qu'ils rejoignent le réseau partagé `midaserp_web`
(créé ici), sans configuration à modifier à chaque nouveau client.

Une fois démarré, ouvrez `https://<UNLEASH_DOMAINE>` et changez
immédiatement le mot de passe administrateur par défaut d'Unleash.

## Avant de provisionner un client

Pour chaque sous-domaine, créer un enregistrement DNS (A ou CNAME) pointant
vers l'IP publique du VPS, **avant** de lancer le script de provisionnement :
sans résolution DNS correcte, Let's Encrypt refuse de délivrer le certificat
(défi HTTP-01).
