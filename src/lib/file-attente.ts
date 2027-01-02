import { PgBoss } from "pg-boss";

// File d'attente pour les traitements lourds (webhooks entrants coûteux,
// futurs envois d'e-mails en masse et génération de PDF) : pg-boss plutôt
// que BullMQ, pour ne pas ajouter Redis comme dépendance d'infra en plus de
// Postgres, déjà présent sur chaque déploiement client. Permet de faire
// tourner le traitement (process "worker", cf. src/scripts/worker.ts)
// indépendamment du serveur web, et de le scaler séparément.
let instance: PgBoss | undefined;
let demarrage: Promise<PgBoss> | undefined;

function urlBase(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL n'est pas défini");
  }
  return url;
}

export async function fileAttente(): Promise<PgBoss> {
  if (instance) return instance;
  if (!demarrage) {
    demarrage = (async () => {
      const boss = new PgBoss({ connectionString: urlBase() });
      boss.on("error", (erreur: Error) => {
        console.error("Erreur pg-boss :", erreur);
      });
      await boss.start();
      instance = boss;
      return boss;
    })();
  }
  return demarrage;
}

// Types de tâches connus, pour éviter les fautes de frappe entre l'endroit
// qui publie et celui qui traite. Ajouter ici toute nouvelle tâche lourde
// avant de l'utiliser (prochaine candidate : génération des PDF
// Factur-X/Cerfa, ou envoi d'e-mails en masse).
export const TACHES = {
  TRAITER_WEBHOOK_UNIVERSIGN: "traiter-webhook-universign",
} as const;

export type NomTache = (typeof TACHES)[keyof typeof TACHES];

export async function publier<T extends object>(
  tache: NomTache,
  donnees: T,
): Promise<string | null> {
  const boss = await fileAttente();
  return boss.send(tache, donnees);
}
