#!/usr/bin/env bash
# Crée (ou met à jour le mot de passe d')un rôle Postgres en lecture seule,
# dédié à Metabase (pilotage avancé, D5), sur la base d'un client déjà
# démarré. Rôle sans droit d'écriture : jamais de concurrence possible
# avec la saisie, et jamais de voie d'écriture même si Metabase est
# compromis. Réexécutable sans risque (idempotent, ne touche à aucune
# donnée).
#
# Usage : scripts/configurer-lecture-pilotage.sh <sous-domaine> <mot-de-passe-lecture>
set -euo pipefail

SOUS_DOMAINE="${1:?Usage: $0 <sous-domaine> <mot-de-passe-lecture>}"
MOT_DE_PASSE="${2:?Usage: $0 <sous-domaine> <mot-de-passe-lecture>}"
DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

SQL=$(cat <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'midaserp_lecture_pilotage') THEN
    CREATE ROLE midaserp_lecture_pilotage WITH LOGIN PASSWORD '${MOT_DE_PASSE}';
  ELSE
    ALTER ROLE midaserp_lecture_pilotage WITH LOGIN PASSWORD '${MOT_DE_PASSE}';
  END IF;
END
\$\$;

GRANT CONNECT ON DATABASE midaserp TO midaserp_lecture_pilotage;
GRANT USAGE ON SCHEMA public TO midaserp_lecture_pilotage;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO midaserp_lecture_pilotage;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO midaserp_lecture_pilotage;
SQL
)

docker compose -p "client-$SOUS_DOMAINE" -f "$DEPOT_RACINE/docker-compose.yml" \
  exec -T db psql -U midaserp -d midaserp -v ON_ERROR_STOP=1 -c "$SQL"

echo "Rôle 'midaserp_lecture_pilotage' prêt pour le client '$SOUS_DOMAINE'."
echo "Connectez Metabase (port 3001, profil pilotage-avance) à l'hôte 'db', base 'midaserp', utilisateur 'midaserp_lecture_pilotage'."
