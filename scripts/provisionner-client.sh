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
#     PLAFOND_DOCUMENTS_MO=10 PLAFOND_DOCUMENTS_NOMBRE=200 \
#     scripts/provisionner-client.sh association-x ...
# Omis = pas de limite (Pro/Custom), sauf PAGES_PUBLIQUES_MAX_PHOTOS qui vaut
# 1 par défaut (incluse même au palier gratuit).
#
# Observabilité (voir README "Observabilité") : SENTRY_DSN et
# NEXT_PUBLIC_SENTRY_DSN, DSN du projet GlitchTip créé pour ce client.
# Omis = SDK Sentry inactif pour ce client.
set -euo pipefail

SOUS_DOMAINE="${1:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine]}"
DB_PASSWORD="${2:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine]}"
SESSION_SECRET="${3:?Usage: $0 <sous-domaine> <db-password> <session-secret> [domaine-racine]}"
DOMAINE_RACINE="${4:-midaserp.com}"
PLAFOND_CONTACTS_EMAIL="${PLAFOND_CONTACTS_EMAIL:-}"
PLAFOND_PAGES_PUBLIQUES="${PLAFOND_PAGES_PUBLIQUES:-}"
PAGES_PUBLIQUES_MAX_PHOTOS="${PAGES_PUBLIQUES_MAX_PHOTOS:-}"
PAGES_PUBLIQUES_MAX_MO="${PAGES_PUBLIQUES_MAX_MO:-}"
# Quotas GED (src/lib/documents-stockage.ts) : taille max par fichier en Mo
# (vide = défaut 10) et nombre de documents actifs (vide = illimité).
PLAFOND_DOCUMENTS_MO="${PLAFOND_DOCUMENTS_MO:-}"
PLAFOND_DOCUMENTS_NOMBRE="${PLAFOND_DOCUMENTS_NOMBRE:-}"
MASQUER_BADGE_MIDASERP="${MASQUER_BADGE_MIDASERP:-false}"
PAGES_PUBLIQUES_EXPIRATION_JOURS="${PAGES_PUBLIQUES_EXPIRATION_JOURS:-}"
STRIPE_SECRET_KEY="${STRIPE_SECRET_KEY:-}"
STRIPE_WEBHOOK_SECRET="${STRIPE_WEBHOOK_SECRET:-}"
STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES="${STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES:-}"
STRIPE_RENOUVELLEMENT_DEVISE="${STRIPE_RENOUVELLEMENT_DEVISE:-eur}"
VITRINE_PORTFOLIO_ACTIVE="${VITRINE_PORTFOLIO_ACTIVE:-false}"
REGISTRE_URL="${REGISTRE_URL:-}"
CLIENT_ID="${CLIENT_ID:-}"
CLES_API_CLE_INTERNE="${CLES_API_CLE_INTERNE:-}"
DEEPL_API_KEY="${DEEPL_API_KEY:-}"
VITRINE_LANGUES_CIBLES="${VITRINE_LANGUES_CIBLES:-}"
INTERFACE_LANGUES_CIBLES="${INTERFACE_LANGUES_CIBLES:-}"
API_PUBLIQUE_CLE_PUBLIQUE="${API_PUBLIQUE_CLE_PUBLIQUE:-}"
SENTRY_DSN="${SENTRY_DSN:-}"
NEXT_PUBLIC_SENTRY_DSN="${NEXT_PUBLIC_SENTRY_DSN:-}"
# Analyse UX (OpenReplay) : même valeur pour tous les clients, voir
# infra/openreplay/README.md et .env.example.
NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY="${NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY:-}"
NEXT_PUBLIC_OPENREPLAY_INGEST_POINT="${NEXT_PUBLIC_OPENREPLAY_INGEST_POINT:-}"
# D5 : MinIO (GED), un mot de passe généré automatiquement si absent, pour
# que les scripts d'appel existants (3 arguments positionnels) n'aient rien
# à changer. Conservé par docker (volume minio_data) : une régénération à
# chaque appel serait sans effet une fois le service déjà démarré, sauf à
# vouloir le changer explicitement (passer MINIO_ROOT_PASSWORD=... alors).
MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-$(openssl rand -hex 16)}"

DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

CLIENT_SOUSDOMAINE="$SOUS_DOMAINE" \
DOMAINE_RACINE="$DOMAINE_RACINE" \
DB_PASSWORD="$DB_PASSWORD" \
SESSION_SECRET="$SESSION_SECRET" \
PLAFOND_CONTACTS_EMAIL="$PLAFOND_CONTACTS_EMAIL" \
PLAFOND_PAGES_PUBLIQUES="$PLAFOND_PAGES_PUBLIQUES" \
PAGES_PUBLIQUES_MAX_PHOTOS="$PAGES_PUBLIQUES_MAX_PHOTOS" \
PAGES_PUBLIQUES_MAX_MO="$PAGES_PUBLIQUES_MAX_MO" \
PLAFOND_DOCUMENTS_MO="$PLAFOND_DOCUMENTS_MO" \
PLAFOND_DOCUMENTS_NOMBRE="$PLAFOND_DOCUMENTS_NOMBRE" \
MASQUER_BADGE_MIDASERP="$MASQUER_BADGE_MIDASERP" \
PAGES_PUBLIQUES_EXPIRATION_JOURS="$PAGES_PUBLIQUES_EXPIRATION_JOURS" \
STRIPE_SECRET_KEY="$STRIPE_SECRET_KEY" \
STRIPE_WEBHOOK_SECRET="$STRIPE_WEBHOOK_SECRET" \
STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES="$STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES" \
STRIPE_RENOUVELLEMENT_DEVISE="$STRIPE_RENOUVELLEMENT_DEVISE" \
VITRINE_PORTFOLIO_ACTIVE="$VITRINE_PORTFOLIO_ACTIVE" \
REGISTRE_URL="$REGISTRE_URL" \
CLIENT_ID="$CLIENT_ID" \
CLES_API_CLE_INTERNE="$CLES_API_CLE_INTERNE" \
DEEPL_API_KEY="$DEEPL_API_KEY" \
VITRINE_LANGUES_CIBLES="$VITRINE_LANGUES_CIBLES" \
INTERFACE_LANGUES_CIBLES="$INTERFACE_LANGUES_CIBLES" \
API_PUBLIQUE_CLE_PUBLIQUE="$API_PUBLIQUE_CLE_PUBLIQUE" \
SENTRY_DSN="$SENTRY_DSN" \
NEXT_PUBLIC_SENTRY_DSN="$NEXT_PUBLIC_SENTRY_DSN" \
NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY="$NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY" \
NEXT_PUBLIC_OPENREPLAY_INGEST_POINT="$NEXT_PUBLIC_OPENREPLAY_INGEST_POINT" \
MINIO_ROOT_PASSWORD="$MINIO_ROOT_PASSWORD" \
  docker compose \
    -p "client-$SOUS_DOMAINE" \
    -f "$DEPOT_RACINE/docker-compose.yml" \
    -f "$DEPOT_RACINE/docker-compose.prod.yml" \
    up -d --build

echo "Client '$SOUS_DOMAINE' démarré : https://$SOUS_DOMAINE.$DOMAINE_RACINE"
echo "N'oubliez pas : pointer un enregistrement DNS $SOUS_DOMAINE.$DOMAINE_RACINE vers ce serveur,"
echo "et créer son premier administrateur avec npm run db:creer-admin (voir README)."
