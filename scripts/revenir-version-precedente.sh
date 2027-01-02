#!/usr/bin/env bash
# Retour arrière immédiat vers une version précédente, déjà construite et
# conservée localement par scripts/deployer-sans-coupure.sh (pas de
# registre distant à interroger). Même stratégie sans coupure
# (docker-rollout) : l'ancienne image redémarre avant que l'image
# défaillante ne soit retirée.
#
# Usage : scripts/revenir-version-precedente.sh <sous-domaine> <version>
# Versions disponibles localement : docker images midaserp
set -euo pipefail

SOUS_DOMAINE="${1:?Usage: $0 <sous-domaine> <version>}"
VERSION="${2:?Usage: $0 <sous-domaine> <version>}"
DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if ! docker image inspect "midaserp:$VERSION" >/dev/null 2>&1; then
  echo "Erreur : l'image midaserp:$VERSION n'existe pas localement." >&2
  echo "Versions disponibles :" >&2
  docker images "midaserp" --format "  - {{.Tag}} ({{.CreatedAt}})" >&2
  exit 1
fi

echo "Retour à midaserp:$VERSION pour '$SOUS_DOMAINE'..."

MIDASERP_VERSION="$VERSION" docker rollout \
  -p "client-$SOUS_DOMAINE" \
  -f "$DEPOT_RACINE/docker-compose.yml" \
  -f "$DEPOT_RACINE/docker-compose.prod.yml" \
  --timeout 90 \
  app

echo "Revenu à midaserp:$VERSION."
