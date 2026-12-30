#!/usr/bin/env bash
# Smoke tests HTTP du registre central ou d'un conteneur client : curl + jq
# uniquement, aucune dépendance applicative ni base de données requise côté
# poste. Chaque requête a un timeout de 10 s et 3 essais avant échec.
#
# Usage :
#   scripts/smoke-tests.sh <url> [--registre|--client <sous-domaine>] \
#     [--api-key <cle>] [--junit <fichier>]
#
#   <url>             domaine racine (midaserp.com) ou URL de base
#                     (https://…) ; schéma https par défaut.
#   --registre        vise https://registre.<url> (sans effet si <url>
#                     commence déjà par « registre. ») et ajoute le test de
#                     la route registre /api/licence/verifier.
#   --client <sub>    vise https://<sub>.<url>.
#   --api-key <cle>   jeton Bearer de l'API publique : le test v1 est alors
#                     appelé avec « Authorization: Bearer <cle> » ; sans
#                     cette option, seul le refus 401 sans jeton est vérifié.
#   --junit <fichier> écrit aussi le rapport au format JUnit XML.
#
# Tests : health (/api/health), auth (POST /api/auth/login refusé), RBAC
# (routes métier sans session → 401), API publique (docs + v1), store
# (catalogue public), webhook Stripe (payload sans signature refusé), push
# VAPID (clé publique présente) — et licence avec --registre.
#
# Codes de sortie :
#   0  tous les tests passent
#   1  au moins un test en échec
#   2  usage invalide (arguments inconnus ou incomplets)
#   3  prérequis manquant (curl, jq) ou cible injoignable (tous les échecs
#      sont des erreurs de transport, pas des assertions)
set -euo pipefail

# Désactive la réécriture « & » des remplacements ${var//pat/rep} (bash ≥ 5.2)
# : indispensable pour échapper correctement le XML du rapport JUnit.
shopt -u patsub_replacement 2>/dev/null || true

log_info() { printf '[%s] INFO  %s\n' "$(date +%H:%M:%S)" "$*"; }
log_error() { printf '[%s] ERREUR %s\n' "$(date +%H:%M:%S)" "$*" >&2; }

usage() {
  cat >&2 <<USAGE
Usage : $0 <url> [--registre|--client <sous-domaine>] [--api-key <cle>] [--junit <fichier>]
  ex.  : $0 midaserp.com --registre --junit rapport.xml
         $0 midaserp.com --client association-x --api-key "\$CLE"
Codes de sortie : 0 succès, 1 échec de test, 2 usage, 3 prérequis/cible.
USAGE
}

# --- Arguments ------------------------------------------------------------
[ "$#" -ge 1 ] || { usage; exit 2; }
URL="$1"
shift

MODE="standard"
SOUS_DOMAINE=""
API_KEY=""
FICHIERS_JUNIT=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    --registre)
      MODE="registre"
      shift
      ;;
    --client)
      [ "$#" -ge 2 ] || { log_error "--client exige un sous-domaine"; usage; exit 2; }
      MODE="client"
      SOUS_DOMAINE="$2"
      shift 2
      ;;
    --api-key)
      [ "$#" -ge 2 ] || { log_error "--api-key exige une clé"; usage; exit 2; }
      API_KEY="$2"
      shift 2
      ;;
    --junit)
      [ "$#" -ge 2 ] || { log_error "--junit exige un fichier"; usage; exit 2; }
      FICHIERS_JUNIT="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 2
      ;;
    *)
      log_error "argument inconnu : $1"
      usage
      exit 2
      ;;
  esac
done

# --- Prérequis ------------------------------------------------------------
for outil in curl jq; do
  if ! command -v "$outil" >/dev/null 2>&1; then
    log_error "préalable manquant : $outil"
    exit 3
  fi
done

# --- Base URL -------------------------------------------------------------
PROTOCOLE="https"
HOTE="$URL"
case "$URL" in
  http://*) PROTOCOLE="http"; HOTE="${URL#http://}" ;;
  https://*) HOTE="${URL#https://}" ;;
esac
HOTE="${HOTE%/}"
if [ -z "$HOTE" ]; then
  log_error "URL vide"
  usage
  exit 2
fi
case "$MODE" in
  registre)
    case "$HOTE" in
      registre.*) ;;
      *) HOTE="registre.$HOTE" ;;
    esac
    ;;
  client)
    HOTE="$SOUS_DOMAINE.$HOTE"
    ;;
esac
BASE="$PROTOCOLE://$HOTE"

# --- Compteurs / rapport --------------------------------------------------
NB_OK=0
NB_ECHEC=0
NB_ECHEC_INFRA=0
CAS_JUNIT=""
DEBUT_TEST=0
REQUETE_CODE=""
REQUETE_CORPS=""
REQUETE_ERREUR=""

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
FIC_CORPS="$TMP/corps.txt"
FIC_ERR="$TMP/err.txt"

echapper_xml() {
  printf '%s' "$1" | tr '\n' ' ' | sed \
    -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' -e 's/"/\&quot;/g'
}

tronquer() {
  printf '%.240s' "$1"
}

# enregistrer <nom> <ok|echec> <message> : incrémente les compteurs et
# accumule le cas JUnit correspondant.
enregistrer() {
  local nom="$1" resultat="$2" message="$3" duree xml_cas
  duree=$(( $(date +%s) - DEBUT_TEST ))
  if [ "$resultat" = "ok" ]; then
    NB_OK=$((NB_OK + 1))
    log_info "OK    $nom — $message"
    CAS_JUNIT="${CAS_JUNIT}  <testcase name=\"${nom}\" time=\"${duree}\"/>"$'\n'
  else
    NB_ECHEC=$((NB_ECHEC + 1))
    log_error "ÉCHEC $nom — $message"
    xml_cas="  <testcase name=\"${nom}\" time=\"${duree}\">"$'\n'
    xml_cas="${xml_cas}    <failure message=\"$(echapper_xml "$message")\"/>"$'\n'
    xml_cas="${xml_cas}  </testcase>"$'\n'
    CAS_JUNIT="${CAS_JUNIT}${xml_cas}"
  fi
}

# requeter <méthode> <url> [corps] [en-têtes curl…] : 3 essais, timeout 10 s
# par essai. Sorties globales : REQUETE_CODE, REQUETE_CORPS, REQUETE_ERREUR.
requeter() {
  local methode="$1" url="$2" corps="${3:-}"
  if [ "$#" -ge 3 ]; then shift 3; else shift "$#"; fi
  local args essai code_curl
  REQUETE_CODE=""
  REQUETE_CORPS=""
  REQUETE_ERREUR=""
  for essai in 1 2 3; do
    args=(-sS -m 10 -o "$FIC_CORPS" -w '%{http_code}' -X "$methode")
    if [ -n "$corps" ]; then
      args+=(--data "$corps")
    fi
    args+=("$@")
    if code_curl="$(curl "${args[@]}" "$url" 2>"$FIC_ERR")"; then
      if [ -n "$code_curl" ] && [ "$code_curl" != "000" ]; then
        REQUETE_CODE="$code_curl"
        REQUETE_CORPS="$(cat "$FIC_CORPS" 2>/dev/null || true)"
        return 0
      fi
    fi
    REQUETE_ERREUR="$(cat "$FIC_ERR" 2>/dev/null || true)"
    if [ "$essai" -lt 3 ]; then sleep 1; fi
  done
  return 1
}

# echec_transport <nom> <message> : note l'échec comme erreur
# d'accessibilité (compteur séparé pour départager les codes 1 et 3).
echec_transport() {
  NB_ECHEC_INFRA=$((NB_ECHEC_INFRA + 1))
  enregistrer "$1" echec "$2"
}

# --- Tests ----------------------------------------------------------------

# 1. Santé : /api/health est la sonde publique (Docker healthcheck).
tester_sante() {
  DEBUT_TEST=$(date +%s)
  local nom="health"
  if ! requeter GET "$BASE/api/health" ""; then
    echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
    return 0
  fi
  if [ "$REQUETE_CODE" = "200" ] && printf '%s' "$REQUETE_CORPS" | jq -e '.statut == "ok"' >/dev/null 2>&1; then
    enregistrer "$nom" ok "HTTP 200, statut=ok"
  else
    enregistrer "$nom" echec "HTTP $REQUETE_CODE (attendu 200 statut=ok) : $(tronquer "$REQUETE_CORPS")"
  fi
}

# 2. Auth : identifiants invalides refusés. E-mail unique par exécution
# (limiteur clé ip:e-mail, src/lib/limiteur.ts) : pas de 429 entre deux runs.
tester_auth() {
  DEBUT_TEST=$(date +%s)
  local nom="auth" email corps
  email="smoke-$(date +%s)-${RANDOM}@midaserp.test"
  corps="{\"email\":\"${email}\",\"motDePasse\":\"MotDePasseSmoke-2026!\"}"
  if ! requeter POST "$BASE/api/auth/login" "$corps" -H 'Content-Type: application/json'; then
    echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
    return 0
  fi
  case "$REQUETE_CODE" in
    401) enregistrer "$nom" ok "HTTP 401 sur identifiants invalides" ;;
    429) enregistrer "$nom" ok "HTTP 429 (limiteur de connexion actif)" ;;
    *) enregistrer "$nom" echec "HTTP $REQUETE_CODE (attendu 401) : $(tronquer "$REQUETE_CORPS")" ;;
  esac
}

# 3. RBAC : le proxy applicatif exige une session avant toute route métier
# (src/proxy.ts), deny-by-default même ensuite (src/lib/autorisation.ts).
tester_rbac() {
  DEBUT_TEST=$(date +%s)
  local nom="rbac" chemin
  for chemin in /api/utilisateurs /api/admin/modules; do
    if ! requeter GET "$BASE$chemin" ""; then
      echec_transport "$nom" "$chemin injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
      return 0
    fi
    if [ "$REQUETE_CODE" != "401" ] && [ "$REQUETE_CODE" != "403" ]; then
      enregistrer "$nom" echec "$chemin → HTTP $REQUETE_CODE (attendu 401/403 sans session)"
      return 0
    fi
  done
  enregistrer "$nom" ok "/api/utilisateurs et /api/admin/modules → 401 sans session"
}

# 4. API publique — documentation OpenAPI (ouverte, sans authentification).
tester_api_publique_docs() {
  DEBUT_TEST=$(date +%s)
  local nom="api-publique-docs"
  if ! requeter GET "$BASE/api/public/docs" ""; then
    echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
    return 0
  fi
  if [ "$REQUETE_CODE" = "200" ] && printf '%s' "$REQUETE_CORPS" | jq -e 'type == "object"' >/dev/null 2>&1; then
    enregistrer "$nom" ok "HTTP 200, document OpenAPI JSON"
  else
    enregistrer "$nom" echec "HTTP $REQUETE_CODE (attendu 200 JSON) : $(tronquer "$REQUETE_CORPS")"
  fi
}

# 5. API publique — route v1 : refus sans jeton, ou accès avec --api-key.
tester_api_publique_v1() {
  DEBUT_TEST=$(date +%s)
  local nom="api-publique-v1"
  if [ -n "$API_KEY" ]; then
    if ! requeter GET "$BASE/api/public/v1/evenements?limite=1" "" -H "Authorization: Bearer $API_KEY"; then
      echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
      return 0
    fi
    case "$REQUETE_CODE" in
      200) enregistrer "$nom" ok "HTTP 200 avec jeton Bearer" ;;
      403) enregistrer "$nom" echec "HTTP 403 (scope insuffisant pour evenements:lecture) : $(tronquer "$REQUETE_CORPS")" ;;
      401) enregistrer "$nom" echec "HTTP 401 (jeton refusé) : $(tronquer "$REQUETE_CORPS")" ;;
      *) enregistrer "$nom" echec "HTTP $REQUETE_CODE (attendu 200) : $(tronquer "$REQUETE_CORPS")" ;;
    esac
    return 0
  fi
  if ! requeter GET "$BASE/api/public/v1/evenements?limite=1" ""; then
    echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
    return 0
  fi
  if [ "$REQUETE_CODE" = "401" ]; then
    enregistrer "$nom" ok "HTTP 401 sans jeton (passez --api-key pour tester l'accès)"
  else
    enregistrer "$nom" echec "HTTP $REQUETE_CODE sans jeton (attendu 401) : $(tronquer "$REQUETE_CORPS")"
  fi
}

# 6. Store : catalogue public de modules (sans session, cf. src/proxy.ts
# et src/app/api/store/modules/route.ts).
tester_store() {
  DEBUT_TEST=$(date +%s)
  local nom="store"
  if ! requeter GET "$BASE/api/store/modules" ""; then
    echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
    return 0
  fi
  if [ "$REQUETE_CODE" = "200" ] && printf '%s' "$REQUETE_CORPS" | jq -e 'type == "array"' >/dev/null 2>&1; then
    enregistrer "$nom" ok "HTTP 200, catalogue JSON (tableau)"
  else
    enregistrer "$nom" echec "HTTP $REQUETE_CODE (attendu 200 tableau) : $(tronquer "$REQUETE_CORPS")"
  fi
}

# 7. Webhook Stripe : un payload sans en-tête stripe-signature doit être
# refusé (400). 500 = STRIPE_WEBHOOK_SECRET absent côté serveur.
tester_webhook_stripe() {
  DEBUT_TEST=$(date +%s)
  local nom="webhook-stripe"
  if ! requeter POST "$BASE/api/stripe/webhook" '{}' -H 'Content-Type: application/json'; then
    echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
    return 0
  fi
  case "$REQUETE_CODE" in
    400) enregistrer "$nom" ok "HTTP 400 (signature absente refusée)" ;;
    500) enregistrer "$nom" echec "HTTP 500 : STRIPE_WEBHOOK_SECRET non défini côté serveur" ;;
    *) enregistrer "$nom" echec "HTTP $REQUETE_CODE (attendu 400) : $(tronquer "$REQUETE_CORPS")" ;;
  esac
}

# 8. Push VAPID : la clé publique doit être servie (200 + valeur non nulle).
tester_push_vapid() {
  DEBUT_TEST=$(date +%s)
  local nom="push-vapid"
  if ! requeter GET "$BASE/api/push/cle-publique" ""; then
    echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
    return 0
  fi
  if [ "$REQUETE_CODE" != "200" ]; then
    enregistrer "$nom" echec "HTTP $REQUETE_CODE (attendu 200) : $(tronquer "$REQUETE_CORPS")"
    return 0
  fi
  if printf '%s' "$REQUETE_CORPS" | jq -e '.clePublique | type == "string" and length > 0' >/dev/null 2>&1; then
    enregistrer "$nom" ok "HTTP 200, VAPID_PUBLIC_KEY présente"
  else
    enregistrer "$nom" echec "VAPID_PUBLIC_KEY absente (notifications push inactives) : $(tronquer "$REQUETE_CORPS")"
  fi
}

# 9. Licence (registre uniquement) : la route répond sans clientId (400)
# et la base est jointe derrière (src/app/api/licence/verifier/route.ts).
tester_licence() {
  DEBUT_TEST=$(date +%s)
  local nom="licence"
  if ! requeter GET "$BASE/api/licence/verifier" ""; then
    echec_transport "$nom" "injoignable après 3 essais : $(tronquer "$REQUETE_ERREUR")"
    return 0
  fi
  case "$REQUETE_CODE" in
    400) enregistrer "$nom" ok "HTTP 400 « clientId manquant » (route + base joignables)" ;;
    200|404) enregistrer "$nom" ok "HTTP $REQUETE_CODE (route joignable)" ;;
    *) enregistrer "$nom" echec "HTTP $REQUETE_CODE (attendu 400) : $(tronquer "$REQUETE_CORPS")" ;;
  esac
}

# --- Exécution ------------------------------------------------------------
# lancer <fonction> : les fonctions de test ne doivent jamais tuer le
# script sous set -e ; un retour non nul reste signalé en log.
lancer() {
  if ! "$1"; then
    log_error "erreur interne dans $1"
  fi
}

log_info "cible : $BASE (mode : $MODE, essais : 3, timeout : 10 s)"
lancer tester_sante
lancer tester_auth
lancer tester_rbac
lancer tester_api_publique_docs
lancer tester_api_publique_v1
lancer tester_store
lancer tester_webhook_stripe
lancer tester_push_vapid
if [ "$MODE" = "registre" ]; then
  lancer tester_licence
fi

if [ -n "$FICHIERS_JUNIT" ]; then
  {
    printf '<?xml version="1.0" encoding="UTF-8"?>\n'
    printf '<testsuite name="smoke-tests" tests="%d" failures="%d" errors="0" skipped="0" time="0">\n' \
      "$((NB_OK + NB_ECHEC))" "$NB_ECHEC"
    printf '%s' "$CAS_JUNIT"
    printf '</testsuite>\n'
  } > "$FICHIERS_JUNIT"
  log_info "rapport JUnit : $FICHIERS_JUNIT"
fi

log_info "bilan : $NB_OK OK, $NB_ECHEC en échec"
if [ "$NB_ECHEC" -eq 0 ]; then
  exit 0
fi
if [ "$NB_ECHEC_INFRA" -eq "$NB_ECHEC" ]; then
  log_error "tous les échecs sont des erreurs de transport (cible injoignable)"
  exit 3
fi
exit 1
