"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ActionsMessage({
  messageId,
  masque,
  estModerateur,
}: {
  messageId: string;
  masque: boolean;
  estModerateur: boolean;
}) {
  const router = useRouter();
  const [ouvertSignalement, setOuvertSignalement] = useState(false);
  const [motif, setMotif] = useState("");
  const [description, setDescription] = useState("");
  const [signale, setSignale] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyerSignalement(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(
      `/api/communaute/forum/messages/${messageId}/signalements`,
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

    setSignale(true);
  }

  async function basculerMasquage() {
    setErreur(null);
    const response = await fetch(`/api/communaute/forum/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        masque: !masque,
        motif: masque ? null : "Masqué par un modérateur",
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Action impossible.");
      return;
    }

    router.refresh();
  }

  return (
    <div>
      {estModerateur && (
        <button type="button" onClick={basculerMasquage}>
          {masque ? "Démasquer ce message" : "Masquer ce message"}
        </button>
      )}

      {signale ? (
        <p>Signalement envoyé, merci.</p>
      ) : !ouvertSignalement ? (
        <button type="button" onClick={() => setOuvertSignalement(true)}>
          Signaler ce message
        </button>
      ) : (
        <form onSubmit={envoyerSignalement}>
          <label>
            Motif
            <input value={motif} onChange={(e) => setMotif(e.target.value)} required />
          </label>
          <label>
            Détails (optionnel)
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </label>
          <button type="submit">Envoyer</button>
        </form>
      )}
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
