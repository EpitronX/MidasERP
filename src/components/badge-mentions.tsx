"use client";

import { useEffect, useState } from "react";

// Badge du lien "Notifications" (choix D-CHAT2) : vérifié au chargement et
// toutes les 60s, jamais bloquant pour la navigation si l'appel échoue.
export default function BadgeMentions() {
  const [nombre, setNombre] = useState(0);

  useEffect(() => {
    let annule = false;

    async function verifier() {
      try {
        const reponse = await fetch("/api/chatter/mentions/non-lues");
        if (reponse.ok && !annule) {
          const { nombre } = await reponse.json();
          setNombre(nombre);
        }
      } catch {
        // Silencieux : un badge non chargé ne doit jamais gêner la navigation.
      }
    }

    verifier();
    const intervalle = setInterval(verifier, 60_000);
    return () => {
      annule = true;
      clearInterval(intervalle);
    };
  }, []);

  if (nombre === 0) return null;

  return <span className="badge-mentions">{nombre}</span>;
}
