"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function FormulaireMaintenance() {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur(null);
    setEnCours(true);

    try {
      const reponse = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          debutPrevuLe: new Date(date).toISOString(),
          message,
        }),
      });

      if (!reponse.ok) {
        const corps = await reponse.json();
        setErreur(corps.error ?? "Impossible de programmer la maintenance.");
        return;
      }

      setDate("");
      setMessage("");
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <form onSubmit={soumettre}>
      <h2>Programmer une maintenance</h2>
      {erreur && <p role="alert">{erreur}</p>}
      <label>
        Date et heure prévues
        <input
          type="datetime-local"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </label>
      <br />
      <label>
        Message affiché dans le bandeau
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={500}
          required
        />
      </label>
      <br />
      <button type="submit" disabled={enCours}>
        Programmer
      </button>
    </form>
  );
}
