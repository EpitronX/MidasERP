"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Effet de fond qui suit la souris (spot lumineux), technique courante et
// fiable (voir "CSS spotlight effect") : un halo radial en arrière-plan,
// jamais sur le texte, donc jamais de flou ni de déformation du contenu
// réel. Remplace la loupe de verre (jugée "horrible"), en gardant une
// interactivité à la souris. Pas de suivi si prefers-reduced-motion.
export default function EffetSourisFond({ children }: { children: ReactNode }) {
  const zoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const zone = zoneRef.current;
    if (!zone) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const surDeplacement = (evenement: PointerEvent) => {
      const bornes = zone.getBoundingClientRect();
      zone.style.setProperty("--souris-x", `${evenement.clientX - bornes.left}px`);
      zone.style.setProperty("--souris-y", `${evenement.clientY - bornes.top}px`);
      zone.style.setProperty("--souris-opacite", "1");
    };
    const surSortie = () => zone.style.setProperty("--souris-opacite", "0");

    zone.addEventListener("pointermove", surDeplacement);
    zone.addEventListener("pointerleave", surSortie);
    return () => {
      zone.removeEventListener("pointermove", surDeplacement);
      zone.removeEventListener("pointerleave", surSortie);
    };
  }, []);

  return (
    <div ref={zoneRef} className="zone-effet-souris">
      {children}
    </div>
  );
}
