"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SoldeForm({ compteId }: { compteId: string }) {
  const router = useRouter();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [solde, setSolde] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/comptes-bancaires/${compteId}/soldes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, solde: Number(solde) }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer ce solde.");
      return;
    }

    router.refresh();
    setSolde("");
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Date
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <label>
        Solde (€)
        <input
          type="number"
          step="0.01"
          value={solde}
          onChange={(e) => setSolde(e.target.value)}
          required
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
