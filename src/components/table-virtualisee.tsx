"use client";

import { useEffect, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

export interface ColonneTableVirtualisee {
  libelle: string;
  // Largeur CSS grid (ex. "2fr", "120px"). "1fr" si omis.
  largeur?: string;
}

interface Props<T> {
  colonnes: ColonneTableVirtualisee[];
  items: T[];
  clePour: (item: T) => string;
  renderCellules: (item: T) => React.ReactNode[];
  aPlus: boolean;
  chargementSuivantEnCours: boolean;
  onAtteintBas: () => void;
  hauteurLigne?: number;
  hauteurMax?: number;
}

// Rendu virtualisé : seules les lignes visibles (+ overscan) sont dans le
// DOM, quel que soit le nombre total d'éléments chargés. Indispensable au
//-delà de quelques centaines de lignes (le reste du DOM, le style et les
// gestionnaires d'événements du navigateur deviennent le goulot, pas le
// réseau). Déclenche le chargement de la page suivante quand la dernière
// ligne visible approche de la fin de la liste déjà chargée.
export function TableVirtualisee<T>({
  colonnes,
  items,
  clePour,
  renderCellules,
  aPlus,
  chargementSuivantEnCours,
  onAtteintBas,
  hauteurLigne = 44,
  hauteurMax = 520,
}: Props<T>) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => hauteurLigne,
    overscan: 10,
  });

  const lignesVirtuelles = virtualizer.getVirtualItems();
  const derniereLigne = lignesVirtuelles.at(-1);

  useEffect(() => {
    if (!derniereLigne) return;
    if (
      derniereLigne.index >= items.length - 5 &&
      aPlus &&
      !chargementSuivantEnCours
    ) {
      onAtteintBas();
    }
  }, [derniereLigne, items.length, aPlus, chargementSuivantEnCours, onAtteintBas]);

  const gabaritColonnes = colonnes.map((c) => c.largeur ?? "1fr").join(" ");

  return (
    <div className="table-virtuelle" role="table">
      <div
        className="table-virtuelle__entete"
        role="row"
        style={{ gridTemplateColumns: gabaritColonnes }}
      >
        {colonnes.map((colonne) => (
          <span key={colonne.libelle} role="columnheader">
            {colonne.libelle}
          </span>
        ))}
      </div>
      <div
        ref={parentRef}
        className="table-virtuelle__defilement"
        style={{ height: Math.min(hauteurMax, items.length * hauteurLigne || hauteurLigne) }}
      >
        <div
          style={{
            height: virtualizer.getTotalSize(),
            position: "relative",
            width: "100%",
          }}
        >
          {lignesVirtuelles.map((ligneVirtuelle) => {
            const item = items[ligneVirtuelle.index];
            return (
              <div
                key={clePour(item)}
                role="row"
                className="table-virtuelle__ligne"
                style={{
                  gridTemplateColumns: gabaritColonnes,
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: ligneVirtuelle.size,
                  transform: `translateY(${ligneVirtuelle.start}px)`,
                }}
              >
                {renderCellules(item).map((contenu, indexColonne) => (
                  <span role="cell" key={indexColonne}>
                    {contenu}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      {chargementSuivantEnCours && (
        <p className="table-virtuelle__chargement">Chargement…</p>
      )}
    </div>
  );
}
