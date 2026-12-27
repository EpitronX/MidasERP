"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Un seul QueryClient par session de navigateur (useState plutôt qu'un
// singleton de module, pour ne pas partager le cache entre deux requêtes
// serveur lors du rendu SSR de la première page). staleTime court : les
// données listées ici changent souvent (saisie en cours par l'équipe), donc
// pas d'intérêt à les considérer "fraîches" longtemps, seulement à éviter
// une re-requête en double sur un aller-retour rapide entre deux pages.
export default function FournisseurRequetes({
  children,
}: {
  children: React.ReactNode;
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
