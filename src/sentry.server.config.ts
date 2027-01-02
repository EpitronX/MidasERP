import * as Sentry from "@sentry/nextjs";

// Observabilité technique (GlitchTip auto-hébergé, compatible SDK Sentry —
// voir README "Observabilité"). Additif au suivi d'erreurs maison
// (src/lib/erreurs.ts, table erreursApplication) : capture en plus les
// traces de performance (latence API) pour corréler lenteurs et erreurs
// avec les frictions utilisateur remontées par OpenReplay.
// Sans SENTRY_DSN défini, Sentry.init() reste un no-op : ce fichier est
// sans effet tant que l'observabilité n'a pas été déployée pour ce client.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
  release: process.env.SENTRY_RELEASE,
  tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "1.0"),
  // RGPD (D12 et consignes projet) : par défaut, ce SDK ne joint ni IP, ni
  // en-têtes, ni cookies aux évènements (aucune option sendDefaultPii à
  // activer). Le suivi d'erreurs maison applique déjà le même principe.
});
