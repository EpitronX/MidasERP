import * as Sentry from "@sentry/nextjs";
import { lireTauxEchantillonnageTraces, sanitizerEventSentry } from "@/lib/sentry-sanitize";

// Observabilité technique (GlitchTip auto-hébergé, compatible SDK Sentry —
// voir README "Observabilité"). Additif au suivi d'erreurs maison
// (src/components/suivi-erreurs-client.tsx) : capture en plus les traces de
// performance (navigation, appels API) pour corréler lenteurs front/back
// avec les erreurs.
// Sans NEXT_PUBLIC_SENTRY_DSN défini, Sentry.init() reste un no-op.
//
// Pas de Session Replay ici : le rejeu de session est déjà couvert côté
// UX par OpenReplay (autre chantier), pour éviter un double enregistrement
// et un double stockage de données utilisateur.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
  // RGPD (D12, V-COMP P1-2) : taux par défaut abaissé à 0.1 (10 %) pour
  // minimiser les données de performance collectées. Surchargable par env.
  tracesSampleRate: lireTauxEchantillonnageTraces(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE),
  // RGPD (D12 et consignes projet) : par défaut, ce SDK ne joint ni IP ni
  // cookies aux événements (aucune option sendDefaultPii à activer).
  // Scrubbing applicatif (défense en profondeur) : masque PII dans les
  // événements/transactions avant envoi (emails, téléphones, query strings).
  beforeSend(event) {
    return sanitizerEventSentry(event);
  },
  beforeSendTransaction(event) {
    return sanitizerEventSentry(event);
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

// Corrélation avec OpenReplay (autre chantier) : couplage volontairement
// lâche, par événement DOM plutôt que par import direct du tracker, pour
// que ce fichier n'ait pas à connaître son code. Le chantier OpenReplay
// doit, une fois sa session démarrée (tracker.start().then(...)), déclencher :
//
//   window.dispatchEvent(new CustomEvent("midas:openreplay-session-pret", {
//     detail: { sessionId: tracker.getSessionID(), sessionURL: tracker.getSessionURL() },
//   }));
//
// Voir https://docs.openreplay.com/en/integrations/sentry pour le sens
// inverse (afficher les erreurs Sentry dans une session OpenReplay).
if (typeof window !== "undefined") {
  window.addEventListener(
    "midas:openreplay-session-pret",
    (evenement) => {
      const detail = (evenement as CustomEvent<{ sessionId?: string; sessionURL?: string }>).detail;
      if (detail?.sessionId) {
        Sentry.setTag("openReplaySession.id", detail.sessionId);
      }
      if (detail?.sessionURL) {
        Sentry.setTag("openReplaySessionURL", detail.sessionURL);
      }
    },
  );
}
