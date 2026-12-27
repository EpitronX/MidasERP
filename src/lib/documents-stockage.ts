import path from "path";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import { Client as ClientMinio } from "minio";

// GED : stockage hors de public/, jamais servi statiquement. Seule la route
// GET /api/documents/[id]/fichier y accède, après vérification du rôle.
// Volume Docker dédié (documents_data), distinct de uploads_data (photos
// publiques des pages vitrine) qui lui reste public.
export const DOSSIER_DOCUMENTS = path.join(
  process.cwd(),
  "stockage",
  "documents",
);

// D5 : MinIO (S3 compatible, open-source) par client, en remplacement du
// volume Docker local. Un déploiement existant sans MINIO_ENDPOINT défini
// continue de fonctionner sur le volume local (migration additive, non
// bloquante) ; un nouveau déploiement est provisionné avec MinIO d'emblée
// (cf. docker-compose.yml, scripts/provisionner-client.sh).
function minioConfigure(): boolean {
  return Boolean(process.env.MINIO_ENDPOINT);
}

let clientMinio: ClientMinio | null = null;
function obtenirClientMinio(): ClientMinio {
  if (!clientMinio) {
    clientMinio = new ClientMinio({
      endPoint: process.env.MINIO_ENDPOINT!,
      port: process.env.MINIO_PORT ? Number(process.env.MINIO_PORT) : 9000,
      useSSL: process.env.MINIO_USE_SSL === "true",
      accessKey: process.env.MINIO_ACCESS_KEY ?? "",
      secretKey: process.env.MINIO_SECRET_KEY ?? "",
    });
  }
  return clientMinio;
}

function nomBucket(): string {
  return process.env.MINIO_BUCKET_DOCUMENTS ?? "documents";
}

async function assurerBucket(): Promise<void> {
  const client = obtenirClientMinio();
  const bucket = nomBucket();
  if (!(await client.bucketExists(bucket).catch(() => false))) {
    await client.makeBucket(bucket);
  }
}

// Écrit un document sur le backend configuré (MinIO si MINIO_ENDPOINT est
// défini, sinon le volume local). `cheminFichier` est le même identifiant
// stocké en base (documents.cheminFichier) quel que soit le backend : un
// nom de fichier généré côté serveur (uuid + extension), jamais le nom
// envoyé par le client.
export async function ecrireDocument(
  cheminFichier: string,
  contenu: Buffer,
): Promise<void> {
  if (minioConfigure()) {
    await assurerBucket();
    await obtenirClientMinio().putObject(nomBucket(), cheminFichier, contenu);
    return;
  }
  await mkdir(DOSSIER_DOCUMENTS, { recursive: true });
  await writeFile(path.join(DOSSIER_DOCUMENTS, cheminFichier), contenu);
}

export async function lireDocument(cheminFichier: string): Promise<Buffer> {
  if (minioConfigure()) {
    const client = obtenirClientMinio();
    const flux = await client.getObject(nomBucket(), cheminFichier);
    const morceaux: Buffer[] = [];
    for await (const morceau of flux) {
      morceaux.push(morceau as Buffer);
    }
    return Buffer.concat(morceaux);
  }
  return readFile(path.join(DOSSIER_DOCUMENTS, cheminFichier));
}

// Utilisé uniquement pour nettoyer un fichier orphelin (ex. webhook de
// signature électronique dont la mise à jour en base échoue après l'écrit).
export async function supprimerDocument(cheminFichier: string): Promise<void> {
  if (minioConfigure()) {
    await obtenirClientMinio()
      .removeObject(nomBucket(), cheminFichier)
      .catch(() => {});
    return;
  }
  await unlink(path.join(DOSSIER_DOCUMENTS, cheminFichier)).catch(() => {});
}

export const EXTENSIONS_PAR_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

// Taille maximale par fichier (Mo), par palier : PLAFOND_DOCUMENTS_MO
// injecté au conteneur à l'installation (cf. scripts/provisionner-client.sh).
// Valeur par défaut conservatrice si absent (développement, ou palier non
// encore configuré).
export function tailleMaxOctets(): number {
  const valeur = process.env.PLAFOND_DOCUMENTS_MO;
  const mo = valeur ? Number(valeur) : 10;
  return mo * 1024 * 1024;
}

// Nombre maximal de documents actifs, par palier : PLAFOND_DOCUMENTS_NOMBRE,
// absent = illimité (Pro/Custom).
export function plafondNombreDocuments(): number | null {
  const valeur = process.env.PLAFOND_DOCUMENTS_NOMBRE;
  return valeur ? Number(valeur) : null;
}
