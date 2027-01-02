import { traiterLivraisonsWebhook } from "../lib/webhooks";

// Dispatching periodique des webhooks sortants (Phase 1, P1.11), planifie
// chaque minute dans la cible Dockerfile "cron". Traite directement la file
// en base (pas de requete HTTP ni de secret partage necessaire).
async function dispatcher() {
  const resultat = await traiterLivraisonsWebhook();
  console.log(`[webhooks] ${JSON.stringify(resultat)}`);
}

dispatcher()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
