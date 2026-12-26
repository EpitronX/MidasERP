"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ActionsSignalementForum({
  signalementId,
  messageId,
}: {
  signalementId: string;
  messageId: string;
}) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);

  async function cloreSignalement(statut: "traite" | "rejete") {
    setErreur(null);
    const response = await fetch(`/api/communaute/forum/signalements/${signalementId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Action impossible.");
      return;
    }

    router.refresh();
  }

  async function masquerMessage() {
    setErreur(null);
    const response = await fetch(`/api/communaute/forum/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ masque: true, motif: "Suite à signalement" }),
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
      <button type="button" onClick={masquerMessage}>
        Masquer le message
      </button>
      <button type="button" onClick={() => cloreSignalement("traite")}>
        Marquer comme traité
      </button>
      <button type="button" onClick={() => cloreSignalement("rejete")}>
        Rejeter le signalement
      </button>
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
