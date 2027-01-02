"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function Erreur({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main>
      <h1>Une erreur est survenue</h1>
      <p>
        L&apos;équipe MIDAS a été informée. Vous pouvez réessayer.
      </p>
      <button type="button" onClick={() => reset()}>
        Réessayer
      </button>
    </main>
  );
}
