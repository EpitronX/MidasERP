#!/usr/bin/env sh
# Sauvegarde chiffrée quotidienne (choix de la demande de MAJ : base de
# données + fichiers, chiffrement avant envoi, stockage distant
# compatible S3 — voir le fil "Ajouter le chatter collaboratif et les
# sauvegardes RGPD"). Exécuté chaque nuit par le service "sauvegarde"
# (voir docker-compose.yml, même principe que le service "cron" existant).
#
# Chiffrement avec age (clé publique uniquement, voir age-encryption.org) :
# ce conteneur n'a jamais besoin de la clé privée pour sauvegarder, donc
# aucun secret de déchiffrement n'y transite ni n'y est stocké. Garder la
# clé privée correspondante en lieu sûr, hors du conteneur (ex. coffre de
# l'association) : sans elle, une sauvegarde n'est plus récupérable.
#
# Sans les trois variables ci-dessous, le script ne fait rien et ressort
# aussitôt (même logique que le script de traduction de la vitrine) :
# jamais d'échec bruyant pour un client qui n'a pas encore configuré la
# fonctionnalité.
set -eu

CLE_PUBLIQUE="${SAUVEGARDE_AGE_CLE_PUBLIQUE:-}"
S3_ENDPOINT="${SAUVEGARDE_S3_ENDPOINT:-}"
S3_BUCKET="${SAUVEGARDE_S3_BUCKET:-}"

if [ -z "$CLE_PUBLIQUE" ] || [ -z "$S3_ENDPOINT" ] || [ -z "$S3_BUCKET" ]; then
  echo "Sauvegarde non configurée (SAUVEGARDE_AGE_CLE_PUBLIQUE / SAUVEGARDE_S3_ENDPOINT / SAUVEGARDE_S3_BUCKET absents), rien à faire."
  exit 0
fi

export AWS_ACCESS_KEY_ID="${SAUVEGARDE_S3_ACCESS_KEY_ID:-}"
export AWS_SECRET_ACCESS_KEY="${SAUVEGARDE_S3_SECRET_ACCESS_KEY:-}"

PREFIXE="${CLIENT_ID:-midaserp}"
HORODATAGE="$(date -u +%Y%m%d-%H%M%S)"
DOSSIER_TMP="$(mktemp -d)"
trap 'rm -rf "$DOSSIER_TMP"' EXIT

echo "Sauvegarde ${PREFIXE} : dump de la base de données..."
pg_dump "$DATABASE_URL" --format=custom --file="$DOSSIER_TMP/base.dump"

echo "Sauvegarde ${PREFIXE} : archivage des fichiers..."
FICHIERS_A_ARCHIVER=""
[ -d /app/public/uploads ] && FICHIERS_A_ARCHIVER="$FICHIERS_A_ARCHIVER public/uploads"
[ -d /app/stockage ] && FICHIERS_A_ARCHIVER="$FICHIERS_A_ARCHIVER stockage"
[ -d /app/wasm-modules ] && FICHIERS_A_ARCHIVER="$FICHIERS_A_ARCHIVER wasm-modules"

if [ -n "$FICHIERS_A_ARCHIVER" ]; then
  # shellcheck disable=SC2086
  tar -C /app -czf "$DOSSIER_TMP/fichiers.tar.gz" $FICHIERS_A_ARCHIVER
else
  tar -czf "$DOSSIER_TMP/fichiers.tar.gz" --files-from=/dev/null
fi

NOM_ARCHIVE="${PREFIXE}-${HORODATAGE}.tar"
tar -C "$DOSSIER_TMP" -cf "$DOSSIER_TMP/$NOM_ARCHIVE" base.dump fichiers.tar.gz

echo "Sauvegarde ${PREFIXE} : chiffrement..."
age -r "$CLE_PUBLIQUE" -o "$DOSSIER_TMP/$NOM_ARCHIVE.age" "$DOSSIER_TMP/$NOM_ARCHIVE"

echo "Sauvegarde ${PREFIXE} : envoi vers le stockage distant..."
aws s3 cp "$DOSSIER_TMP/$NOM_ARCHIVE.age" \
  "s3://${S3_BUCKET}/${PREFIXE}/${NOM_ARCHIVE}.age" \
  --endpoint-url "$S3_ENDPOINT" \
  ${SAUVEGARDE_S3_REGION:+--region "$SAUVEGARDE_S3_REGION"}

echo "Sauvegarde ${PREFIXE} terminée : ${NOM_ARCHIVE}.age"

# Rotation : laissée à une règle de cycle de vie côté bucket (ex. 30 jours
# puis classe d'archivage), jamais une suppression scriptée ici, cohérente
# avec le principe "aucune suppression de données" retenu pour le reste de
# l'application. Voir le README pour la configuration recommandée.
