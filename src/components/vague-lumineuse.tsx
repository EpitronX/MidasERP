"use client";

import { useEffect, useRef } from "react";

// Vagues lumineuses animées en fond de hero (même principe qu'une
// référence OVHcloud fournie par l'association) : quelques lignes
// ondulées, douces et semi-transparentes, dans les couleurs de la charte.
// Dessinées en canvas plutôt qu'en CSS pour un mouvement organique et
// fluide. Figées sur une seule image si l'utilisateur a demandé de
// réduire les animations.
export default function VagueLumineuse() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const conteneur = canvas?.parentElement;
    if (!canvas || !conteneur) return;

    const contexte = canvas.getContext("2d");
    if (!contexte) return;

    const reduitMouvement = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let largeur = 0;
    let hauteur = 0;
    let animationId = 0;

    function dimensionner() {
      if (!canvas || !conteneur) return;
      largeur = conteneur.clientWidth;
      hauteur = conteneur.clientHeight;
      canvas.width = largeur * dpr;
      canvas.height = hauteur * dpr;
      canvas.style.width = `${largeur}px`;
      canvas.style.height = `${hauteur}px`;
    }

    const LIGNES = [
      { amplitude: 14, frequence: 0.012, vitesse: 0.00055, decalage: 0, couleur: "255, 46, 99", largeurTrait: 1.6 },
      { amplitude: 10, frequence: 0.018, vitesse: 0.0008, decalage: 2.1, couleur: "232, 144, 58", largeurTrait: 1.3 },
      { amplitude: 8, frequence: 0.009, vitesse: 0.0004, decalage: 4.2, couleur: "255, 46, 99", largeurTrait: 1 },
    ];

    function dessiner(temps: number) {
      if (!contexte) return;
      contexte.setTransform(dpr, 0, 0, dpr, 0, 0);
      contexte.clearRect(0, 0, largeur, hauteur);

      const axe = hauteur * 0.62;

      for (const ligne of LIGNES) {
        contexte.beginPath();
        for (let x = 0; x <= largeur; x += 4) {
          const y =
            axe +
            Math.sin(x * ligne.frequence + temps * ligne.vitesse + ligne.decalage) * ligne.amplitude;
          if (x === 0) {
            contexte.moveTo(x, y);
          } else {
            contexte.lineTo(x, y);
          }
        }
        contexte.strokeStyle = `rgba(${ligne.couleur}, 0.4)`;
        contexte.lineWidth = ligne.largeurTrait;
        contexte.shadowColor = `rgba(${ligne.couleur}, 0.6)`;
        contexte.shadowBlur = 8;
        contexte.stroke();
      }
    }

    dimensionner();

    if (reduitMouvement) {
      dessiner(0);
    } else {
      const boucle = (temps: number) => {
        dessiner(temps);
        animationId = requestAnimationFrame(boucle);
      };
      animationId = requestAnimationFrame(boucle);
    }

    const observateur = new ResizeObserver(() => {
      dimensionner();
      if (reduitMouvement) dessiner(0);
    });
    observateur.observe(conteneur);

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      observateur.disconnect();
    };
  }, []);

  return (
    <div className="vague-lumineuse" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
