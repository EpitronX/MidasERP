"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NouveauClientPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [typeStructure, setTypeStructure] = useState("association");
  const [email, setEmail] = useState("");
  const [palier, setPalier] = useState("decouverte");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, typeStructure, email, palier }),
    });

    if (!response.ok) {
      setErreur("Impossible de créer le client.");
      return;
    }

    const { client } = await response.json();
    router.push(`/editeur/clients/${client.id}`);
    router.refresh();
  }

  return (
    <main>
      <h1>Nouveau client</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Type de structure
          <select
            value={typeStructure}
            onChange={(e) => setTypeStructure(e.target.value)}
          >
            <option value="association">Association</option>
            <option value="pme">PME</option>
            <option value="tiers_lieu">Tiers-lieu</option>
          </select>
        </label>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Palier initial
          <select value={palier} onChange={(e) => setPalier(e.target.value)}>
            <option value="decouverte">Découverte</option>
            <option value="essentiel">Essentiel</option>
            <option value="pro">Pro</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
