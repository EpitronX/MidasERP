"use client";

import { useEffect, useState } from "react";

type Preferences = {
  financier: boolean;
  billetterie: boolean;
  modeLivraison: "temps_reel" | "digest_quotidien";
};

export default function PreferencesLivraisonNotifications() {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/push/preferences")
      .then((r) => r.json())
      .then(setPreferences)
      .catch(() =>
        setPreferences({ financier: true, billetterie: true, modeLivraison: "temps_reel" }),
      );
  }, []);

  async function changerMode(modeLivraison: Preferences["modeLivraison"]) {
    if (!preferences) return;
    const mises = { ...preferences, modeLivraison };
    setPreferences(mises);
    setMessage(null);

    const reponse = await fetch("/api/push/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mises),
    });

    setMessage(reponse.ok ? "Préférence enregistrée." : "Échec de l'enregistrement.");
  }

  if (!preferences) return <p>Chargement…</p>;

  return (
    <fieldset>
      <label>
        <input
          type="radio"
          name="mode-livraison"
          checked={preferences.modeLivraison === "temps_reel"}
          onChange={() => changerMode("temps_reel")}
        />
        Temps réel (une notification à chaque événement)
      </label>
      <label>
        <input
          type="radio"
          name="mode-livraison"
          checked={preferences.modeLivraison === "digest_quotidien"}
          onChange={() => changerMode("digest_quotidien")}
        />
        Digest quotidien (un résumé par jour)
      </label>
      {message && <p role="status">{message}</p>}
    </fieldset>
  );
}
