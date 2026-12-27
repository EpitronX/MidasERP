"use client";

import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { PageCurseur } from "./use-liste-curseur";

interface DonneesInfinite<T> {
  pages: PageCurseur<T>[];
  pageParams: unknown[];
}

// Mutation de création avec mise à jour optimiste : la ligne apparaît dans
// la liste (en tête, car les listes sont triées par date décroissante)
// avant même la réponse du serveur, et disparaît si la création échoue.
// `onSettled` reconcilie ensuite avec le serveur (id réel, curseurs
// corrects), au prix d'un léger re-rendu une fois la réponse arrivée.
export function useCreationOptimiste<TItem, TCorps>(
  cle: QueryKey,
  creer: (corps: TCorps) => Promise<TItem>,
  construireOptimiste: (corps: TCorps, idTemporaire: string) => TItem,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: creer,
    onMutate: async (corps: TCorps) => {
      await queryClient.cancelQueries({ queryKey: cle });
      const precedent = queryClient.getQueryData<DonneesInfinite<TItem>>(cle);
      const idTemporaire = `temp-${Date.now()}`;

      queryClient.setQueryData<DonneesInfinite<TItem>>(cle, (donnees) => {
        if (!donnees || donnees.pages.length === 0) return donnees;
        const [premierePage, ...reste] = donnees.pages;
        return {
          ...donnees,
          pages: [
            {
              ...premierePage,
              items: [construireOptimiste(corps, idTemporaire), ...premierePage.items],
            },
            ...reste,
          ],
        };
      });

      return { precedent };
    },
    onError: (_erreur, _corps, contexte) => {
      if (contexte?.precedent) {
        queryClient.setQueryData(cle, contexte.precedent);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: cle });
    },
  });
}
