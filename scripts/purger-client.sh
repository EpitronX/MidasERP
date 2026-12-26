#!/usr/bin/env bash
# Supprime définitivement le conteneur, la base et le volume Docker d'un
# client (RGPD-3 : purge après le délai contractuel suivant l'arrêt de
# l'abonnement, recommandé 30 jours). Un export des données doit avoir été
# remis au client avant d'exécuter ce script : l'opération est
# irréversible, contrairement à scripts/arreter-client.sh qui conserve le
# volume.
#
# Usage : scripts/purger-client.sh <sous-domaine>
set -euo pipefail

SOUS_DOMAINE="${1:?Usage: $0 <sous-domaine>}"
DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

read -r -p "Supprimer définitivement les données du client '$SOUS_DOMAINE' ? (o/N) " reponse
if [[ "$reponse" != "o" && "$reponse" != "O" ]]; then
  echo "Annulé."
  exit 1
fi

docker compose \
  -p "client-$SOUS_DOMAINE" \
  -f "$DEPOT_RACINE/docker-compose.yml" \
  -f "$DEPOT_RACINE/docker-compose.prod.yml" \
  down -v

echo "Client '$SOUS_DOMAINE' supprimé définitivement (volumes inclus)."
