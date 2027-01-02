"use client";

import { useState } from "react";

export default function ReclamerForm({ jeton }: { jeton: string }) {
  const [etat, setEtat] = useState<"repos" | "envoi" | "succes" | "erreur">("repos");
  const [message, setMessage] = useState<string | null>(null);

  async function reclamer() {
    setEtat("envoi");
    setMessage(null);
    try {
      const reponse = await fetch("/api/liste-attente/reclamer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jeton }),
      });
      const corps = await reponse.json();
      if (!reponse.ok) {
        setEtat("erreur");
        setMessage(corps.error ?? "Échec de la réclamation");
        return;
      }
      setEtat("succes");
      setMessage(corps.message ?? "Place attribuée.");
    } catch {
      setEtat("erreur");
      setMessage("Échec de la réclamation, réessayez.");
    }
  }

  if (etat === "succes") {
    return <p role="status">Votre place est confirmée. {message}</p>;
  }

  return (
    <div>
      <button type="button" onClick={reclamer} disabled={etat === "envoi"}>
        {etat === "envoi" ? "Validation…" : "Valider ma place"}
      </button>
      {etat === "erreur" && <p role="alert">{message}</p>}
    </div>
  );
}
