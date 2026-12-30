#!/usr/bin/env bash
# Déploiement de l'infrastructure partagée du VPS (registre central) :
# Traefik (reverse-proxy + certificats Let's Encrypt) et Unleash (feature
# flags partagés, cf. README "Feature flags (Unleash)"). À lancer une seule
# fois par serveur, avant le premier provisionnement client — voir
# infra/README.md.
#
# Usage : scripts/deploy-registre.sh <domaine-racine> <email-acme> \
#           <unleash-db-pwd> <unleash-api-token> <unleash-domaine>
#
#   <domaine-racine>      ex. midaserp.com — sert à vérifier que le
#                         sous-domaine Unleash appartient bien au domaine.
#   <email-acme>          contact Let's Encrypt (ACME_EMAIL).
#   <unleash-db-pwd>      mot de passe Postgres d'Unleash (UNLEASH_DB_PASSWORD).
#   <unleash-api-token>   jeton API préconfiguré lu par les conteneurs
#                         clients (UNLEASH_API_TOKEN).
#   <unleash-domaine>     sous-domaine de l'interface Unleash
#                         (UNLEASH_DOMAINE), ex. flags.midaserp.com.
#
# Les valeurs sont exportées à l'exécution (prioritaires sur infra/.env pour
# cette passe) ; infra/.env n'est créé que s'il n'existe pas encore, pour ne
# jamais écraser des secrets déjà en place.
#
# Codes de sortie : 0 succès, 1 paramètres invalides, 2 échec du démarrage
# des conteneurs, 3 health check en échec (conteneurs démarrés mais Traefik
# ou Unleash indisponibles).
set -euo pipefail

COMPOSE_FILE="infra/docker-compose.yml"
DELAI_SONDE=10        # timeout HTTP par tentative (secondes)
TENTATIVES_TRAEFIK=30 # ~1 min : Traefik répond immédiatement
TENTATIVES_UNLEASH=60 # ~5 min : dépend de la délivrance du certificat ACME
PAUSE_S=2

RACINE="${1:?Usage: $0 <domaine-racine> <email-acme> <unleash-db-pwd> <unleash-api-token> <unleash-domaine>}"
ACME_EMAIL="${2:?Usage: $0 <domaine-racine> <email-acme> <unleash-db-pwd> <unleash-api-token> <unleash-domaine>}"
UNLEASH_DB_PASSWORD="${3:?Usage: $0 <domaine-racine> <email-acme> <unleash-db-pwd> <unleash-api-token> <unleash-domaine>}"
UNLEASH_API_TOKEN="${4:?Usage: $0 <domaine-racine> <email-acme> <unleash-db-pwd> <unleash-api-token> <unleash-domaine>}"
UNLEASH_DOMAINE="${5:?Usage: $0 <domaine-racine> <email-acme> <unleash-db-pwd> <unleash-api-token> <unleash-domaine>}"

# --- Paramètres -------------------------------------------------------------
if [[ "$ACME_EMAIL" != *@*.* ]]; then
  echo "ERREUR : <email-acme> invalide : $ACME_EMAIL" >&2
  exit 1
fi
if [[ "$UNLEASH_DOMAINE" != *".$RACINE" && "$UNLEASH_DOMAINE" != "$RACINE" ]]; then
  # Avertissement seulement : un domaine externe (ex. flags.exemple.org) est
  # possible, mais le cas le plus courant est un sous-domaine du domaine racine.
  echo "AVERTISSEMENT : $UNLEASH_DOMAINE n'est pas un sous-domaine de $RACINE" >&2
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "ERREUR : docker introuvable dans le PATH." >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1; then
  echo "ERREUR : le plugin « docker compose » est introuvable." >&2
  exit 1
fi
if ! command -v curl >/dev/null 2>&1; then
  echo "ERREUR : curl introuvable (nécessaire pour les health checks)." >&2
  exit 1
fi
if [ ! -f "$COMPOSE_FILE" ]; then
  echo "ERREUR : $COMPOSE_FILE introuvable (lancez le script depuis la racine du dépôt)." >&2
  exit 1
fi

# --- Variables d'environnement ---------------------------------------------
# Priorité : variables exportées ci-dessous > infra/.env (docker compose lit
# les deux, les variables du processus l'emportent).
export ACME_EMAIL UNLEASH_DB_PASSWORD UNLEASH_API_TOKEN UNLEASH_DOMAINE

if [ ! -f infra/.env ]; then
  cat > infra/.env <<EOF
ACME_EMAIL=$ACME_EMAIL
UNLEASH_DB_PASSWORD=$UNLEASH_DB_PASSWORD
UNLEASH_API_TOKEN=$UNLEASH_API_TOKEN
UNLEASH_DOMAINE=$UNLEASH_DOMAINE
EOF
  echo "infra/.env créé (valeurs fournies à la ligne de commande)."
else
  echo "infra/.env déjà présent : conservé tel quel, les valeurs passées en"
  echo "ligne de commande ne valent que pour cette exécution."
fi

# --- Démarrage --------------------------------------------------------------
echo "Démarrage de $COMPOSE_FILE (traefik, unleash-db, unleash)..."
if ! docker compose -f "$COMPOSE_FILE" up -d --build; then
  echo "ERREUR : échec de « docker compose up ». Journal : docker compose -f $COMPOSE_FILE logs" >&2
  exit 2
fi

# --- Health check Traefik ---------------------------------------------------
# Traefik n'expose pas d'endpoint /ping dans cette configuration : on sonde
# l'entrée web locale, qui doit répondre par une redirection vers HTTPS
# (301/308, cf. --entrypoints.web.http.redirections dans le compose).
echo "Health check Traefik (http://127.0.0.1/ -> redirection HTTPS)..."
traefik_ok=0
for ((i = 1; i <= TENTATIVES_TRAEFIK; i++)); do
  code=$(curl -s -o /dev/null --max-time "$DELAI_SONDE" -w '%{http_code}' http://127.0.0.1/ || true)
  case "$code" in
    301 | 302 | 307 | 308 | 200)
      traefik_ok=1
      break
      ;;
  esac
  sleep "$PAUSE_S"
done
if [ "$traefik_ok" -ne 1 ]; then
  echo "ERREUR : Traefik ne répond pas sur le port 80 (dernier code : ${code:-aucun})." >&2
  echo "Journal : docker compose -f $COMPOSE_FILE logs traefik" >&2
  exit 3
fi
echo "Traefik OK (code $code)."

# --- Health check Unleash ---------------------------------------------------
# L'interface est routée par Traefik via le label Host(UNLEASH_DOMAINE) :
# on sonde /health en HTTPS. Un délai est prévu pour la délivrance du
# certificat Let's Encrypt (défi HTTP-01 sur le port 80).
echo "Health check Unleash (https://$UNLEASH_DOMAINE/health)..."
unleash_ok=0
code=""
for ((i = 1; i <= TENTATIVES_UNLEASH; i++)); do
  code=$(curl -sk -o /dev/null --max-time "$DELAI_SONDE" -w '%{http_code}' "https://$UNLEASH_DOMAINE/health" || true)
  case "$code" in
    # 200 : sonde de santé Unleash. 401/403 : serveur joignable mais
    # protégé par une authentification intermédiaire — la stack répond.
    200 | 401 | 403)
      unleash_ok=1
      break
      ;;
  esac
  if [ $((i % 6)) -eq 0 ]; then
    echo "  tentative $i/$TENTATIVES_UNLEASH (code ${code:-aucun}, en attente du certificat ou du démarrage)..."
  fi
  sleep 5
done
if [ "$unleash_ok" -ne 1 ]; then
  echo "ERREUR : Unleash injoignable sur https://$UNLEASH_DOMAINE/health" >&2
  echo "Vérifiez le DNS (A/CNAME vers le VPS), puis :" >&2
  echo "  docker compose -f $COMPOSE_FILE logs unleash" >&2
  exit 3
fi
echo "Unleash OK (code $code)."

echo "Déploiement du registre terminé : Traefik et Unleash sont en service."
exit 0
