"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { suivreEvenementMetier } from "@/lib/openreplay";

export default function NouvelEvenementPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [date, setDate] = useState("");
  const [capacite, setCapacite] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/evenements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        date,
        capacite: capacite ? Number(capacite) : null,
      }),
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
          <input
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            required
          />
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
        <label>
          Capacité (jauge, optionnel)
          <input
            type="number"
            min="1"
            step="1"
            value={capacite}
            onChange={(e) => setCapacite(e.target.value)}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
