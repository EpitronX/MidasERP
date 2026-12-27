"use client";

import { useEffect, useState } from "react";

type Annonce = { id: string; debutPrevuLe: string; message: string };

// Vérifie toutes les 5 minutes : une maintenance se programme rarement à
// la seconde près, inutile de solliciter le serveur plus souvent que le
// centre de notifications (choix D2, même logique de polling léger).
const INTERVALLE_MS = 5 * 60_000;

export default function BandeauMaintenance() {
  const [annonce, setAnnonce] = useState<Annonce | null>(null);

  useEffect(() => {
    async function verifier() {
      try {
        const reponse = await fetch("/api/maintenance");
        if (!reponse.ok) return;
        const { annonces } = (await reponse.json()) as { annonces: Annonce[] };
        const prochaine = annonces[0];
        if (!prochaine) {
          setAnnonce(null);
          return;
        }
        const dansMoinsDe24h =
          new Date(prochaine.debutPrevuLe).getTime() - Date.now() <
          24 * 60 * 60_000;
        setAnnonce(dansMoinsDe24h ? prochaine : null);
      } catch {
        // Échec silencieux : pas de bandeau plutôt qu'une erreur visible.
      }
    }

    verifier();
    const intervalle = setInterval(verifier, INTERVALLE_MS);
    return () => clearInterval(intervalle);
  }, []);

  if (!annonce) return null;

  return (
    <div className="bandeau-maintenance" role="alert">
      Maintenance prévue le{" "}
      {new Date(annonce.debutPrevuLe).toLocaleString("fr-FR")} : {annonce.message}
    </div>
  );
}
