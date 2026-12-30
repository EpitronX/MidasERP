#!/usr/bin/env bash
# Déploie le registre central sur le VPS, en deux temps :
#   1. infra/docker-compose.yml : reverse-proxy Traefik (certificats ACME
#      Let's Encrypt) + instance Unleash partagée (feature flags) ;
#   2. docker-compose.yml à la racine (+ surcouche générée
#      infra/docker-compose.registre.yml) : db, migrate, minio, app, cron,
#      sauvegarde de l'application du registre.
#
# Remarque de topologie (constatée dans le dépôt) : infra/docker-compose.yml
# ne contient que Traefik + Unleash (services `traefik`, `unleash-db`,
# `unleash` — pas de `db`, `redis` ni `app`), et aucun manifeste de
# déploiement du registre central n'existait (voir docs/lacunes-secrets.md).
# La surcouche générée ci-dessous comble l'écart : elle rejoint le réseau
# `midaserp_web` partagé avec Traefik et route le domaine racine vers le
# port 3000 de l'app, sur le modèle de docker-compose.prod.yml utilisé pour
# les conteneurs clients. Le fichier est régénéré à chaque exécution.
#
# Usage :
#   scripts/deploy-registre.sh <domaine-racine> <email-acme> <db-password> <session-secret>
# Exemple :
#   scripts/deploy-registre.sh midaserp.com contact@midaserp.com \
#     "$(openssl rand -hex 24)" "$(openssl rand -hex 32)"
#
# Prérequis : Docker avec le plugin compose, openssl, curl ; enregistrement
# DNS du domaine racine (et de flags.<domaine>) pointant vers ce serveur.
#
# Secrets requis, générés via openssl s'ils ne sont ni dans l'environnement
# ni dans infra/.env (les valeurs déjà préservées dans infra/.env le
# restent, pour ne pas invalider une instance Unleash existante) :
#   - UNLEASH_DB_PASSWORD, UNLEASH_API_TOKEN, UNLEASH_DOMAINE (infra) ;
#   - WEBHOOKS_DISPATCH_SECRET (docker-compose.yml, webhooks sortants).
# Non générés ici : BREVO_QUOTA_CLE_INTERNE et API_PUBLIQUE_CLE_PRIVEE,
# secrets réservés au registre que le dépôt n'injecte encore dans aucun
# compose (voir docs/lacunes-secrets.md ; les ajouter aux fichiers clients
# serait une faute de sécurité) — à provisionner séparément.
#
# Santé : GET /api/licence/verifier (route registre, cf.
# src/app/api/licence/verifier/route.ts). 400 « clientId manquant » prouve
# que la route répond, 404 que la base répond aussi ; 5xx/timeout = échec.
#
# Codes de sortie : 0 = déploiement + santé OK, 1 = échec docker ou santé,
# 2 = usage ou prérequis invalide.
set -euo pipefail

log_info() { printf '[%s] INFO  %s\n' "$(date +%H:%M:%S)" "$*"; }
log_error() { printf '[%s] ERREUR %s\n' "$(date +%H:%M:%S)" "$*" >&2; }

usage() {
  cat >&2 <<USAGE
Usage : $0 <domaine-racine> <email-acme> <db-password> <session-secret>
  ex.  : $0 midaserp.com contact@midaserp.com <mot-de-passe-db> <secret-session>
Codes de sortie : 0 succès, 1 échec, 2 usage/prérequis invalide.
USAGE
}

if [ "$#" -ne 4 ]; then
  usage
  exit 2
fi

DOMAINE_RACINE="${1:?domaine-racine manquant}"
ACME_EMAIL="${2:?email-acme manquant}"
DB_PASSWORD="${3:?db-password manquant}"
SESSION_SECRET="${4:?session-secret manquant}"

case "$DOMAINE_RACINE" in
  *://*) log_error "domaine-racine sans schéma attendu, reçu : $DOMAINE_RACINE"; usage; exit 2 ;;
esac

DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INFRA_ENV="$DEPOT_RACINE/infra/.env"
SURCOUCHE="$DEPOT_RACINE/infra/docker-compose.registre.yml"

# --- Prérequis ------------------------------------------------------------
for outil in docker openssl curl; do
  if ! command -v "$outil" >/dev/null 2>&1; then
    log_error "préalable manquant : $outil"
    exit 2
  fi
done
if ! docker compose version >/dev/null 2>&1; then
  log_error "préalable manquant : plugin Docker « compose »"
  exit 2
fi

# --- Secrets --------------------------------------------------------------
# lire_valeur <fichier> <cle> <defaut> : valeur dans le fichier s'il existe
# et contient la clé, sinon le défaut.
lire_valeur() {
  local fichier="$1" cle="$2" defaut="$3" valeur=""
  if [ -f "$fichier" ]; then
    valeur="$(grep -E "^${cle}=" "$fichier" | tail -n 1 | cut -d= -f2- || true)"
  fi
  if [ -n "$valeur" ]; then
    printf '%s' "$valeur"
  else
    printf '%s' "$defaut"
  fi
}

UNLEASH_DB_PASSWORD="${UNLEASH_DB_PASSWORD:-$(lire_valeur "$INFRA_ENV" UNLEASH_DB_PASSWORD "")}"
[ -n "$UNLEASH_DB_PASSWORD" ] || UNLEASH_DB_PASSWORD="$(openssl rand -hex 24)"

UNLEASH_API_TOKEN="${UNLEASH_API_TOKEN:-$(lire_valeur "$INFRA_ENV" UNLEASH_API_TOKEN "")}"
[ -n "$UNLEASH_API_TOKEN" ] || UNLEASH_API_TOKEN="default:production.$(openssl rand -hex 24)"

UNLEASH_DOMAINE="${UNLEASH_DOMAINE:-$(lire_valeur "$INFRA_ENV" UNLEASH_DOMAINE "")}"
[ -n "$UNLEASH_DOMAINE" ] || UNLEASH_DOMAINE="flags.$DOMAINE_RACINE"

WEBHOOKS_DISPATCH_SECRET="${WEBHOOKS_DISPATCH_SECRET:-}"
[ -n "$WEBHOOKS_DISPATCH_SECRET" ] || WEBHOOKS_DISPATCH_SECRET="$(openssl rand -hex 24)"

# --- infra/.env (interpolation docker compose du fichier d'infra) ---------
# Conserve les autres clés du fichier existant, remplace seulement celles
# que ce script pilote.
ecrire_infra_env() {
  local fichier="$INFRA_ENV" reste
  reste="$(mktemp)"
  if [ -f "$fichier" ]; then
    grep -v -E '^(ACME_EMAIL|UNLEASH_DB_PASSWORD|UNLEASH_API_TOKEN|UNLEASH_DOMAINE)=' \
      "$fichier" > "$reste" || true
  fi
  {
    cat "$reste"
    printf '\n# Généré par scripts/deploy-registre.sh (valeurs conservées si déjà présentes).\n'
    printf 'ACME_EMAIL=%s\n' "$ACME_EMAIL"
    printf 'UNLEASH_DB_PASSWORD=%s\n' "$UNLEASH_DB_PASSWORD"
    printf 'UNLEASH_API_TOKEN=%s\n' "$UNLEASH_API_TOKEN"
    printf 'UNLEASH_DOMAINE=%s\n' "$UNLEASH_DOMAINE"
  } > "$fichier"
  rm -f "$reste"
}
ecrire_infra_env
log_info "infra/.env écrit (ACME_EMAIL=$ACME_EMAIL, UNLEASH_DOMAINE=$UNLEASH_DOMAINE)"

# --- Surcouche Traefik de l'application registre --------------------------
# Modèle repris de docker-compose.prod.yml (conteneurs clients) : le
# conteneur rejoint le réseau externe midaserp_web et reçoit un routeur
# Traefik sur le domaine racine ; les ports publiés de l'app sont retirés
# pour que rien ne contourne le reverse-proxy (XFF maîtrisé, cf. README).
ecrire_surcouche() {
  cat > "$SURCOUCHE" <<'YAML'
# Généré par scripts/deploy-registre.sh — régénéré à chaque déploiement,
# ne pas éditer à la main. Surcouche du registre central : routage Traefik
# du domaine racine vers l'app (docker-compose.yml), sur le modèle de
# docker-compose.prod.yml.
services:
  app:
    ports: !reset []
    networks:
      - default
      - web
    labels:
      - traefik.enable=true
      - traefik.docker.network=midaserp_web
      - traefik.http.routers.registre.rule=Host(`DOMAINE_RACINE_SUBSTITUE`)
      - traefik.http.routers.registre.entrypoints=websecure
      - traefik.http.routers.registre.tls.certresolver=midaserp
      - traefik.http.services.registre.loadbalancer.server.port=3000

networks:
  web:
    name: midaserp_web
    external: true
YAML
  # Substitution du domaine (placeholder échappé dans le heredoc pour que
  # compose n'ait pas à interpoler lui-même le nom de routeur).
  sed -i.bak "s|DOMAINE_RACINE_SUBSTITUE|${DOMAINE_RACINE}|" "$SURCOUCHE"
  rm -f "${SURCOUCHE}.bak"
}
ecrire_surcouche
log_info "surcouche écrite : infra/docker-compose.registre.yml"

# --- Étape 1 : infra (Traefik + Unleash) ----------------------------------
log_info "étape 1/3 : infra/docker-compose.yml (traefik, unleash)"
if ! docker compose -f "$DEPOT_RACINE/infra/docker-compose.yml" up -d --build; then
  log_error "échec du démarrage de l'infra (Traefik/Unleash)"
  exit 1
fi

# --- Étape 2 : application du registre ------------------------------------
log_info "étape 2/3 : docker-compose.yml + surcouche (db, migrate, app…)"
if ! \
  DB_PASSWORD="$DB_PASSWORD" \
  SESSION_SECRET="$SESSION_SECRET" \
  WEBHOOKS_DISPATCH_SECRET="$WEBHOOKS_DISPATCH_SECRET" \
  UNLEASH_API_TOKEN="$UNLEASH_API_TOKEN" \
  UNLEASH_URL="${UNLEASH_URL:-http://unleash:4242/api/}" \
  docker compose -p registre \
    -f "$DEPOT_RACINE/docker-compose.yml" \
    -f "$SURCOUCHE" \
    up -d --build; then
  log_error "échec du démarrage de l'application du registre"
  exit 1
fi

# --- Étape 3 : santé ------------------------------------------------------
# 30 essais × (requête ≤ 10 s + 5 s d'attente) : laisse le temps à Postgres,
# aux migrations (service migrate) et à l'obtention du certificat ACME.
URL_SANTE="https://$DOMAINE_RACINE/api/licence/verifier"
log_info "étape 3/3 : health check $URL_SANTE"

sante_domaine() {
  local i code
  for i in $(seq 1 30); do
    code="$(curl -sS -m 10 -o /dev/null -w '%{http_code}' "$URL_SANTE" 2>/dev/null || true)"
    case "$code" in
      200|400|404)
        log_info "santé OK : HTTP $code sur /api/licence/verifier (essai $i)"
        return 0
        ;;
    esac
    sleep 5
  done
  return 1
}

if sante_domaine; then
  log_info "déploiement du registre terminé : https://$DOMAINE_RACINE"
  exit 0
fi

# Diagnostic : l'app est-elle saine côté Docker ? (le healthcheck interne
# de `app` appelle /api/health)
log_error "aucune réponse valide de $URL_SANTE après ~150 s"
log_error "diagnostics : docker compose -p registre ps"
docker compose -p registre ps 2>&1 | sed 's/^/    /' >&2 || true
CID_APP="$(docker compose -p registre ps -q app 2>/dev/null || true)"
if [ -n "$CID_APP" ]; then
  ETAT_APP="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' \
    "$CID_APP" 2>/dev/null || true)"
  log_error "conteneur app : $ETAT_APP"
  if [ "$ETAT_APP" = "healthy" ]; then
    log_error "l'app est saine : vérifier l'enregistrement DNS de $DOMAINE_RACINE (80/443 vers ce serveur) et les logs Traefik (docker logs traefik)"
  else
    log_error "voir les logs : docker logs $(docker compose -p registre ps -q app 2>/dev/null || echo app)"
  fi
fi
exit 1
