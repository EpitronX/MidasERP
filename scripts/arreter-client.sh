#!/usr/bin/env bash
# Arrête le conteneur + la base d'un client (données conservées dans le
# volume Docker, pas supprimées). RGPD-3 : au-delà du délai contractuel
# suivant l'arrêt de l'abonnement (recommandé 30 jours), un export doit
# être remis au client puis scripts/purger-client.sh exécuté pour une
# suppression définitive.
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
