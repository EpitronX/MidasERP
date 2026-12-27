# Infrastructure partagée du VPS

Deux services tournent ici, une seule fois par serveur : Traefik, le
reverse-proxy qui route `<sous-domaine>.midaserp.com` vers le conteneur
du bon client, et Uptime Kuma, qui surveille la disponibilité de chaque
client et expose une page de statut publique. Chaque client a son propre
conteneur applicatif et sa propre base Postgres (voir `../docker-compose.yml`
et `../docker-compose.prod.yml`, lancés par `../scripts/provisionner-client.sh`) ;
rien de spécifique à un client ne vit ici.

## Installation (une fois par VPS)

```bash
cd infra
cp .env.example .env   # renseigner ACME_EMAIL, STATUS_SOUSDOMAINE si besoin
docker compose up -d
```

Traefik découvre automatiquement les conteneurs clients par leurs labels
Docker dès qu'ils rejoignent le réseau partagé `midaserp_web` (créé ici),
sans configuration à modifier à chaque nouveau client.

## Supervision (Uptime Kuma)

Après l'installation, la page de statut publique est disponible sur
`https://status.midaserp.com` (ou `${STATUS_SOUSDOMAINE}.${DOMAINE_RACINE}`
si personnalisé). À la première connexion, créer le compte administrateur,
puis, pour chaque client provisionné, ajouter un moniteur HTTP(s) pointant
vers `https://<sous-domaine du client>/api/sante` (code 200 = en ligne,
503 = base de données injoignable). C'est un endpoint public, sans
authentification ni donnée métier, exposé par chaque conteneur client.
Cocher "Afficher sur la page de statut" pour les moniteurs à rendre publics.

## Avant de provisionner un client

Pour chaque sous-domaine, créer un enregistrement DNS (A ou CNAME) pointant
vers l'IP publique du VPS, **avant** de lancer le script de provisionnement :
sans résolution DNS correcte, Let's Encrypt refuse de délivrer le certificat
(défi HTTP-01).
