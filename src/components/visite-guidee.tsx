"use client";

import { useEffect } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import { VISITES_GUIDEES } from "@/lib/visites-guidees";

const CLE_STOCKAGE = (module_: string) => `midas-visite-vue-${module_}`;

function demarrer(module_: string) {
  const etapes = VISITES_GUIDEES[module_];
  if (!etapes || etapes.length === 0) return;

  const tourDriver = driver({
    showProgress: true,
    nextBtnText: "Suivant",
    prevBtnText: "Précédent",
    doneBtnText: "Terminer",
    steps: etapes.map((etape) => ({
      element: etape.element,
      popover: { title: etape.titre, description: etape.description },
    })),
    onDestroyStarted: () => {
      window.localStorage.setItem(CLE_STOCKAGE(module_), "1");
      tourDriver.destroy();
    },
  });

  tourDriver.drive();
}

// Visite guidée interactive (Driver.js) pour la découverte d'un module
// prioritaire (choix D3 du 27/12/2026). Se lance automatiquement à la
// première visite de la page (mémorisée dans le navigateur), et peut être
// relancée à tout moment via le bouton "Revoir la visite".
export default function VisiteGuidee({ module: module_ }: { module: string }) {
  useEffect(() => {
    if (!VISITES_GUIDEES[module_]) return;
    const dejaVue = window.localStorage.getItem(CLE_STOCKAGE(module_));
    if (dejaVue) return;
    // Laisse le temps au DOM de la page de se peindre avant de cibler les
    // éléments (éléments issus du rendu serveur, déjà présents, mais un
    // court délai évite tout souci de mise en page pas encore stabilisée).
    const identifiant = window.setTimeout(() => demarrer(module_), 300);
    return () => window.clearTimeout(identifiant);
  }, [module_]);

  if (!VISITES_GUIDEES[module_]) return null;

  return (
    <button
      type="button"
      className="visite-guidee__revoir"
      onClick={() => demarrer(module_)}
    >
      Revoir la visite guidée
    </button>
  );
}
