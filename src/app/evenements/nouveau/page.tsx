"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { suivreEvenementMetier } from "@/lib/openreplay";

export default function NouvelEvenementPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [date, setDate] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/evenements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, date }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de créer l'événement.");
      return;
    }

    suivreEvenementMetier("evenement_cree");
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
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
