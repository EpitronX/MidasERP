#!/usr/bin/env bash
# Remplace chaque "change_me_*" restant dans .env par une valeur aléatoire,
# sans jamais toucher une valeur déjà renseignée : réexécutable sans risque,
# à lancer après avoir copié common.env.example en .env et renseigné
# COMMON_DOMAIN_NAME.
set -euo pipefail

DEPOT_RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FICHIER_ENV="$DEPOT_RACINE/.env"

[[ -f "$FICHIER_ENV" ]] || {
  echo "Fichier introuvable : $FICHIER_ENV (copier common.env.example en .env d'abord)" >&2
  exit 1
}

longueur_pour() {
  case "$1" in
    *jwt*) echo 128 ;;
    *) echo 10 ;;
  esac
}

mapfile -t jetons < <(grep -o 'change_me_[a-zA-Z0-9_]*' "$FICHIER_ENV" | sort -u || true)

if [[ ${#jetons[@]} -eq 0 ]]; then
  echo "Aucun secret à générer : .env est déjà complet."
  exit 0
fi

for jeton in "${jetons[@]}"; do
  valeur="$(openssl rand -hex "$(longueur_pour "$jeton")")"
  sed -i "s/${jeton}/${valeur}/g" "$FICHIER_ENV"
  echo "Secret généré pour ${jeton}"
done

echo "Terminé. Vérifiez COMMON_DOMAIN_NAME dans .env avant de démarrer."
