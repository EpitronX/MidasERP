"use client";

import { useInfiniteQuery, type QueryKey } from "@tanstack/react-query";

export interface PageCurseur<T> {
  items: T[];
  curseurSuivant: string | null;
}

// Hook générique pour les listes à fort volume paginées par curseur côté
// serveur (voir src/lib/pagination-curseur.ts côté API). urlBase peut déjà
// porter des paramètres de filtre (ex. "/api/evenements?archives=1") : le
// curseur s'ajoute à la suite.
export function useListeCurseur<T>(cle: QueryKey, urlBase: string) {
  return useInfiniteQuery<PageCurseur<T>>({
    queryKey: cle,
    queryFn: async ({ pageParam }) => {
      const separateur = urlBase.includes("?") ? "&" : "?";
      const url = pageParam
        ? `${urlBase}${separateur}curseur=${encodeURIComponent(pageParam as string)}`
        : urlBase;
      const reponse = await fetch(url);
      if (!reponse.ok) {
        throw new Error("Impossible de charger la liste.");
      }
      return (await reponse.json()) as PageCurseur<T>;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (dernierePage) => dernierePage.curseurSuivant,
  });
}
