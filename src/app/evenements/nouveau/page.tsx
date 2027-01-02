"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AlerteEvenementLocal from "../alerte-evenement-local";

export default function NouvelEvenementPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [date, setDate] = useState("");
  const [heureDebut, setHeureDebut] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/evenements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, date, heureDebut: heureDebut || null }),
    });

    if (!response.ok) {
      setErreur("Impossible de créer l'événement.");
      return;
    }

    router.push("/evenements");
    router.refresh();
  }

  return (
    <main>
      <h1>Nouvel événement</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </label>
        <AlerteEvenementLocal date={date} />
        <label>
          Heure de début (facultatif)
          <input
            type="time"
            value={heureDebut}
            onChange={(e) => setHeureDebut(e.target.value)}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
