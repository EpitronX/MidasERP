"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ReponseTicketForm({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [contenu, setContenu] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (!contenu.trim()) return;

    const response = await fetch(`/api/support/tickets/${ticketId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contenu }),
    });

    if (!response.ok) {
      setErreur("Impossible d'envoyer le message. Réessayez plus tard.");
      return;
    }

    setContenu("");
    router.refresh();
  }

  return (
    <form onSubmit={envoyer}>
      <label>
        Votre message
        <textarea value={contenu} onChange={(e) => setContenu(e.target.value)} />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Envoyer</button>
    </form>
  );
}
