#!/usr/bin/env bash
# Smoke tests pour MidasERP — vérifie health, auth, RBAC, API publique, store, webhook, push.
# Usage : ./scripts/smoke-tests.sh <url> [--registre|--client <sub>] [--api-key <key>] [--junit <file>]
#
# Arguments :
#   <url>                 URL de base (ex: https://client.midaserp.com ou https://registre.midaserp.com)
#   --registre            Cible le registre central (défaut si --client absent)
#   --client <sub>        Cible un conteneur client (sous-domaine, ex: association-x)
#   --api-key <key>       Clé API publique (Bearer) pour tests /api/public/v1/*
#   --junit <file>        Chemin fichier JUnit XML pour rapport CI (optionnel)
#
# Comportement :
#   - Timeout 10s par requête, retry 3x avec backoff 1s/2s/4s
#   - Tests conditionnels selon cible (registre vs client)
#   - Exit codes : 0=succès, 1=échec test(s), 2=argument invalide, 3=erreur réseau/timeout global
#
# Tests exécutés :
#   1. Health check                    GET /api/health                    (toujours)
#   2. Auth session (login)            POST /api/auth/login               (client)
#   3. RBAC lecture                    GET /api/evenements                (client, rôle requis)
#   4. RBAC écriture                   POST /api/evenements               (client, rôle requis)
#   5. API publique v1 lecture         GET /api/public/v1/evenements      (avec --api-key)
#   6. API publique v1 écriture        POST /api/public/v1/evenements     (avec --api-key, scope écriture)
#   7. Store modules                   GET /api/store                     (client, rôle admin/gestionnaire)
#   8. Webhook dispatch                POST /api/webhooks/dispatch        (registre, secret requis)
#   9. Push notifications              GET /api/push/cle-publique         (client, VAPID configuré)
#   10. Support tickets                GET /api/support/tickets           (client, registre configuré)

set -euo pipefail

# ═══════════════════════════════════════════════════════════════
# Configuration par défaut
# ═══════════════════════════════════════════════════════════════

TIMEOUT=10
MAX_RETRIES=3
BACKOFF_BASE=1

# ═══════════════════════════════════════════════════════════════
# Helpers
# ═══════════════════════════════════════════════════════════════

log() {
  local niveau="$1"; shift
  local horodatage
  horodatage=$(date '+%Y-%m-%d %H:%M:%S')
  echo "[$horodatage] [$niveau] $*"
}

info() { log "INFO" "$@"; }
warn() { log "WARN" "$@"; }
err()  { log "ERROR" "$@" >&2; }
ok()   { log "OK"   "$@"; }

usage() {
  cat <<'EOF'
Usage: ./scripts/smoke-tests.sh <url> [--registre|--client <sub>] [--api-key <key>] [--junit <file>]

Arguments:
  <url>                 URL de base (ex: https://client.midaserp.com)
  --registre            Cible le registre central (défaut)
  --client <sub>        Cible un conteneur client (sous-domaine)
  --api-key <key>       Clé API publique Bearer pour /api/public/v1/*
  --junit <file>        Fichier JUnit XML de sortie (optionnel)

Exemples:
  ./scripts/smoke-tests.sh https://registre.midaserp.com --registre
  ./scripts/smoke-tests.sh https://asso.midaserp.com --client asso --api-key "pub_xxx" --junit report.xml
EOF
}

# HTTP request avec retry + timeout
http_request() {
  local method="$1"
  local url="$2"
  local expected_status="${3:-200}"
  local headers="${4:-}"
  local body="${5:-}"
  local description="${6:-$method $url}"

  local attempt=1
  local response
  local http_code
  local curl_opts=(-sS -f --max-time "$TIMEOUT" -w "\n%{http_code}")

  while [[ $attempt -le $MAX_RETRIES ]]; do
    if [[ -n "$body" ]]; then
      response=$(curl "${curl_opts[@]}" -X "$method" $headers -d "$body" "$url" 2>/dev/null) || true
    else
      response=$(curl "${curl_opts[@]}" -X "$method" $headers "$url" 2>/dev/null) || true
    fi

    http_code=$(echo "$response" | tail -n1)
    response=$(echo "$response" | head -n-1)

    if [[ "$http_code" == "$expected_status" ]]; then
      echo "$response"
      return 0
    fi

    if [[ $attempt -eq $MAX_RETRIES ]]; then
      err "Échec: $description (HTTP $http_code, attendu $expected_status) après $MAX_RETRIES tentatives"
      [[ -n "$response" ]] && err "Réponse: $response"
      return 1
    fi

    local wait=$((BACKOFF_BASE * (2 ** (attempt - 1))))
    warn "Tentative $attempt/$MAX_RETRIES échouée ($description: HTTP $http_code), retry dans ${wait}s..."
    sleep "$wait"
    ((attempt++))
  done
}

# Enregistre un résultat de test pour JUnit
record_test() {
  local name="$1"
  local status="$2"   # passed, failed, skipped
  local duration="$3" # en secondes
  local message="${4:-}"

  TEST_RESULTS+=("$name|$status|$duration|$message")
  ((TEST_COUNT++))

  case "$status" in
    passed) ((TEST_PASSED++)) ;;
    failed) ((TEST_FAILED++)) ;;
    skipped) ((TEST_SKIPPED++)) ;;
  esac
}

# Exécute un test avec mesure de temps
run_test() {
  local name="$1"
  local fn="$2"
  local start end duration

  info "▶ $name"
  start=$(date +%s.%N)

  if $fn; then
    end=$(date +%s.%N)
    duration=$(echo "$end - $start" | bc -l)
    ok "✓ $name (${duration}s)"
    record_test "$name" "passed" "$duration"
    return 0
  else
    end=$(date +%s.%N)
    duration=$(echo "$end - $start" | bc -l)
    err "✗ $name (${duration}s)"
    record_test "$name" "failed" "$duration"
    return 1
  fi
}

# ═══════════════════════════════════════════════════════════════
# Parsing arguments
# ═══════════════════════════════════════════════════════════════

if [[ $# -lt 1 ]]; then
  usage
  exit 2
fi

BASE_URL="${1%/}"  # retire slash final
shift

CIBLE="registre"
CLIENT_SUB=""
API_KEY=""
JUNIT_FILE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --registre)
      CIBLE="registre"
      ;;
    --client)
      CIBLE="client"
      CLIENT_SUB="${2:-}"
      if [[ -z "$CLIENT_SUB" ]]; then
        err "--client nécessite un sous-domaine"
        exit 2
      fi
      shift
      ;;
    --api-key)
      API_KEY="$2"
      shift
      ;;
    --junit)
      JUNIT_FILE="$2"
      shift
      ;;
    -h|--help)
      usage
      exit 0
    ;;
    *)
      err "Option inconnue: $1"
      usage
      exit 2
    ;;
  esac
  shift
done

# Validation
if [[ "$CIBLE" == "client" && -z "$CLIENT_SUB" ]]; then
  err "--client nécessite un sous-domaine"
  exit 2
fi

if [[ ! "$BASE_URL" =~ ^https?:// ]]; then
  err "URL invalide (doit commencer par http:// ou https://): $BASE_URL"
  exit 2
fi

# ═══════════════════════════════════════════════════════════════
# Variables d'état tests
# ═══════════════════════════════════════════════════════════════

TEST_RESULTS=()
TEST_COUNT=0
TEST_PASSED=0
TEST_FAILED=0
TEST_SKIPPED=0
SESSION_COOKIE=""
API_V1_TOKEN=""

# ═══════════════════════════════════════════════════════════════
# Définition des tests
# ═══════════════════════════════════════════════════════════════

test_health() {
  http_request GET "$BASE_URL/api/health" 200 >/dev/null
}

test_auth_login() {
  # Nécessite un compte admin existant — on teste juste que l'endpoint répond (pas 500)
  # En smoke test réel, on aurait des identifiants de test via variables d'env
  local response
  response=$(http_request POST "$BASE_URL/api/auth/login" 400 "" '{"email":"test@test.fr","motDePasse":"test"}' "Auth login (attendu 400 sans vrai compte)") || return 1
  # 400 = validation échouée (corps invalide ou credentials faux), pas 500 = endpoint vivant
  return 0
}

test_rbac_read() {
  http_request GET "$BASE_URL/api/evenements" 200 "" "" "RBAC lecture événements" >/dev/null
}

test_rbac_write() {
  local tomorrow
  tomorrow=$(date -d "+1 day" +%Y-%m-%d 2>/dev/null || date -v+1d +%Y-%m-%d 2>/dev/null)
  http_request POST "$BASE_URL/api/evenements" 201 "" "{\"nom\":\"Smoke Test\",\"date\":\"$demain\"}" "RBAC écriture événement" >/dev/null
}

test_public_api_v1_read() {
  [[ -n "$API_KEY" ]] || { warn "API key manquante, test ignoré"; return 2; }
  http_request GET "$BASE_URL/api/public/v1/evenements?limite=1" 200 "-H \"Authorization: Bearer $API_KEY\"" "" "API publique v1 lecture" >/dev/null
}

test_public_api_v1_write() {
  [[ -n "$API_KEY" ]] || { warn "API key manquante, test ignoré"; return 2; }
  local tomorrow
  tomorrow=$(date -d "+1 day" +%Y-%m-%d 2>/dev/null || date -v+1d +%Y-%m-%d 2>/dev/null)
  http_request POST "$BASE_URL/api/public/v1/evenements" 201 "-H \"Authorization: Bearer $API_KEY\"" "{\"nom\":\"Smoke Test API\",\"date\":\"$demain\"}" "API publique v1 écriture" >/dev/null
}

test_store_modules() {
  http_request GET "$BASE_URL/api/store" 200 "" "" "Store modules list" >/dev/null
}

test_webhook_dispatch() {
  [[ "$CIBLE" == "registre" ]] || { warn "Test webhook dispatch uniquement sur registre, ignoré"; return 2; }
  [[ -n "${WEBHOOKS_DISPATCH_SECRET:-}" ]] || { warn "WEBHOOKS_DISPATCH_SECRET non défini, test ignoré"; return 2; }
  http_request POST "$BASE_URL/api/webhooks/dispatch" 200 "-H \"X-Webhooks-Dispatch-Secret: $WEBHOOKS_DISPATCH_SECRET\"" '{}' "Webhook dispatch" >/dev/null
}

test_push_public_key() {
  http_request GET "$BASE_URL/api/push/cle-publique" 200 "" "" "Push clé publique" >/dev/null
}

test_support_tickets() {
  [[ "$CIBLE" == "client" ]] || { warn "Test support tickets uniquement sur client, ignoré"; return 2; }
  http_request GET "$BASE_URL/api/support/tickets" 200 "" "" "Support tickets" >/dev/null
}

# ═══════════════════════════════════════════════════════════════
# Exécution séquentielle
# ═══════════════════════════════════════════════════════════════

info "════════════════════════════════════════════════════════════"
info "🚀 Smoke tests MidasERP — $BASE_URL (cible: $CIBLE${CLIENT_SUB:+ client=$CLIENT_SUB})"
info "════════════════════════════════════════════════════════════"

# Test 1: Health (toujours)
run_test "Health check" test_health

if [[ "$CIBLE" == "client" ]]; then
  # Tests client
  run_test "Auth login endpoint" test_auth_login
  run_test "RBAC lecture événements" test_rbac_read
  run_test "RBAC écriture événement" test_rbac_write
  run_test "Store modules" test_store_modules
  run_test "Push clé publique" test_push_public_key
  run_test "Support tickets" test_support_tickets

  # Tests API publique v1 (si clé fournie)
  if [[ -n "$API_KEY" ]]; then
    run_test "API publique v1 lecture" test_public_api_v1_read
    run_test "API publique v1 écriture" test_public_api_v1_write
  else
    warn "Clé API publique non fournie — tests /api/public/v1/* ignorés"
    record_test "API publique v1 lecture" "skipped" 0 "Clé API manquante"
    record_test "API publique v1 écriture" "skipped" 0 "Clé API manquante"
  fi
else
  # Tests registre
  run_test "Webhook dispatch" test_webhook_dispatch
fi

# ═══════════════════════════════════════════════════════════════
# Rapport JUnit
# ═══════════════════════════════════════════════════════════════

if [[ -n "$JUNIT_FILE" ]]; then
  info "Génération rapport JUnit: $JUNIT_FILE"
  {
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo "<testsuite name=\"MidasERP Smoke Tests\" tests=\"$TEST_COUNT\" failures=\"$TEST_FAILED\" skipped=\"$TEST_SKIPPED\" time=\"$(date -u +%Y-%m-%dT%H:%M:%S)\">"
    for result in "${TEST_RESULTS[@]}"; do
      IFS='|' read -r name status duration message <<< "$result"
      echo "  <testcase name=\"$name\" time=\"$duration\">"
      if [[ "$status" == "failed" ]]; then
        echo "    <failure message=\"$message\">Test failed</failure>"
      elif [[ "$status" == "skipped" ]]; then
        echo "    <skipped message=\"$message\"/>"
      fi
      echo "  </testcase>"
    done
    echo "</testsuite>"
  } > "$JUNIT_FILE"
  ok "Rapport JUnit écrit"
fi

# ═══════════════════════════════════════════════════════════════
# Résumé
# ═══════════════════════════════════════════════════════════════

echo
info "════════════════════════════════════════════════════════════"
info "📊 RÉSUMÉ"
info "════════════════════════════════════════════════════════════"
info "  Total:   $TEST_COUNT"
info "  Passés:  $TEST_PASSED"
info "  Échoués: $TEST_FAILED"
info "  Ignorés: $TEST_SKIPPED"
info "════════════════════════════════════════════════════════════"

if [[ $TEST_FAILED -gt 0 ]]; then
  err "❌ $TEST_FAILED test(s) ont échoué"
  exit 1
else
  ok "✅ Tous les tests ont réussi"
  exit 0
fi