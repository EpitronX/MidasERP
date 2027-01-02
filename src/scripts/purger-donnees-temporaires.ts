import { promises as fs } from "fs";
import { createRequire } from "module";
import path from "path";
import { lt } from "drizzle-orm";
import { db } from "../db";
import { documents, erreursApplication, webhooksStripeTraites } from "../db/schema-metier";

// require plutôt qu'un import statique : la dépendance "@aws-sdk/client-s3"
// n'est ajoutée au projet (package.json) que par le fil "Préparer l'ERP
// pour la mise en marché", voir purgerOrphelinsStockage ci-dessous.
const require = createRequire(import.meta.url);

// Tâche CRON hebdomadaire d'hygiène serveur / FinOps : purge les exports
// temporaires, les fichiers orphelins du stockage des documents (local ou
// MinIO selon la configuration) et les logs techniques expirés. Chaque
// volet est indépendant : un volet pas encore pertinent pour ce
// déploiement (ex. MinIO pas encore configuré) se signale et ne bloque pas
// les autres. Aucune suppression de donnée métier : seulement des fichiers
// et journaux techniques, remplaçables, au-delà de leur durée de
// rétention.
//
// Usage : DATABASE_URL=... npm run hygiene:purger
//
// Durées de rétention personnalisables par variable d'environnement
// (en heures, ou en jours pour les webhooks), valeurs par défaut ci-dessous
// (voir la Demande de MAJ v1, point FinOps ; V-COMP P1-3 RGPD).
//
// Tableau de rétention (réel, code) :
// - erreurs_application          : PURGE_LOGS_HEURES (défaut 2160 h = 90 j) -> purge automatique
// - exports temporaires (FS)     : PURGE_EXPORTS_HEURES (défaut 24 h)       -> purge automatique
// - orphelins MinIO (documents)  : PURGE_ORPHELINS_HEURES (défaut 720 h = 30 j) -> purge auto si MinIO configuré
// - webhooks_stripe_traites      : PURGE_WEBHOOKS_JOURS (défaut 180 j)      -> purge automatique (lignes entières, idempotence expirée)
// - audit_log                    : AUCUNE purge automatique (immutabilité volontaire + portée comptable/légale ; décision opérateur)
// - demandes_amelioration        : AUCUNE purge automatique (feedback utilisateur ; décision opérateur / backlog)
const RETENTION_EXPORTS_HEURES = heuresEnv("PURGE_EXPORTS_HEURES", 24);
const RETENTION_ORPHELINS_HEURES = heuresEnv("PURGE_ORPHELINS_HEURES", 30 * 24);
const RETENTION_LOGS_HEURES = heuresEnv("PURGE_LOGS_HEURES", 90 * 24);
const RETENTION_WEBHOOKS_JOURS = joursEnv("PURGE_WEBHOOKS_JOURS", 180);

function heuresEnv(nomVariable: string, defautHeures: number): number {
  const valeur = process.env[nomVariable];
  return valeur ? Number(valeur) : defautHeures;
}

function joursEnv(nomVariable: string, defautJours: number): number {
  const valeur = process.env[nomVariable];
  return valeur ? Number(valeur) : defautJours;
}

function seuil(retentionHeures: number): Date {
  return new Date(Date.now() - retentionHeures * 60 * 60 * 1000);
}

function seuilJours(retentionJours: number): Date {
  return new Date(Date.now() - retentionJours * 24 * 60 * 60 * 1000);
}

// Convention pour toute future fonctionnalité d'export (CSV, FEC, PDF en
// masse...) : écrire le fichier généré ici plutôt que de le streamer
// directement au client, quand un lien de téléchargement différé est
// nécessaire. Ce dossier n'existe pas encore tant qu'aucune fonctionnalité
// ne l'utilise : son absence n'est pas une erreur.
export const DOSSIER_EXPORTS_TEMPORAIRES = path.join(
  process.cwd(),
  "stockage",
  "exports-temporaires",
);

async function purgerExportsTemporaires() {
  let fichiers: string[];
  try {
    fichiers = await fs.readdir(DOSSIER_EXPORTS_TEMPORAIRES);
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === "ENOENT") {
      console.log("Exports temporaires : dossier absent, rien à purger.");
      return;
    }
    throw erreur;
  }

  const seuilExpiration = seuil(RETENTION_EXPORTS_HEURES);
  let supprimes = 0;
  for (const fichier of fichiers) {
    const cheminComplet = path.join(DOSSIER_EXPORTS_TEMPORAIRES, fichier);
    const info = await fs.stat(cheminComplet);
    if (info.mtime < seuilExpiration) {
      await fs.unlink(cheminComplet);
      supprimes += 1;
    }
  }
  console.log(
    `Exports temporaires : ${supprimes} fichier(s) supprimé(s) (plus de ${RETENTION_EXPORTS_HEURES}h).`,
  );
}

// Détection des objets MinIO non référencés par aucun document (voir
// documents.cheminFichier, qui sert de clé objet quand MINIO_ENDPOINT est
// défini, fil "Préparer l'ERP pour la mise en marché" : bucket
// MINIO_BUCKET_DOCUMENTS, client @aws-sdk/client-s3 — même protocole S3,
// que MinIO implémente). Chargé dynamiquement : cette dépendance n'est
// ajoutée au projet (package.json) que par ce fil ; ce volet se neutralise
// proprement tant qu'elle n'est pas encore fusionnée sur main, plutôt que
// de faire échouer toute la purge.
type ObjetStockage = { nom: string; dateModif: Date };

async function purgerOrphelinsStockage() {
  const endpoint = process.env.MINIO_ENDPOINT;
  if (!endpoint) {
    console.log(
      "Fichiers orphelins : MINIO_ENDPOINT non défini (stockage local ou MinIO pas encore configuré), purge ignorée.",
    );
    return;
  }

  // Type du module @aws-sdk/client-s3 non résolu avant la fusion de sa dépendance.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let s3Module: any;
  try {
    s3Module = require("@aws-sdk/client-s3");
  } catch {
    console.log(
      'Fichiers orphelins : le paquet "@aws-sdk/client-s3" n\'est pas installé, purge ignorée.',
    );
    return;
  }
  const { S3Client, ListObjectsV2Command, DeleteObjectCommand } = s3Module;

  const bucket = process.env.MINIO_BUCKET_DOCUMENTS || "documents";
  // Même convention que src/lib/documents-stockage.ts (fil "mise en
  // marché") : protocole selon MINIO_USE_SSL, port MINIO_PORT (défaut
  // 9000). region sans effet réel pour MinIO, seulement requise par le SDK.
  const protocole = process.env.MINIO_USE_SSL === "true" ? "https" : "http";
  const port = process.env.MINIO_PORT || "9000";
  const client = new S3Client({
    endpoint: `${protocole}://${endpoint}:${port}`,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.MINIO_ACCESS_KEY ?? "",
      secretAccessKey: process.env.MINIO_SECRET_KEY ?? "",
    },
  });

  // Tous les documents, y compris ceux retirés logiquement (retireLe
  // renseigné) : le fichier reste légitime sur le stockage tant que le
  // retrait n'est que logique, ce n'est pas un orphelin.
  const referencies = new Set(
    (await db.select({ chemin: documents.cheminFichier }).from(documents)).map(
      (d) => d.chemin,
    ),
  );

  const objets: ObjetStockage[] = [];
  try {
    let continuationToken: string | undefined;
    do {
      const page = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          ContinuationToken: continuationToken,
        }),
      );
      for (const objet of page.Contents ?? []) {
        if (objet.Key && objet.LastModified) {
          objets.push({ nom: objet.Key, dateModif: objet.LastModified });
        }
      }
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);
  } catch (erreur) {
    console.log(
      `Fichiers orphelins : bucket "${bucket}" inaccessible (${(erreur as Error).message}), purge ignorée.`,
    );
    return;
  }

  const seuilExpiration = seuil(RETENTION_ORPHELINS_HEURES);
  let supprimes = 0;
  for (const objet of objets) {
    if (!referencies.has(objet.nom) && objet.dateModif < seuilExpiration) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objet.nom }));
      supprimes += 1;
    }
  }
  console.log(
    `Fichiers orphelins : ${supprimes} objet(s) supprimé(s) du bucket "${bucket}" (non référencés, plus de ${RETENTION_ORPHELINS_HEURES}h).`,
  );
}

// Logs techniques (erreurs applicatives, src/lib/autorisation.ts/erreursApplication).
// N'inclut jamais audit_log (fil "fondations critiques") : ce journal est
// immuable par contrainte base de données (obligation légale de
// traçabilité), jamais purgé par ce script.
async function purgerLogsExpires() {
  const supprimes = await db
    .delete(erreursApplication)
    .where(lt(erreursApplication.horodatage, seuil(RETENTION_LOGS_HEURES)))
    .returning({ id: erreursApplication.id });
  console.log(
    `Logs techniques : ${supprimes.length} entrée(s) d'erreurs_application supprimée(s) (plus de ${RETENTION_LOGS_HEURES}h).`,
  );
}

// Webhooks Stripe traités (idempotence). On supprime les lignes entières au-delà
// de la rétention : l'idempotence long terme n'a plus d'objet. La colonne de date
// utilisée est `traite_le` (schéma : src/db/schema-metier.ts, webhooks_stripe_traites).
// On ne purge NI audit_log (immuable, décision opérateur) NI demandes_amelioration.
async function purgerWebhooksStripeTraites() {
  const supprimes = await db
    .delete(webhooksStripeTraites)
    .where(lt(webhooksStripeTraites.traiteLe, seuilJours(RETENTION_WEBHOOKS_JOURS)))
    .returning({ eventId: webhooksStripeTraites.eventId });
  console.log(
    `Webhooks Stripe : ${supprimes.length} ligne(s) webhooks_stripe_traites supprimée(s) (plus de ${RETENTION_WEBHOOKS_JOURS}j).`,
  );
}

async function main() {
  await purgerExportsTemporaires();
  await purgerOrphelinsStockage();
  await purgerLogsExpires();
  await purgerWebhooksStripeTraites();
}

main()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
