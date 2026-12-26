"use client";

import { useRef, useState, type ReactNode } from "react";

// Loupe de verre : suit la souris et grossit optiquement ce qu'il y a
// dessous (flou + contraste + luminosité, backdrop-filter), en restant un
// vrai rendu du contenu réel derrière elle (cartes, photo), pas une image
// statique. Masquée sur écran tactile (pas de survol possible) et au repos
// (avant le premier déplacement de la souris).
const DIAMETRE = 170;

export default function LoupeVerre({ children }: { children: ReactNode }) {
  const zoneRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);

  return (
    <div
      ref={zoneRef}
      className="zone-loupe"
      onPointerMove={(evenement) => {
        const bornes = zoneRef.current?.getBoundingClientRect();
        if (!bornes) return;
        setPosition({
          x: evenement.clientX - bornes.left,
          y: evenement.clientY - bornes.top,
        });
      }}
      onPointerLeave={() => setPosition(null)}
    >
      {children}
      {position && (
        <div
          className="loupe-verre"
          style={{
            width: DIAMETRE,
            height: DIAMETRE,
            left: position.x - DIAMETRE / 2,
            top: position.y - DIAMETRE / 2,
          }}
        />
      )}
    </div>
  );
}
