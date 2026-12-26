"use client";

import { useState } from "react";

export default function FormulaireSignalement({
  contributionId,
}: {
  contributionId: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [motif, setMotif] = useState("");
  const [description, setDescription] = useState("");
  const [envoye, setEnvoye] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(
      `/api/communaute/contributions/${contributionId}/signalements`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motif, description }),
      },
    );

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'envoyer le signalement.");
      return;
    }

    setEnvoye(true);
  }

  if (envoye) {
    return <p>Signalement envoyé, merci. Il sera examiné par la modération.</p>;
  }

  if (!ouvert) {
    return (
      <p>
        <button type="button" onClick={() => setOuvert(true)}>
          Signaler cette contribution
        </button>
      </p>
    );
  }

  return (
    <form onSubmit={soumettre}>
      <h2>Signaler cette contribution</h2>
      <label>
        Motif
        <input value={motif} onChange={(e) => setMotif(e.target.value)} required />
      </label>
      <label>
        Détails (optionnel)
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Envoyer</button>
    </form>
  );
}
