"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

// Complète la limite d'erreur de rendu existante
// (src/components/suivi-erreurs-client.tsx), qui ne couvre pas une erreur
// dans la mise en page racine elle-même (seul global-error.tsx le peut,
// voir la documentation Next.js App Router). Additif : le suivi maison
// (table erreursApplication) reste la référence consultée par l'équipe
// MIDAS dans /erreurs ; Sentry (GlitchTip) reçoit la même erreur en plus,
// pour la corrélation avec les traces de performance et OpenReplay.
export default function ErreurGlobale({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="fr">
      <body>
        <main>
          <h1>Une erreur est survenue</h1>
          <p>
            L&apos;équipe MIDAS a été informée. Rechargez la page pour
            continuer.
          </p>
        </main>
      </body>
    </html>
  );
}
