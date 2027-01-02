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
# Identifiants du MinIO dédié à ce client (conteneur interne, jamais exposé
# au reverse-proxy) : générés si absents, comme DB_PASSWORD/SESSION_SECRET
# devraient l'être par l'appelant. Un seul MinIO par client (même isolation
# physique que sa base Postgres), pas mutualisé entre clients.
S3_ACCESS_KEY_ID="${S3_ACCESS_KEY_ID:-midaserp-$SOUS_DOMAINE}"
S3_SECRET_ACCESS_KEY="${S3_SECRET_ACCESS_KEY:-$(openssl rand -hex 24)}"
S3_BUCKET_PUBLIC="${S3_BUCKET_PUBLIC:-midaserp-public}"
S3_BUCKET_DOCUMENTS="${S3_BUCKET_DOCUMENTS:-midaserp-documents}"

DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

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
S3_ACCESS_KEY_ID="$S3_ACCESS_KEY_ID" \
S3_SECRET_ACCESS_KEY="$S3_SECRET_ACCESS_KEY" \
S3_BUCKET_PUBLIC="$S3_BUCKET_PUBLIC" \
S3_BUCKET_DOCUMENTS="$S3_BUCKET_DOCUMENTS" \
  docker compose \
    -p "client-$SOUS_DOMAINE" \
    -f "$DEPOT_RACINE/docker-compose.yml" \
    -f "$DEPOT_RACINE/docker-compose.prod.yml" \
    up -d --build

echo "Client '$SOUS_DOMAINE' démarré : https://$SOUS_DOMAINE.$DOMAINE_RACINE"
echo "Identifiants MinIO de ce client (à conserver, non réaffichés) :"
echo "  S3_ACCESS_KEY_ID=$S3_ACCESS_KEY_ID"
echo "  S3_SECRET_ACCESS_KEY=$S3_SECRET_ACCESS_KEY"
echo "N'oubliez pas : pointer un enregistrement DNS $SOUS_DOMAINE.$DOMAINE_RACINE vers ce serveur,"
echo "et créer son premier administrateur avec npm run db:creer-admin (voir README)."
