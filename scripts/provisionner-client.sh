#!/usr/bin/env bash
# Démarre (ou met à jour) le conteneur + la base dédiés d'un client, routés
# vers <sous-domaine>.<domaine-racine> par le reverse-proxy partagé
# (infra/docker-compose.yml, à démarrer une seule fois sur le VPS avant le
# premier client).
#
# Usage : scripts/provisionner-client.sh <sous-domaine> <db-password> <session-secret> [domaine-racine] [plafond-contacts-email]
#
# plafond-contacts-email : limite d'annuaire du palier Essentiel (150).
# Omis = pas de limite (Pro/Custom).
set -euo pipefail

SOUS_DOMAINE="${1:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine] [plafond-contacts-email]}"
DB_PASSWORD="${2:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine] [plafond-contacts-email]}"
SESSION_SECRET="${3:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine] [plafond-contacts-email]}"
DOMAINE_RACINE="${4:-midaserp.com}"
PLAFOND_CONTACTS_EMAIL="${5:-}"

DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

CLIENT_SOUSDOMAINE="$SOUS_DOMAINE" \
DOMAINE_RACINE="$DOMAINE_RACINE" \
DB_PASSWORD="$DB_PASSWORD" \
SESSION_SECRET="$SESSION_SECRET" \
PLAFOND_CONTACTS_EMAIL="$PLAFOND_CONTACTS_EMAIL" \
  docker compose \
    -p "client-$SOUS_DOMAINE" \
    -f "$DEPOT_RACINE/docker-compose.yml" \
    -f "$DEPOT_RACINE/docker-compose.prod.yml" \
    up -d --build

echo "Client '$SOUS_DOMAINE' démarré : https://$SOUS_DOMAINE.$DOMAINE_RACINE"
echo "N'oubliez pas : pointer un enregistrement DNS $SOUS_DOMAINE.$DOMAINE_RACINE vers ce serveur,"
echo "et créer son premier administrateur avec npm run db:creer-admin (voir README)."
