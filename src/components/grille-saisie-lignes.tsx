"use client";

import { useRef } from "react";

// Grille de saisie rapide au clavier (Spreadsheet-Grade Lines) : même
// logique de navigation que les tableurs, réutilisable partout où
// l'application saisit plusieurs lignes similaires d'affilée (aujourd'hui :
// la répartition d'échéance entre payeurs, voir
// src/app/echeances/[id]/repartition-form.tsx). L'application n'a pas
// d'éditeur de lignes de devis/facture à ce jour (pas de module de ce
// type dans le schéma) : ce composant est prêt à être réutilisé le jour où
// un tel écran existera.
//
// - Tab/Shift+Tab : cellule suivante/précédente (comportement natif du
//   navigateur, rien à faire).
// - Entrée : nouvelle ligne, focus sur sa première cellule.
// - Alt+Flèche haut/bas : échange la ligne avec la précédente/suivante.
export type ColonneGrille<L> = {
  cle: keyof L;
  libelle: string;
  type?: "text" | "number";
};

export function useGrilleClavier<L>(
  lignes: L[],
  setLignes: (lignes: L[]) => void,
  ligneVide: () => L,
) {
  const conteneurRef = useRef<HTMLTableElement>(null);

  function focuserCellule(ligneIndex: number, colonneIndex: number) {
    requestAnimationFrame(() => {
      const input = conteneurRef.current?.querySelector<HTMLInputElement>(
        `[data-ligne="${ligneIndex}"][data-colonne="${colonneIndex}"]`,
      );
      input?.focus();
    });
  }

  function surTouche(
    e: React.KeyboardEvent<HTMLInputElement>,
    ligneIndex: number,
    colonneIndex: number,
    nombreColonnes: number,
  ) {
    if (e.key === "Enter") {
      e.preventDefault();
      const nouvelles = [...lignes];
      nouvelles.splice(ligneIndex + 1, 0, ligneVide());
      setLignes(nouvelles);
      focuserCellule(ligneIndex + 1, 0);
      return;
    }

    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const cible = e.key === "ArrowUp" ? ligneIndex - 1 : ligneIndex + 1;
      if (cible < 0 || cible >= lignes.length) return;
      const nouvelles = [...lignes];
      [nouvelles[ligneIndex], nouvelles[cible]] = [nouvelles[cible], nouvelles[ligneIndex]];
      setLignes(nouvelles);
      focuserCellule(cible, colonneIndex);
      return;
    }

    void nombreColonnes;
  }

  return { conteneurRef, surTouche };
}
