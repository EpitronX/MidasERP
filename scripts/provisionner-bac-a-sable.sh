#!/usr/bin/env bash
# Démarre le bac à sable (démonstration/formation) comme un client de plus
# (scripts/provisionner-client.sh), avec BAC_A_SABLE=true : le conteneur
# "cron" y réinitialise toutes les données chaque nuit à 4h
# (src/scripts/reinitialiser-bac-a-sable.ts). Ne jamais définir
# BAC_A_SABLE=true pour un client réel : toutes ses données seraient
# effacées à la prochaine exécution du cron.
#
# Usage : scripts/provisionner-bac-a-sable.sh <db-password> <session-secret> [domaine-racine]
set -euo pipefail

DB_PASSWORD="${1:?Usage: $0 <db-password> <session-secret> [domaine-racine]}"
SESSION_SECRET="${2:?Usage: $0 <db-password> <session-secret> [domaine-racine]}"
DOMAINE_RACINE="${3:-midaserp.com}"
SOUS_DOMAINE="bac-a-sable"

DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

BAC_A_SABLE=true "$DEPOT_RACINE/scripts/provisionner-client.sh" \
  "$SOUS_DOMAINE" "$DB_PASSWORD" "$SESSION_SECRET" "$DOMAINE_RACINE"

echo "Peuplement initial du bac à sable (la réinitialisation suivante aura lieu cette nuit à 4h)..."
docker compose -p "client-$SOUS_DOMAINE" exec -T app \
  env BAC_A_SABLE=true npx tsx src/db/seed-bac-a-sable.ts

echo "Bac à sable prêt : https://$SOUS_DOMAINE.$DOMAINE_RACINE"
echo "Identifiants de démonstration : admin@exemple-sandbox.fr / bac-a-sable-demo-1234"
