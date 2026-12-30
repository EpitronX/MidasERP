#!/usr/bin/env bash
# Déploie le registre central (Traefik + Unleash + base Unleash) sur le VPS,
# une seule fois par serveur, à partir de infra/docker-compose.yml
# (services : traefik, unleash-db, unleash).
#
# Usage :
#   scripts/deploy-registre.sh <domaine-racine> <email-acme> \
#     <unleash-db-pwd> <unleash-api-token> <unleash-domaine>
# Exemple :
#   scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
#
# Secrets : passer "-" (ou chaîne vide) pour <unleash-db-pwd> ou
# <unleash-api-token> génère une valeur aléatoire via openssl et l'affiche
# une fois (à reporter dans le .env de chaque conteneur client, cf.
# infra/.env.example et docker-compose.prod.yml). Une valeur fournie est
# utilisée telle quelle.
#
# Les quatre variables attendues par infra/docker-compose.yml
# (ACME_EMAIL, UNLEASH_DB_PASSWORD, UNLEASH_API_TOKEN, UNLEASH_DOMAINE)
# sont exportées vers « docker compose -f infra/docker-compose.yml
# up -d --build ». Elles sont aussi persistées dans infra/.env (ignoré par
# git) pour permettre des relances manuelles de compose, sans écraser les
# clés déjà présentes.
#
# Prérequis : Docker + plugin Compose, curl, openssl (si génération),
# enregistrement DNS de <unleash-domaine> (et du domaine racine) vers ce
# serveur — sinon l'ACME Let's Encrypt échoue (cf. infra/README.md).
#
# Santé : Traefik sur :80 (redirection vers :443) et :443 (TLS), puis
# Unleash sur https://<unleash-domaine>/api/admin/health (endpoint natif).
#
# Codes de sortie :
#   0 = déploiement + health checks OK
#   1 = échec de « docker compose up » ou d'un health check
#   2 = usage ou prérequis invalide (arguments, docker, openssl, curl)

set -euo pipefail

log_info() { printf '[%s] INFO  %s\n' "$(date +%H:%M:%S)" "$*"; }
log_error() { printf '[%s] ERREUR %s\n' "$(date +%H:%M:%S)" "$*" >&2; }

usage() {
  cat >&2 <<USAGE
Usage : $0 <domaine-racine> <email-acme> <unleash-db-pwd> <unleash-api-token> <unleash-domaine>
  ex.  : $0 midaserp.com admin@midaserp.com - - unleash.midaserp.com
  ("-\" pour un secret = génération openssl automatique)
Lance : docker compose -f infra/docker-compose.yml up -d --build
Santé : traefik :80/:443 puis unleash /api/admin/health
Codes de sortie : 0 succès, 1 échec docker/santé, 2 usage/prérequis invalide.
USAGE
}

# --- Validation des entrées ------------------------------------------------
if [ "$#" -ne 5 ]; then
  log_error "5 arguments attendus, $# reçus"
  usage
  exit 2
fi

DOMAINE_RACINE="$1"
ACME_EMAIL="$2"
UNLEASH_DB_PASSWORD="$3"
UNLEASH_API_TOKEN="$4"
UNLEASH_DOMAINE="$5"

case "$DOMAINE_RACINE" in
  *://*) log_error "domaine-racine sans schéma attendu, reçu : $DOMAINE_RACINE"; exit 2 ;;
esac
if ! printf '%s' "$DOMAINE_RACINE" | grep -Eq '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'; then
  log_error "domaine-racine invalide : $DOMAINE_RACINE"
  exit 2
fi
if ! printf '%s' "$ACME_EMAIL" | grep -Eq '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'; then
  log_error "email-acme invalide : $ACME_EMAIL"
  exit 2
fi
if ! printf '%s' "$UNLEASH_DOMAINE" | grep -Eq '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'; then
  log_error "unleash-domaine invalide : $UNLEASH_DOMAINE"
  exit 2
fi
# [[ ]] (et non [ ]) : la comparaison à droite utilise un motif, que le
# test externe [ ] ne interprète pas.
if [[ "$UNLEASH_DOMAINE" != *".$DOMAINE_RACINE" && "$UNLEASH_DOMAINE" != "$DOMAINE_RACINE" ]]; then
  log_error "unleash-domaine ($UNLEASH_DOMAINE) hors du domaine racine ($DOMAINE_RACINE)"
  exit 2
fi

# --- Prérequis ------------------------------------------------------------
for outil in docker curl openssl; do
  if ! command -v "$outil" >/dev/null 2>&1; then
    log_error "préalable manquant : $outil"
    exit 2
  fi
done
if ! docker compose version >/dev/null 2>&1; then
  log_error "préalable manquant : plugin Docker « compose »"
  exit 2
fi

DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$DEPOT_RACINE/infra/docker-compose.yml"
INFRA_ENV="$DEPOT_RACINE/infra/.env"

if [ ! -f "$COMPOSE_FILE" ]; then
  log_error "fichier compose introuvable : $COMPOSE_FILE"
  exit 2
fi

# --- Secrets (génération openssl si "-" ou vide) --------------------------
if [ -z "$UNLEASH_DB_PASSWORD" ] || [ "$UNLEASH_DB_PASSWORD" = "-" ]; then
  UNLEASH_DB_PASSWORD="$(openssl rand -hex 24)"
  log_info "UNLEASH_DB_PASSWORD généré via openssl : $UNLEASH_DB_PASSWORD"
fi
if [ -z "$UNLEASH_API_TOKEN" ] || [ "$UNLEASH_API_TOKEN" = "-" ]; then
  UNLEASH_API_TOKEN="default:production.$(openssl rand -hex 24)"
  log_info "UNLEASH_API_TOKEN généré via openssl : $UNLEASH_API_TOKEN"
fi
if [ "${#UNLEASH_DB_PASSWORD}" -lt 12 ]; then
  log_error "unleash-db-pwd trop court (${#UNLEASH_DB_PASSWORD} caractères, minimum 12)"
  exit 2
fi

# --- infra/.env (relances manuelles de compose) ---------------------------
# Conserve les clés déjà présentes, remplace seulement celles que ce
# script pilote : ne pas invalider une instance Unleash existante.
if [ -f "$INFRA_ENV" ]; then
  grep -v -E '^(ACME_EMAIL|UNLEASH_DB_PASSWORD|UNLEASH_API_TOKEN|UNLEASH_DOMAINE)=' \
    "$INFRA_ENV" > "$INFRA_ENV.reste" || true
else
  : > "$INFRA_ENV.reste"
fi
{
  cat "$INFRA_ENV.reste"
  printf '\n# Généré par scripts/deploy-registre.sh.\n'
  printf 'ACME_EMAIL=%s\n' "$ACME_EMAIL"
  printf 'UNLEASH_DB_PASSWORD=%s\n' "$UNLEASH_DB_PASSWORD"
  printf 'UNLEASH_API_TOKEN=%s\n' "$UNLEASH_API_TOKEN"
  printf 'UNLEASH_DOMAINE=%s\n' "$UNLEASH_DOMAINE"
} > "$INFRA_ENV"
rm -f "$INFRA_ENV.reste"
chmod 600 "$INFRA_ENV" 2>/dev/null || true
log_info "infra/.env écrit (ACME_EMAIL=$ACME_EMAIL, UNLEASH_DOMAINE=$UNLEASH_DOMAINE)"

# --- Déploiement -----------------------------------------------------------
export ACME_EMAIL UNLEASH_DB_PASSWORD UNLEASH_API_TOKEN UNLEASH_DOMAINE

log_info "docker compose -f infra/docker-compose.yml up -d --build"
if ! docker compose -f "$COMPOSE_FILE" up -d --build; then
  log_error "échec de « docker compose up -d --build »"
  exit 1
fi

# --- Health checks (3 essais max, backoff 1 s / 2 s) -----------------------
# attendre <nom> <url> [-k] <codes-attendus...> : 3 requêtes ≤ 10 s chacune,
# backoff 1 s puis 2 s. « -k » accepte un certificat non signé (certificat
# par défaut de Traefik sur :443 avant la délivrance ACME). curl -w renvoie
# 000 si la connexion échoue.
attendre() {
  local nom="$1" url="$2"
  shift 2
  local curl_opts=()
  if [ "${1:-}" = "-k" ]; then
    curl_opts+=("-k")
    shift
  fi
  local essai code c
  code="000"
  for essai in 1 2 3; do
    code="$(curl -sS -m 10 "${curl_opts[@]}" -o /dev/null -w '%{http_code}' "$url" 2>/dev/null || true)"
    [ -n "$code" ] || code="000"
    for c in "$@"; do
      if [ "$code" = "$c" ]; then
        log_info "santé $nom OK : HTTP $code sur $url (essai $essai)"
        return 0
      fi
    done
    if [ "$essai" -lt 3 ]; then sleep "$essai"; fi
  done
  log_error "santé $nom ÉCHEC sur $url (dernier code : $code, attendu : $*)"
  return 1
}

log_info "health checks : traefik :80/:443 puis unleash /api/admin/health"
# L'entrypoint web de infra/docker-compose.yml redirige :80 → :443 (308 par
# défaut en Traefik v3, 301/302 selon la configuration).
attendre "traefik :80"  "http://localhost:80/"  200 301 302 307 308 404 || exit 1
# Sans routeur correspondant à « localhost », Traefik répond 404 avec son
# propre certificat (non signé) : d'où -k.
attendre "traefik :443" "https://localhost:443/" -k 200 301 302 307 308 404 || exit 1
# /api/admin/health peut exiger une session selon la version d'Unleash :
# si elle répond 401/403, le service est joignant et on valide l'endpoint
# public /health ({"health":"GOOD"}).
if ! attendre "unleash" "https://$UNLEASH_DOMAINE/api/admin/health" 200; then
  log_info "repli unleash : test de l'endpoint public /health"
  attendre "unleash (health public)" "https://$UNLEASH_DOMAINE/health" 200 || exit 1
fi

log_info "déploiement du registre terminé : https://$DOMAINE_RACINE (unleash : https://$UNLEASH_DOMAINE)"
exit 0
