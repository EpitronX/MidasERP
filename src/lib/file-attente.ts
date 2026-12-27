// File d'attente résiliente, partagée par plusieurs chantiers (résilience
// production : mode dégradé Brevo/Universign/export ; briques métiers
// avancées : moteur d'approbation par seuil ; export global asynchrone).
//
// Techno : pg-boss (file de jobs stockée dans Postgres, licence MIT,
// https://github.com/timgit/pg-boss), choisie plutôt que Redis+BullMQ pour
// ne pas ajouter un conteneur supplémentaire par client (l'architecture
// actuelle est un conteneur + une base Postgres par association, voir
// scripts/provisionner-client.sh).
//
// pg-boss gère lui-même son schéma (schéma Postgres "pgboss", table
// "pgboss.job") au démarrage : aucune migration Drizzle nécessaire, juste
// les droits CREATE SCHEMA sur la base (déjà le cas, l'utilisateur
// applicatif est propriétaire de la base cliente).
//
// Convention de nommage des tâches : "<domaine>.<action>", par exemple
// "resilience.email_brevo", "resilience.pdf_universign",
// "metier.approbation_seuil", "metier.export_global". Chaque domaine
// enregistre son propre traitement dans src/workers/index.ts (le point
// d'entrée du conteneur "worker" de docker-compose) via `surTache`.
import { PgBoss, type Job } from "pg-boss";

let instance: PgBoss | null = null;
let demarrage: Promise<PgBoss> | null = null;

function url(): string {
  const valeur = process.env.DATABASE_URL;
  if (!valeur) {
    throw new Error("DATABASE_URL n'est pas configuré");
  }
  return valeur;
}

// Démarre (ou réutilise) l'unique instance pg-boss du conteneur. Appelé à
// la fois par l'application web (pour planifier des tâches) et par le
// conteneur worker (pour les traiter) : chacun a son propre processus,
// donc sa propre instance, mais tous deux pointent vers le même schéma
// "pgboss" de la base du client.
export async function demarrerFileAttente(): Promise<PgBoss> {
  if (instance) return instance;
  if (!demarrage) {
    const boss = new PgBoss({ connectionString: url() });
    boss.on("error", (erreur: Error) => {
      console.error("[file-attente] erreur pg-boss :", erreur);
    });
    demarrage = boss.start().then(() => {
      instance = boss;
      return boss;
    });
  }
  return demarrage;
}

export interface OptionsTache {
  // Délai avant la première tentative (secondes). Utile pour un mode
  // dégradé : on retente dans quelques minutes plutôt qu'immédiatement.
  delaiSecondes?: number;
  // Nombre de tentatives avant abandon définitif (la tâche reste alors
  // visible comme "failed" dans pgboss.job, jamais supprimée).
  tentativesMax?: number;
}

/**
 * Enregistre une tâche à traiter en différé par le worker. Ne bloque
 * jamais l'utilisateur : en cas d'indisponibilité du service tiers visé,
 * c'est ce mécanisme qui permet de répondre immédiatement ("votre demande
 * est prise en compte, elle sera traitée sous peu") plutôt que d'attendre
 * ou d'échouer la requête de l'utilisateur.
 */
export async function planifierTache<T extends object>(
  nomTache: string,
  donnees: T,
  options: OptionsTache = {},
): Promise<string | null> {
  const boss = await demarrerFileAttente();
  return boss.send(nomTache, donnees, {
    startAfter: options.delaiSecondes,
    retryLimit: options.tentativesMax ?? 5,
    retryBackoff: true,
    retryDelay: 30,
  });
}

// Utilisé uniquement par le worker (src/workers/index.ts) pour enregistrer
// le traitement d'un type de tâche.
export async function surTache<T extends object>(
  nomTache: string,
  gestionnaire: (donnees: T) => Promise<void>,
  concurrence = 5,
): Promise<void> {
  const boss = await demarrerFileAttente();
  await boss.work<T>(
    nomTache,
    { batchSize: concurrence },
    async (jobs: Job<T>[]) => {
      for (const job of jobs) {
        await gestionnaire(job.data);
      }
    },
  );
}
