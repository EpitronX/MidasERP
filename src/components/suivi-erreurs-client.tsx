"use client";

import { Component, useEffect, type ReactNode } from "react";

// Capture des erreurs côté client (rendu React + JS global), avec le même
// contexte que côté serveur (voir src/lib/erreurs.ts, src/instrumentation.ts).
// Signalement en best effort : un échec de signalement ne doit jamais
// bloquer l'utilisateur ni remonter d'erreur supplémentaire.
function signaler(message: string, pile: string | null) {
  try {
    fetch("/api/erreurs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        pile,
        route: window.location.pathname,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Best effort : jamais d'exception ici.
  }
}

function EcouteurErreursGlobales() {
  useEffect(() => {
    function surErreur(evenement: ErrorEvent) {
      signaler(evenement.message, evenement.error?.stack ?? null);
    }

    function surRejetNonGere(evenement: PromiseRejectionEvent) {
      const raison: unknown = evenement.reason;
      const message = raison instanceof Error ? raison.message : String(raison);
      const pile = raison instanceof Error ? (raison.stack ?? null) : null;
      signaler(message, pile);
    }

    window.addEventListener("error", surErreur);
    window.addEventListener("unhandledrejection", surRejetNonGere);
    return () => {
      window.removeEventListener("error", surErreur);
      window.removeEventListener("unhandledrejection", surRejetNonGere);
    };
  }, []);

  return null;
}

type EtatLimiteErreur = { aEchoue: boolean };

class LimiteErreurRendu extends Component<
  { children: ReactNode },
  EtatLimiteErreur
> {
  state: EtatLimiteErreur = { aEchoue: false };

  static getDerivedStateFromError() {
    return { aEchoue: true };
  }

  componentDidCatch(erreur: Error) {
    signaler(erreur.message, erreur.stack ?? null);
  }

  render() {
    if (this.state.aEchoue) {
      return (
        <main>
          <h1>Une erreur est survenue</h1>
          <p>
            L&apos;équipe MIDAS a été informée. Rechargez la page pour
            continuer.
          </p>
        </main>
      );
    }
    return this.props.children;
  }
}

export default function SuiviErreursClient({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <LimiteErreurRendu>
      <EcouteurErreursGlobales />
      {children}
    </LimiteErreurRendu>
  );
}
