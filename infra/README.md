# Infrastructure partagée du VPS

Un seul service tourne ici, une seule fois par serveur : Traefik, le
reverse-proxy qui route `<sous-domaine>.midaserp.com` vers le conteneur
du bon client. Chaque client a son propre conteneur applicatif et sa
propre base Postgres (voir `../docker-compose.yml` et
`../docker-compose.prod.yml`, lancés par `../scripts/provisionner-client.sh`) ;
rien de spécifique à un client ne vit ici.

## Installation (une fois par VPS)

```bash
cd infra
cp .env.example .env   # renseigner ACME_EMAIL
docker compose up -d
```

Traefik découvre automatiquement les conteneurs clients par leurs labels
Docker dès qu'ils rejoignent le réseau partagé `midaserp_web` (créé ici),
sans configuration à modifier à chaque nouveau client.

## Avant de provisionner un client

Pour chaque sous-domaine, créer un enregistrement DNS (A ou CNAME) pointant
vers l'IP publique du VPS, **avant** de lancer le script de provisionnement :
sans résolution DNS correcte, Let's Encrypt refuse de délivrer le certificat
(défi HTTP-01).
