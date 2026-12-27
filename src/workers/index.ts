// Point d'entrée du conteneur "worker" (docker-compose.yml) : traite les
// tâches de la file d'attente partagée pg-boss (src/lib/file-attente.ts).
// Processus longue durée, un par conteneur client (même modèle que le
// conteneur "cron" existant, mais piloté par événements plutôt que par
// horaire).
//
// Chaque chantier qui a besoin de traiter des tâches en différé enregistre
// ici son propre type de tâche via `surTache`, par exemple :
//   surTache("metier.approbation_seuil", traiterApprobationSeuil);
//   surTache("metier.export_global", traiterExportGlobal);
import { surTache } from "@/lib/file-attente";
import {
  NOM_TACHE_APPEL_DIFFERE,
  traiterAppelDiffere,
} from "@/lib/resilience/appel-resilient";
import {
  NOM_TACHE_ENVOI_FACTURE,
  NOM_TACHE_RELANCE_IMPAYEE,
  traiterEnvoiFacture,
  traiterRelanceImpayee,
} from "@/lib/taches-metier";

async function demarrer() {
  await surTache(NOM_TACHE_APPEL_DIFFERE, traiterAppelDiffere);
  await surTache(NOM_TACHE_ENVOI_FACTURE, traiterEnvoiFacture);
  await surTache(NOM_TACHE_RELANCE_IMPAYEE, traiterRelanceImpayee);
  console.log("[worker] prêt, en écoute sur la file d'attente pg-boss.");
}

demarrer().catch((erreur) => {
  console.error("[worker] échec du démarrage :", erreur);
  process.exit(1);
});
