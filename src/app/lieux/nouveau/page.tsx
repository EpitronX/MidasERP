"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NouveauLieuPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [ville, setVille] = useState("");
  const [capacite, setCapacite] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/lieux", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        ville,
        capacite: capacite ? Number(capacite) : null,
      }),
    });

    if (!response.ok) {
      setErreur("Impossible de créer le lieu.");
      return;
    }

    router.push("/lieux");
    router.refresh();
  }

  return (
    <main>
      <h1>Nouveau lieu</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Ville
          <input value={ville} onChange={(e) => setVille(e.target.value)} />
        </label>
        <label>
          Capacité
          <input
            type="number"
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
