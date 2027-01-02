import { fileAttente, TACHES } from "@/lib/file-attente";
import { traiterWebhookUniversign } from "@/lib/traiter-webhook-universign";

// Processus worker : exécute les tâches lourdes publiées via pg-boss
// (src/lib/file-attente.ts), dans un conteneur séparé du serveur web
// (cible Docker "worker", cf. Dockerfile et docker-compose.yml). Peut être
// répliqué indépendamment du serveur web si le volume de traitement
// l'exige, sans toucher au nombre de répliques web.
async function demarrer() {
  const boss = await fileAttente();

  await boss.work<{ transactionId: string }>(
    TACHES.TRAITER_WEBHOOK_UNIVERSIGN,
    async (taches: { data: { transactionId: string } }[]) => {
      for (const tache of taches) {
        await traiterWebhookUniversign(tache.data.transactionId);
      }
    },
  );

  console.log("Worker démarré, en attente de tâches.");
}

demarrer().catch((erreur) => {
  console.error("Échec du démarrage du worker :", erreur);
  process.exit(1);
});
