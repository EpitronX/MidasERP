"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NouveauContactPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, email }),
    });

    if (!response.ok) {
      setErreur("Impossible de créer le contact.");
      return;
    }

    router.push("/contacts");
    router.refresh();
  }

  return (
    <main>
      <h1>Nouveau contact</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
