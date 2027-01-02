import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

// Stockage objet (MinIO en développement/auto-hébergé, S3-compatible en
// général) : remplace les volumes Docker locaux pour les photos de pages
// publiques et les documents GED, afin que plusieurs répliques du même
// client partagent les mêmes fichiers. Client officiel @aws-sdk/client-s3
// (pas le paquet npm "minio", écarté ailleurs dans le projet suite à un
// échec d'audit de sécurité) : il parle couramment le protocole S3 utilisé
// par MinIO.
export type SeauObjet = "public" | "documents";

let instance: S3Client | undefined;

function client(): S3Client {
  if (!instance) {
    const endpoint = process.env.S3_ENDPOINT;
    const region = process.env.S3_REGION || "us-east-1";
    const accessKeyId = process.env.S3_ACCESS_KEY_ID;
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
    if (!endpoint || !accessKeyId || !secretAccessKey) {
      throw new Error(
        "S3_ENDPOINT, S3_ACCESS_KEY_ID et S3_SECRET_ACCESS_KEY doivent être définis",
      );
    }
    instance = new S3Client({
      endpoint,
      region,
      forcePathStyle: true, // requis par MinIO (pas de sous-domaine par bucket)
      credentials: { accessKeyId, secretAccessKey },
    });
  }
  return instance;
}

function nomSeau(seau: SeauObjet): string {
  const variable = seau === "public" ? "S3_BUCKET_PUBLIC" : "S3_BUCKET_DOCUMENTS";
  const valeur = process.env[variable];
  if (!valeur) {
    throw new Error(`${variable} n'est pas défini`);
  }
  return valeur;
}

export async function enregistrerObjet(
  seau: SeauObjet,
  cle: string,
  contenu: Buffer,
  typeMime: string,
): Promise<void> {
  await client().send(
    new PutObjectCommand({
      Bucket: nomSeau(seau),
      Key: cle,
      Body: contenu,
      ContentType: typeMime,
    }),
  );
}

export async function lireObjet(
  seau: SeauObjet,
  cle: string,
): Promise<{ contenu: Buffer; typeMime: string } | null> {
  try {
    const reponse = await client().send(
      new GetObjectCommand({ Bucket: nomSeau(seau), Key: cle }),
    );
    const octets = await reponse.Body?.transformToByteArray();
    if (!octets) return null;
    return {
      contenu: Buffer.from(octets),
      typeMime: reponse.ContentType || "application/octet-stream",
    };
  } catch (erreur) {
    const code = (erreur as { name?: string })?.name;
    if (code === "NoSuchKey" || code === "NotFound") {
      return null;
    }
    throw erreur;
  }
}

export async function supprimerObjet(seau: SeauObjet, cle: string): Promise<void> {
  await client().send(new DeleteObjectCommand({ Bucket: nomSeau(seau), Key: cle }));
}
