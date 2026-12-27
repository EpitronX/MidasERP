#!/usr/bin/env bash
# Démarre (ou met à jour) le conteneur + la base dédiés d'un client, routés
# vers <sous-domaine>.<domaine-racine> par le reverse-proxy partagé
# (infra/docker-compose.yml, à démarrer une seule fois sur le VPS avant le
# premier client).
#
# Usage : scripts/provisionner-client.sh <sous-domaine> <db-password> <session-secret> [domaine-racine]
#
# Plafonds du palier (optionnels), à exporter avant l'appel si besoin, par
# exemple pour un client Essentiel :
#   PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
#     scripts/provisionner-client.sh association-x ...
# Omis = pas de limite (Pro/Custom), sauf PAGES_PUBLIQUES_MAX_PHOTOS qui vaut
# 1 par défaut (incluse même au palier gratuit).
set -euo pipefail

SOUS_DOMAINE="${1:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine]}"
DB_PASSWORD="${2:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine]}"
SESSION_SECRET="${3:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine]}"
DOMAINE_RACINE="${4:-midaserp.com}"
PLAFOND_CONTACTS_EMAIL="${PLAFOND_CONTACTS_EMAIL:-}"
PLAFOND_PAGES_PUBLIQUES="${PLAFOND_PAGES_PUBLIQUES:-}"
PAGES_PUBLIQUES_MAX_PHOTOS="${PAGES_PUBLIQUES_MAX_PHOTOS:-}"
PAGES_PUBLIQUES_MAX_MO="${PAGES_PUBLIQUES_MAX_MO:-}"
MASQUER_BADGE_MIDASERP="${MASQUER_BADGE_MIDASERP:-false}"
PAGES_PUBLIQUES_EXPIRATION_JOURS="${PAGES_PUBLIQUES_EXPIRATION_JOURS:-}"
STRIPE_SECRET_KEY="${STRIPE_SECRET_KEY:-}"
STRIPE_WEBHOOK_SECRET="${STRIPE_WEBHOOK_SECRET:-}"
STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES="${STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES:-}"
STRIPE_RENOUVELLEMENT_DEVISE="${STRIPE_RENOUVELLEMENT_DEVISE:-eur}"
VITRINE_PORTFOLIO_ACTIVE="${VITRINE_PORTFOLIO_ACTIVE:-false}"
REGISTRE_URL="${REGISTRE_URL:-}"
CLIENT_ID="${CLIENT_ID:-}"
DEEPL_API_KEY="${DEEPL_API_KEY:-}"
VITRINE_LANGUES_CIBLES="${VITRINE_LANGUES_CIBLES:-}"
API_PUBLIQUE_CLE_PUBLIQUE="${API_PUBLIQUE_CLE_PUBLIQUE:-}"
# Pilotage avancé (D5) : Metabase, complément optionnel au tableau de bord
# intégré. Désactivé par défaut (pas de profil Compose démarré). Activer
# avec PILOTAGE_AVANCE_METABASE_ACTIF=true et un METABASE_DB_PASSWORD.
PILOTAGE_AVANCE_METABASE_ACTIF="${PILOTAGE_AVANCE_METABASE_ACTIF:-false}"
METABASE_DB_PASSWORD="${METABASE_DB_PASSWORD:-}"

DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

PROFILS_COMPOSE=()
if [[ "$PILOTAGE_AVANCE_METABASE_ACTIF" == "true" ]]; then
  if [[ -z "$METABASE_DB_PASSWORD" ]]; then
    echo "METABASE_DB_PASSWORD doit être défini quand PILOTAGE_AVANCE_METABASE_ACTIF=true" >&2
    exit 1
  fi
  PROFILS_COMPOSE+=(--profile pilotage-avance)
fi

CLIENT_SOUSDOMAINE="$SOUS_DOMAINE" \
DOMAINE_RACINE="$DOMAINE_RACINE" \
DB_PASSWORD="$DB_PASSWORD" \
SESSION_SECRET="$SESSION_SECRET" \
PLAFOND_CONTACTS_EMAIL="$PLAFOND_CONTACTS_EMAIL" \
PLAFOND_PAGES_PUBLIQUES="$PLAFOND_PAGES_PUBLIQUES" \
PAGES_PUBLIQUES_MAX_PHOTOS="$PAGES_PUBLIQUES_MAX_PHOTOS" \
PAGES_PUBLIQUES_MAX_MO="$PAGES_PUBLIQUES_MAX_MO" \
MASQUER_BADGE_MIDASERP="$MASQUER_BADGE_MIDASERP" \
PAGES_PUBLIQUES_EXPIRATION_JOURS="$PAGES_PUBLIQUES_EXPIRATION_JOURS" \
STRIPE_SECRET_KEY="$STRIPE_SECRET_KEY" \
STRIPE_WEBHOOK_SECRET="$STRIPE_WEBHOOK_SECRET" \
STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES="$STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES" \
STRIPE_RENOUVELLEMENT_DEVISE="$STRIPE_RENOUVELLEMENT_DEVISE" \
VITRINE_PORTFOLIO_ACTIVE="$VITRINE_PORTFOLIO_ACTIVE" \
REGISTRE_URL="$REGISTRE_URL" \
CLIENT_ID="$CLIENT_ID" \
DEEPL_API_KEY="$DEEPL_API_KEY" \
VITRINE_LANGUES_CIBLES="$VITRINE_LANGUES_CIBLES" \
API_PUBLIQUE_CLE_PUBLIQUE="$API_PUBLIQUE_CLE_PUBLIQUE" \
  docker compose \
    -p "client-$SOUS_DOMAINE" \
    -f "$DEPOT_RACINE/docker-compose.yml" \
    -f "$DEPOT_RACINE/docker-compose.prod.yml" \
    "${PROFILS_COMPOSE[@]}" \
    up -d --build

echo "Client '$SOUS_DOMAINE' démarré : https://$SOUS_DOMAINE.$DOMAINE_RACINE"
echo "N'oubliez pas : pointer un enregistrement DNS $SOUS_DOMAINE.$DOMAINE_RACINE vers ce serveur,"
echo "et créer son premier administrateur avec npm run db:creer-admin (voir README)."

if [[ "$PILOTAGE_AVANCE_METABASE_ACTIF" == "true" ]]; then
  "$DEPOT_RACINE/scripts/configurer-lecture-pilotage.sh" "$SOUS_DOMAINE" "$METABASE_DB_PASSWORD"
  echo "Metabase démarré sur le port 3001 de ce conteneur (à exposer vous-même via votre reverse-proxy si besoin) : configurez-y la connexion à la base 'midaserp' avec l'utilisateur 'midaserp_lecture_pilotage'."
fi
