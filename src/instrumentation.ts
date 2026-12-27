import type { Instrumentation } from "next";
import { verifierEnvAuDemarrage } from "@/lib/env";
import { enregistrerErreurServeur } from "@/lib/erreurs";

// Initialise le SDK Sentry côté serveur (GlitchTip auto-hébergé, voir
// README "Observabilité") uniquement en runtime Node.js : ce conteneur
// n'exécute que du Node.js (aucune route en Edge runtime ici), mais la
// garde reste la pratique recommandée par le SDK.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    verifierEnvAuDemarrage();
    await import("./sentry.server.config");
  }
}

// Capture globale des erreurs serveur (route handlers, server components,
// server actions) : voir suivi d'erreurs applicatif dans
// src/db/schema-metier.ts (erreursApplication) et src/lib/erreurs.ts.
// Additif : alimente aussi Sentry (GlitchTip) en parallèle du suivi maison,
// pour la corrélation avec les traces de performance et OpenReplay. Un
// échec de l'un des deux suivis ne doit jamais empêcher l'autre.
export const onRequestError: Instrumentation.onRequestError = async (erreur, requete, contexte) => {
  const { captureRequestError } = await import("@sentry/nextjs");

  await Promise.allSettled([
    enregistrerErreurServeur(erreur, requete),
    Promise.resolve(captureRequestError(erreur, requete, contexte)),
  ]);
};
