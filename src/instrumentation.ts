import type { Instrumentation } from "next";
import { enregistrerErreurServeur } from "@/lib/erreurs";

// Capture globale des erreurs serveur (route handlers, server components,
// server actions) : voir suivi d'erreurs applicatif dans
// src/db/schema-metier.ts (erreursApplication) et src/lib/erreurs.ts.
// N'applique aucun filtre par environnement de runtime : ce conteneur
// n'exécute que du Node.js (aucune route en Edge runtime ici).
export const onRequestError: Instrumentation.onRequestError = async (
  erreur,
  requete,
) => {
  await enregistrerErreurServeur(erreur, requete);
};
