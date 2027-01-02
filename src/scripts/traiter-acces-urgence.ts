// Exécuté chaque heure par cron (voir Dockerfile, cible "cron") : active
// toute demande d'accès d'urgence dont le délai de carence est passé sans
// opposition du titulaire, et referme tout accès délégué dont la durée
// maximale (30 jours) est dépassée.
import { traiterDemandesAccesUrgence } from "../lib/acces-urgence";

traiterDemandesAccesUrgence()
  .then(({ activees, expirees }) => {
    if (activees || expirees) {
      console.log(
        `[acces-urgence] ${activees} demande(s) activée(s), ${expirees} accès expiré(s).`,
      );
    }
    process.exit(0);
  })
  .catch((erreur) => {
    console.error("[acces-urgence] échec du traitement", erreur);
    process.exit(1);
  });
