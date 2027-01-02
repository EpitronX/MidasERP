"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";

export interface EvenementCarte {
  id: string;
  titre: string;
  date: string;
  heure: string | null;
  structureNom: string | null;
  lieuNom: string | null;
  ville: string | null;
  latitude: string | null;
  longitude: string | null;
  statut: string;
  lienBilletterie: string | null;
}

// Carte Leaflet sur fond OpenStreetMap (sans clé), chargée via CDN : pas de
// dépendance npm à installer pour l'incrément A. Vérifié compatible avec
// un rendu HTML/JS standard (HtmlService d'Apps Script n'est plus
// applicable ici, ce service étant une page Next.js classique).
export default function CarteEvenements({ evenements }: { evenements: EvenementCarte[] }) {
  const conteneurRef = useRef<HTMLDivElement>(null);
  const carteRef = useRef<unknown>(null);

  useEffect(() => {
    function initialiser() {
      const L = (window as unknown as { L?: LeafletGlobal }).L;
      if (!L || !conteneurRef.current || carteRef.current) return;

      const carte = L.map(conteneurRef.current).setView([48.58, 7.3], 8);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; contributeurs OpenStreetMap",
        maxZoom: 18,
      }).addTo(carte);

      const points: [number, number][] = [];
      for (const e of evenements) {
        if (!e.latitude || !e.longitude) continue;
        const lat = parseFloat(e.latitude);
        const lon = parseFloat(e.longitude);
        points.push([lat, lon]);
        L.marker([lat, lon])
          .addTo(carte)
          .bindPopup(
            `<strong>${echapper(e.titre)}</strong><br>${formaterDateCourt(e.date)}${
              e.heure ? " · " + e.heure.slice(0, 5) : ""
            }<br>${echapper(e.lieuNom ?? "")}${e.ville ? ", " + echapper(e.ville) : ""}`,
          );
      }
      if (points.length > 0) carte.fitBounds(points, { padding: [20, 20], maxZoom: 11 });

      carteRef.current = carte;
    }

    if ((window as unknown as { L?: unknown }).L) initialiser();
    const intervalle = setInterval(() => {
      if ((window as unknown as { L?: unknown }).L) {
        initialiser();
        clearInterval(intervalle);
      }
    }, 200);
    return () => clearInterval(intervalle);
  }, [evenements]);

  return (
    <>
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <Script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" strategy="afterInteractive" />
      <div ref={conteneurRef} style={{ height: 420, borderRadius: 8, overflow: "hidden", background: "#eef1f4" }} />
    </>
  );
}

function echapper(texte: string): string {
  return texte.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] ?? c);
}

function formaterDateCourt(date: string): string {
  return new Date(date + "T00:00:00").toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
}

interface LeafletGlobal {
  map: (el: HTMLElement) => LeafletMap;
  tileLayer: (url: string, options: { attribution: string; maxZoom: number }) => LeafletLayer;
  marker: (position: [number, number]) => LeafletMarker;
}
interface LeafletLayer {
  addTo: (carte: LeafletMap) => LeafletLayer;
}
interface LeafletMarker {
  addTo: (carte: LeafletMap) => LeafletMarker;
  bindPopup: (html: string) => LeafletMarker;
}
interface LeafletMap {
  setView: (center: [number, number], zoom: number) => LeafletMap;
  fitBounds: (points: [number, number][], opts: { padding: [number, number]; maxZoom: number }) => void;
}
