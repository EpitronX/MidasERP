"use client";

import { useEffect, useRef } from "react";

// Effet de fond qui suit la souris (spot lumineux), sur toute la fenêtre
// (position fixed), pas seulement une zone de la page. Un halo discret en
// arrière-plan, jamais sur le texte, donc jamais de flou ni de
// déformation du contenu réel. Pas de suivi si prefers-reduced-motion.
export default function EffetSourisFond() {
  const haloRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const halo = haloRef.current;
    if (!halo) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const surDeplacement = (evenement: PointerEvent) => {
      halo.style.setProperty("--souris-x", `${evenement.clientX}px`);
      halo.style.setProperty("--souris-y", `${evenement.clientY}px`);
      halo.style.setProperty("--souris-opacite", "1");
    };
    const surSortie = () => halo.style.setProperty("--souris-opacite", "0");

    window.addEventListener("pointermove", surDeplacement);
    document.documentElement.addEventListener("pointerleave", surSortie);
    return () => {
      window.removeEventListener("pointermove", surDeplacement);
      document.documentElement.removeEventListener("pointerleave", surSortie);
    };
  }, []);

  return <div ref={haloRef} className="halo-souris" aria-hidden="true" />;
}
