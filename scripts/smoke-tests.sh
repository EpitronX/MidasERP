#!/usr/bin/env bash
# Smoke tests MidasERP : vérifie en quelques secondes qu'une instance
# (registre central ou conteneur client) répond correctement sur ses
# points critiques. Pensé pour un usage manuel ou en CI après déploiement.
#
# Usage : ./scripts/smoke-tests.sh <url> [--registre|--client <sub>] \
#            [--api-key <key>] [--junit <file>]
#
#   <url>            URL de base (ex: https://midaserp.com ; le schéma
#                    https est ajouté s'il est absent)
#   --registre       Cible le registre central (défaut) : traefik, unleash,
#                    licence/verifier, modules, store public
#   --client <sub>   Cible un conteneur client : health, auth, RBAC,
#                    API publique, store, webhook Stripe, push VAPID.
#                    Si <url> ne contient pas déjà ce sous-domaine, il est
#                    préfixé (https://midaserp.com --client asso-x →
#                    https://asso-x.midaserp.com).
#   --api-key <key>  Jeton Bearer de l'API publique (sinon le test API
#                    publique vérifie seulement que l'absence de jeton est
#                    refusée en 401)
#   --junit <file>   Rapport JUnit XML supplémentaire (en plus du résumé)
#
# Comportement : timeout 10 s par requête, 3 tentatives avec backoff
# exponentiel (1 s, 2 s) entre elles.
#
# Prérequis : curl + jq (sinon exit 3).
#
# Codes de sortie :
#   0 = tous les tests passent
#   1 = au moins un test échoue
#   2 = erreur d'usage (arguments invalides)
#   3 = prérequis manquants (curl/jq) ou URL de base injoignable
set -euo pipefail

# Désactive la réécriture « & » des remplacements ${var//pat/rep} (bash ≥ 5.2,
# activée par défaut) : indispensable pour échapper correctement le XML du
# rapport JUnit (sinon « < » devient « <lt; » au lieu de « &lt; »).
shopt -u patsub_replacement 2>/dev/null || true

TIMEOUT=10
MAX_RETRIES=3

# ═══════════════════════════════════════════════════════════════
# Journalisation
# ═══════════════════════════════════════════════════════════════

log_info() {
  printf '[%s] [INFO] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

log_error() {
  printf '[%s] [ERROR] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >&2
}

usage() {
  cat <<'EOF'
Usage: ./scripts/smoke-tests.sh <url> [--registre|--client <sub>] [--api-key <key>] [--junit <file>]

  <url>            URL de base (ex: https://midaserp.com ; schéma https ajouté si absent)
  --registre       Tests du registre central (défaut) : traefik, unleash,
                   licence/verifier, modules, store public
  --client <sub>   Tests d'un conteneur client (sous-domaine) : health, auth,
                   RBAC, API publique, store, webhook Stripe, push VAPID
  --api-key <key>  Jeton Bearer de l'API publique
  --junit <file>   Rapport JUnit XML

Exemples :
  ./scripts/smoke-tests.sh https://midaserp.com --registre
  ./scripts/smoke-tests.sh https://midaserp.com --client asso-x --api-key "pub_xxx" --junit smoke.xml

Codes de sortie : 0 OK · 1 échec de test · 2 usage · 3 prérequis/URL injoignable
EOF
}

# ═══════════════════════════════════════════════════════════════
# Analyse des arguments
# ═══════════════════════════════════════════════════════════════

if [[ $# -lt 1 ]]; then
  usage
  exit 2
fi

case "$1" in
  -h|--help)
    usage
    exit 0
    ;;
esac

BASE_URL="${1%/}"
shift

CIBLE="registre"
CLIENT_SUB=""
API_KEY=""
JUNIT_FILE=""
NB_MODES=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --registre)
      CIBLE="registre"
      NB_MODES=$((NB_MODES + 1))
      ;;
    --client)
      if [[ $# -lt 2 || -z "${2:-}" || "${2:-}" == --* ]]; then
        log_error "--client exige un sous-domaine"
        exit 2
      fi
      CIBLE="client"
      CLIENT_SUB="$2"
      NB_MODES=$((NB_MODES + 1))
      shift
      ;;
    --api-key)
      if [[ $# -lt 2 || -z "${2:-}" ]]; then
        log_error "--api-key exige une valeur"
        exit 2
      fi
      API_KEY="$2"
      shift
      ;;
    --junit)
      if [[ $# -lt 2 || -z "${2:-}" ]]; then
        log_error "--junit exige un chemin de fichier"
        exit 2
      fi
      JUNIT_FILE="$2"
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      log_error "option inconnue : $1"
      usage
      exit 2
      ;;
  esac
  shift
done

# Schéma https par défaut pour un domaine nu (midaserp.com).
case "$BASE_URL" in
  http://* | https://*) ;;
  *) BASE_URL="https://$BASE_URL" ;;
esac

if [[ ! "$BASE_URL" =~ ^https?://[^[:space:]/]+$ ]]; then
  log_error "URL de base invalide (attendu https://domaine...) : $BASE_URL"
  exit 2
fi

if [[ "$NB_MODES" -gt 1 ]]; then
  log_error "--registre et --client sont exclusifs"
  exit 2
fi

# Cible client : préfixer le sous-domaine si absent de l'URL. Pas de
# préfixe sur une cible locale (IP, port, localhost) : « sub.127.0.0.1 »
# ne résout pas — utile pour tester un conteneur avant mise en prod.
if [[ "$CIBLE" == "client" && -n "$CLIENT_SUB" ]]; then
  scheme="${BASE_URL%%://*}"
  hostpath="${BASE_URL#*://}"
  host="${hostpath%%/*}"
  case "$host" in
    "$CLIENT_SUB."* | *:* | localhost | [0-9]*) ;;
    *) BASE_URL="$scheme://$CLIENT_SUB.$host" ;;
  esac
fi

# URL Unleash pour le mode registre : UNLEASH_URL en priorité (variable
# d'env, cf. .env.example / src/lib/feature-flags.ts — elle inclut
# généralement le préfixe /api/, on n'en retient que l'origine), sinon
# https://unleash.<domaine> déduit de l'URL de base.
if [[ -n "${UNLEASH_URL:-}" ]]; then
  UNLEASH_URL="${UNLEASH_URL%%/api*}"
else
  base_host="${BASE_URL#*://}"
  base_host="${base_host%%/*}"
  if [[ "$base_host" == unleash.* ]]; then
    UNLEASH_URL="https://$base_host"
  elif [[ "$(printf '%s' "$base_host" | awk -F. '{print NF}')" -ge 3 ]]; then
    UNLEASH_URL="https://unleash.${base_host#*.}"
  else
    UNLEASH_URL="https://unleash.$base_host"
  fi
fi
UNLEASH_URL="${UNLEASH_URL%/}"

# ═══════════════════════════════════════════════════════════════
# Prérequis (après l'analyse des arguments : --help et les erreurs
# d'usage doivent fonctionner même sans jq installé)
# ═══════════════════════════════════════════════════════════════

if ! command -v curl >/dev/null 2>&1; then
  log_error "curl introuvable dans le PATH"
  exit 3
fi

if ! command -v jq >/dev/null 2>&1; then
  log_error "jq introuvable dans le PATH"
  exit 3
fi

# json_conforme <expression jq> : teste le dernier corps de réponse
# ($BODY_FILE). Le contrôle échoue (1) si le corps n'est pas du JSON valide
# ou si l'expression est fausse ; jq est requis pour tous les contrôles.
json_conforme() {
  jq -e "$1" "$BODY_FILE" >/dev/null 2>&1
}

# ═══════════════════════════════════════════════════════════════
# État des tests
# ═══════════════════════════════════════════════════════════════

BODY_FILE="$(mktemp)"
trap 'rm -f "$BODY_FILE"' EXIT

TEST_NOMS=()
TEST_STATUTS=()   # passed | failed | skipped
TEST_DUREES=()    # secondes entières
TEST_MESSAGES=()

NB_TOTAL=0
NB_PASSES=0
NB_ECHOUES=0
NB_IGNORES=0

# ═══════════════════════════════════════════════════════════════
# Requêtes HTTP (timeout 10 s, 3 tentatives, backoff 1 s / 2 s)
# ═══════════════════════════════════════════════════════════════

# http_status <méthode> <url> [args curl...]
# Imprime le code HTTP (000 = injoignable) ; le corps est laissé dans
# $BODY_FILE. Ne déclenche jamais set -e en cas d'échec curl.
http_status() {
  local methode="$1"
  local url="$2"
  shift 2
  local statut="000"
  if ! statut="$(curl -sS --max-time "$TIMEOUT" \
      -o "$BODY_FILE" \
      -w '%{http_code}' \
      -X "$methode" \
      "$@" \
      "$url" 2>/dev/null)"; then
    statut="000"
    # curl n'a pas écrit de corps : vider pour ne pas ressortir celui d'une
    # requête précédente dans le message d'erreur.
    : > "$BODY_FILE"
  fi
  printf '%s' "$statut"
}

# attendu <statut> <codes-attendus...> : 1 si le statut est dans la liste
attendu() {
  local statut="$1"
  shift
  local code
  for code in "$@"; do
    [[ "$statut" == "$code" ]] && return 0
  done
  return 1
}

# ═══════════════════════════════════════════════════════════════
# Exécution et comptage
# ═══════════════════════════════════════════════════════════════

enregistrer() { # nom statut durée message
  TEST_NOMS+=("$1")
  TEST_STATUTS+=("$2")
  TEST_DUREES+=("$3")
  TEST_MESSAGES+=("$4")
  NB_TOTAL=$((NB_TOTAL + 1))
  case "$2" in
    passed) NB_PASSES=$((NB_PASSES + 1)) ;;
    failed) NB_ECHOUES=$((NB_ECHOUES + 1)) ;;
    skipped) NB_IGNORES=$((NB_IGNORES + 1)) ;;
  esac
}

# tester <nom> <méthode> <url> <codes-attendus...> -- [args curl...]
# Les codes attendus (3 chiffres) précèdent « -- », le reste est passé
# tel quel à curl. Réessaie jusqu'à MAX_RETRIES si le code n'est pas
# attendu, puis enregistre le résultat.
tester() {
  local nom="$1" methode="$2" url="$3"
  shift 3
  local attendus=()
  while [[ $# -gt 0 && "$1" =~ ^[0-9]{3}$ ]]; do
    attendus+=("$1")
    shift
  done
  if [[ "${1:-}" == "--" ]]; then
    shift
  fi
  local args_curl=("$@")

  local debut statut essai=1 message=""
  debut=$(date +%s)
  statut="000"

  while :; do
    statut="$(http_status "$methode" "$url" "${args_curl[@]}")"
    if attendu "$statut" "${attendus[@]}"; then
      break
    fi
    if [[ $essai -ge $MAX_RETRIES ]]; then
      message="HTTP $statut (attendu : ${attendus[*]}) après $MAX_RETRIES tentatives"
      break
    fi
    log_info "  $nom : HTTP $statut (tentative $essai/$MAX_RETRIES), nouvelle tentative..."
    sleep $((2 ** (essai - 1)))
    essai=$((essai + 1))
  done

  local duree
  duree=$(( $(date +%s) - debut ))

  if [[ -n "$message" ]]; then
    local extrait=""
    if [[ -s "$BODY_FILE" ]]; then
      extrait="$(head -c 300 "$BODY_FILE" | tr '\n' ' ')"
    fi
    log_error "✗ $nom — $message ${extrait:+| réponse : $extrait}"
    enregistrer "$nom" "failed" "$duree" "$message"
    return 0
  fi

  log_info "✓ $nom (HTTP $statut, ${duree}s)"
  enregistrer "$nom" "passed" "$duree" "HTTP $statut"
  return 0
}

# ignorer <nom> <message> : test non exécutable dans les conditions
# présentes (compteur distinct, rapporté en <skipped> côté JUnit).
ignorer() {
  log_info "- $1 ignoré : $2"
  enregistrer "$1" "skipped" 0 "$2"
}

# ═══════════════════════════════════════════════════════════════
# Tests — registre central
# ═══════════════════════════════════════════════════════════════

tests_registre() {
  # Traefik répond sur la racine (redirection HTTPS, app, ou 404 faute
  # de route : tout code ≠ 000 prouve que le reverse-proxy est vivant).
  tester "Traefik (racine)" GET "$BASE_URL/" 200 301 302 307 308 404 --

  # Santé Unleash (endpoint natif /api/admin/health, cf. infra/docker-compose.yml).
  # 401/403 = endpoint admin protégé selon la version : le service est
  # joignant, on valide alors l'endpoint public /health.
  local statut_unleash
  statut_unleash="$(http_status GET "$UNLEASH_URL/api/admin/health")"
  if [[ "$statut_unleash" == "401" || "$statut_unleash" == "403" ]]; then
    log_info "  unleash : /api/admin/health → $statut_unleash (API admin protégée), repli sur /health"
    tester "Unleash /health (public)" GET "$UNLEASH_URL/health" 200 --
  else
    # tester réessaie MAX_RETRIES fois si le code n'est pas attendu.
    tester "Unleash /api/admin/health" GET "$UNLEASH_URL/api/admin/health" 200 --
  fi

  # Route de licence : sans clientId, la route répond 400 (elle est vivante
  # et valide son entrée). Avec un clientId inconnu, 404 (base interrogée).
  # NB : ces codes ne sont atteignables qu'AVEC l'en-tête x-cle-interne ;
  # sans clé la route refuse d'abord en 401 (ci-dessous ; 503 = clé absente
  # côté serveur).
  tester "Licence /api/licence/verifier" GET "$BASE_URL/api/licence/verifier" 401 --

  # Modération des modules : protégée par session (proxy + MATRICE),
  # 401 = le filet d'authentification est en place.
  tester "RBAC /api/modules (401 sans session)" GET "$BASE_URL/api/modules" 401 --

  # Catalogue public du store : accessible sans session, 200.
  tester "Store public /api/store/modules" GET "$BASE_URL/api/store/modules" 200 --
}

# ═══════════════════════════════════════════════════════════════
# Tests — conteneur client
# ═══════════════════════════════════════════════════════════════

tests_client() {
  # Santé applicative : 200 + corps {"statut":"ok"} (503 si base KO).
  tester "Health /api/health" GET "$BASE_URL/api/health" 200 --
  if [[ -s "$BODY_FILE" ]]; then
    local statut_sante=""
    statut_sante="$(jq -r '.statut // empty' "$BODY_FILE" 2>/dev/null || true)"
    if [[ -z "$statut_sante" ]]; then
      log_error "✗ Health corps inattendu : $(head -c 300 "$BODY_FILE" | tr '\n' ' ')"
      enregistrer "Health corps JSON" "failed" 0 "champ statut absent"
    else
      enregistrer "Health corps JSON" "passed" 0 "statut=$statut_sante"
    fi
  fi

  # Authentification : identifiants bidon → 401 (email aléatoire pour
  # ne pas déclencher le limiteur de tentatives, src/lib/limiteur.ts).
  local email_bidon="smoke-$(date +%s)-$RANDOM@exemple.invalid"
  tester "Auth /api/auth/login (401)" POST "$BASE_URL/api/auth/login" 401 \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$email_bidon\",\"motDePasse\":\"incorrect\"}" --

  # RBAC : sans session, la route métier est refusée par le proxy (401).
  tester "RBAC /api/evenements (401 sans session)" GET "$BASE_URL/api/evenements" 401 --

  # API publique : avec clé → 200 ; sans clé → 401 (jeton obligatoire).
  if [[ -n "$API_KEY" ]]; then
    tester "API publique /api/public/v1/evenements" GET "$BASE_URL/api/public/v1/evenements" 200 \
      -H "Authorization: Bearer $API_KEY" --
  else
    tester "API publique sans jeton (401)" GET "$BASE_URL/api/public/v1/evenements" 401 --
  fi

  # Store public : catalogue consultable sans session.
  tester "Store /api/store/modules" GET "$BASE_URL/api/store/modules" 200 --

  # Webhook Stripe : sans signature → 400 ; 500 = STRIPE_WEBHOOK_SECRET
  # non configuré sur la cible (route vivante mais non prête).
  tester "Webhook Stripe /api/stripe/webhook" POST "$BASE_URL/api/stripe/webhook" 400 500 \
    -H 'Content-Type: application/json' -d '{}' --

  # Push VAPID : la clé publique est servie sans session (200 + valeur
  # non nulle). 401 = la route est derrière le proxy de session
  # (src/proxy.ts, CHEMINS_PUBLICS) : le test est ignoré plutôt que faussé,
  # la clé n'étant pas vérifiable sans cookie.
  local statut_push
  statut_push="$(http_status GET "$BASE_URL/api/push/cle-publique")"
  if [[ "$statut_push" == "401" || "$statut_push" == "403" ]]; then
    ignorer "Push /api/push/cle-publique" \
      "HTTP $statut_push : route derrière session, clé VAPID non vérifiable sans cookie"
    return 0
  fi
  if [[ "$statut_push" != "200" ]]; then
    # laisse tester réessayer et enregistrer l'échec proprement.
    tester "Push /api/push/cle-publique" GET "$BASE_URL/api/push/cle-publique" 200 --
    return 0
  fi
  tester "Push /api/push/cle-publique" GET "$BASE_URL/api/push/cle-publique" 200 --
  if [[ -s "$BODY_FILE" ]]; then
    # Présence d'une valeur non nulle pour clePublique (jq requis).
    if json_conforme '.clePublique | type == "string" and length > 0'; then
      enregistrer "Push clé VAPID présente" "passed" 0 "clé non vide"
    elif json_conforme 'has("clePublique")'; then
      log_info "- Push clé VAPID absente (VAPID_PUBLIC_KEY non configuré) : ignoré"
      enregistrer "Push clé VAPID présente" "skipped" 0 "VAPID_PUBLIC_KEY non configuré"
    else
      enregistrer "Push clé VAPID présente" "failed" 0 "champ clePublique absent"
    fi
  fi
}

# ═══════════════════════════════════════════════════════════════
# Exécution
# ═══════════════════════════════════════════════════════════════

log_info "Smoke tests — cible : $CIBLE${CLIENT_SUB:+ ($CLIENT_SUB)} — $BASE_URL"

# Vérifier d'abord que la base est joignable : sinon inutile de répéter
# 3 tentatives × N tests sur un hôte mort (exit 3, pas un échec de test).
premier_statut="$(http_status GET "$BASE_URL/api/health")"
if [[ "$premier_statut" == "000" ]]; then
  log_error "URL de base injoignable : $BASE_URL/api/health (timeout ${TIMEOUT}s)"
  exit 3
fi

if [[ "$CIBLE" == "registre" ]]; then
  tests_registre
else
  tests_client
fi

# ═══════════════════════════════════════════════════════════════
# Rapport JUnit XML (optionnel)
# ═══════════════════════════════════════════════════════════════

if [[ -n "$JUNIT_FILE" ]]; then
  {
    printf '<?xml version="1.0" encoding="UTF-8"?>\n'
    printf '<testsuite name="MidasERP smoke (%s)" tests="%d" failures="%d" skipped="%d">\n' \
      "$CIBLE" "$NB_TOTAL" "$NB_ECHOUES" "$NB_IGNORES"
    local_i=0
    while [[ $local_i -lt ${#TEST_NOMS[@]} ]]; do
      nom_xml="${TEST_NOMS[$local_i]//&/&amp;}"
      nom_xml="${nom_xml//\"/&quot;}"
      nom_xml="${nom_xml//</&lt;}"
      msg_xml="${TEST_MESSAGES[$local_i]//&/&amp;}"
      msg_xml="${msg_xml//\"/&quot;}"
      msg_xml="${msg_xml//</&lt;}"
      printf '  <testcase name="%s" time="%s"' "$nom_xml" "${TEST_DUREES[$local_i]}"
      case "${TEST_STATUTS[$local_i]}" in
        failed)
          printf '>\n    <failure message="%s"/></testcase>\n' "$msg_xml"
          ;;
        skipped)
          printf '>\n    <skipped message="%s"/></testcase>\n' "$msg_xml"
          ;;
        *)
          printf '/>\n'
          ;;
      esac
      local_i=$((local_i + 1))
    done
    printf '</testsuite>\n'
  } > "$JUNIT_FILE"
  log_info "Rapport JUnit écrit : $JUNIT_FILE"
fi

# ═══════════════════════════════════════════════════════════════
# Résumé
# ═══════════════════════════════════════════════════════════════

log_info "Résumé : $NB_TOTAL test(s) — $NB_PASSES OK, $NB_ECHOUES en échec, $NB_IGNORES ignoré(s)"

if [[ $NB_ECHOUES -gt 0 ]]; then
  log_error "$NB_ECHOUES test(s) en échec"
  exit 1
fi

log_info "Tous les tests passent"
exit 0
