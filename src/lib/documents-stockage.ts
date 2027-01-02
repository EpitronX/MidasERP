import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";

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
//
// Client AWS SDK v3 (@aws-sdk/client-s3) plutôt que le SDK officiel `minio` :
// ce dernier tire des dépendances transitives (query-string/decode-uri-
// component, stream-json) avec des failles hautes non corrigées côté
// éditeur amont. @aws-sdk/client-s3 parle le même protocole S3, que MinIO
// implémente, sans cette dette.
function minioConfigure(): boolean {
  return Boolean(process.env.MINIO_ENDPOINT);
}

let clientS3: S3Client | null = null;
function obtenirClientS3(): S3Client {
  if (!clientS3) {
    const port = process.env.MINIO_PORT ?? "9000";
    const protocole = process.env.MINIO_USE_SSL === "true" ? "https" : "http";
    clientS3 = new S3Client({
      endpoint: `${protocole}://${process.env.MINIO_ENDPOINT}:${port}`,
      region: "us-east-1", // Sans signification pour MinIO, requis par le SDK.
      forcePathStyle: true, // Requis par MinIO (pas de sous-domaine par bucket).
      credentials: {
        accessKeyId: process.env.MINIO_ACCESS_KEY ?? "",
        secretAccessKey: process.env.MINIO_SECRET_KEY ?? "",
      },
    });
  }
  return clientS3;
}

function nomBucket(): string {
  return process.env.MINIO_BUCKET_DOCUMENTS ?? "documents";
}

async function assurerBucket(): Promise<void> {
  const client = obtenirClientS3();
  const bucket = nomBucket();
  const existe = await client
    .send(new HeadBucketCommand({ Bucket: bucket }))
    .then(() => true)
    .catch(() => false);
  if (!existe) {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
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
    await obtenirClientS3().send(
      new PutObjectCommand({
        Bucket: nomBucket(),
        Key: cheminFichier,
        Body: contenu,
      }),
    );
    return;
  }
  await mkdir(DOSSIER_DOCUMENTS, { recursive: true });
  await writeFile(path.join(DOSSIER_DOCUMENTS, cheminFichier), contenu);
}

export async function lireDocument(cheminFichier: string): Promise<Buffer> {
  if (minioConfigure()) {
    const reponse = await obtenirClientS3().send(
      new GetObjectCommand({ Bucket: nomBucket(), Key: cheminFichier }),
    );
    const octets = await reponse.Body!.transformToByteArray();
    return Buffer.from(octets);
  }
  return readFile(path.join(DOSSIER_DOCUMENTS, cheminFichier));
}

// Utilisé uniquement pour nettoyer un fichier orphelin (ex. webhook de
// signature électronique dont la mise à jour en base échoue après l'écrit).
export async function supprimerDocument(cheminFichier: string): Promise<void> {
  if (minioConfigure()) {
    await obtenirClientS3()
      .send(
        new DeleteObjectCommand({ Bucket: nomBucket(), Key: cheminFichier }),
      )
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

// Taille maximale par fichier (Mo), par palier : PLAFOND_DOCUMENTS_MO,
// transmise au conteneur par le bloc `environment` de docker-compose.yml et
// docker-compose.prod.yml (variable exportée par scripts/provisionner-client.sh).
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
