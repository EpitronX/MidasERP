#!/usr/bin/env bash
# Déploie une nouvelle version du conteneur applicatif d'un client sans
# coupure de service (stratégie "start-first" : le nouveau conteneur
# démarre, devient sain via /api/health (src/lib/sante.ts), puis l'ancien
# est retiré — jamais les deux arrêtés en même temps). S'appuie sur
# docker-rollout (https://github.com/wowu/docker-rollout), installé
# automatiquement au premier appel, et sur le healthcheck Traefik ajouté
# dans docker-compose.prod.yml.
#
# Image taguée par version Git (ex. hash court, ou tag annoté si le dépôt
# en a) et conservée localement (pas de registre distant — choix validé
# en thread le 27/12/2026) pour permettre un retour arrière immédiat avec
# scripts/revenir-version-precedente.sh.
#
# Usage : scripts/deployer-sans-coupure.sh <sous-domaine>
#
# Les mêmes variables d'environnement que scripts/provisionner-client.sh
# (DB_PASSWORD, SESSION_SECRET, et les plafonds/options par palier)
# doivent être exportées avant l'appel : elles sont relues à chaque
# invocation de docker compose.
set -euo pipefail

SOUS_DOMAINE="${1:?Usage: $0 <sous-domaine>}"
DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

PLUGIN_ROLLOUT="$HOME/.docker/cli-plugins/docker-rollout"
if [ ! -x "$PLUGIN_ROLLOUT" ]; then
  echo "Installation de docker-rollout (plugin Docker CLI)..."
  mkdir -p "$(dirname "$PLUGIN_ROLLOUT")"
  curl -fsSL https://raw.githubusercontent.com/wowu/docker-rollout/master/docker-rollout -o "$PLUGIN_ROLLOUT"
  chmod +x "$PLUGIN_ROLLOUT"
fi

VERSION="$(cd "$DEPOT_RACINE" && git describe --tags --always --dirty)"
echo "Déploiement sans coupure de l'image midaserp:$VERSION pour '$SOUS_DOMAINE'..."

COMPOSE_ARGS=(-p "client-$SOUS_DOMAINE" -f "$DEPOT_RACINE/docker-compose.yml" -f "$DEPOT_RACINE/docker-compose.prod.yml")

MIDASERP_VERSION="$VERSION" docker compose "${COMPOSE_ARGS[@]}" build app
MIDASERP_VERSION="$VERSION" docker rollout "${COMPOSE_ARGS[@]}" --timeout 90 app

echo "Déployé : midaserp:$VERSION (https://$SOUS_DOMAINE.midaserp.com)"

# Conserve les 5 images les plus récentes de ce client pour un retour
# arrière possible ; purge les plus anciennes (aucune donnée, juste des
# images Docker).
echo "Nettoyage des anciennes images locales (5 dernières conservées)..."
docker images "midaserp" --format "{{.Tag}}\t{{.CreatedAt}}" \
  | grep -v "^local\b" \
  | sort -k2 -r \
  | tail -n +6 \
  | cut -f1 \
  | xargs -r -I{} docker rmi "midaserp:{}" || true
