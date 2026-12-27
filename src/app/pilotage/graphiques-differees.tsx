"use client";

// Chargement différé des graphiques du tableau de bord : du SVG généré en
// pur React/TS (pas de librairie de graphes), mais toujours du code mort
// pour les rôles qui n'affichent jamais de graphique faute de données
// (section masquée quand la répartition/tendance est vide). next/dynamic
// sort ce code du bundle initial de /pilotage et ne le charge qu'une fois
// la condition d'affichage remplie.
import dynamic from "next/dynamic";

export const RepartitionStatutsGraphiqueDifferee = dynamic(
  () => import("./graphiques").then((m) => m.RepartitionStatutsGraphique),
  { ssr: false },
);

export const TresorerieTendanceGraphiqueDifferee = dynamic(
  () => import("./graphiques").then((m) => m.TresorerieTendanceGraphique),
  { ssr: false },
);
