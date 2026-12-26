#!/usr/bin/env bash
# Arrête le conteneur + la base d'un client (données conservées dans le
# volume Docker, pas supprimées). Pour une suppression définitive, ajouter
# -v à la commande docker compose down ci-dessous après vérification.
#
# Usage : scripts/arreter-client.sh <sous-domaine>
set -euo pipefail

SOUS_DOMAINE="${1:?Usage: $0 <sous-domaine>}"
DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

docker compose \
  -p "client-$SOUS_DOMAINE" \
  -f "$DEPOT_RACINE/docker-compose.yml" \
  -f "$DEPOT_RACINE/docker-compose.prod.yml" \
  down

echo "Client '$SOUS_DOMAINE' arrêté (volumes conservés)."
