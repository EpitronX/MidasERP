"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const PRIORITES = [
  { valeur: "basse", libelle: "Basse" },
  { valeur: "normale", libelle: "Normale" },
  { valeur: "haute", libelle: "Haute" },
  { valeur: "bloquante", libelle: "Bloquante" },
];

export default function NouveauTicketForm() {
  const router = useRouter();
  const [sujet, setSujet] = useState("");
  const [description, setDescription] = useState("");
  const [priorite, setPriorite] = useState("normale");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sujet, description: description || undefined, priorite }),
    });

    if (!response.ok) {
      setErreur("Impossible de créer le ticket. Réessayez plus tard.");
      return;
    }

    router.push("/support");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Sujet
        <input value={sujet} onChange={(e) => setSujet(e.target.value)} required />
      </label>
      <label>
        Description
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label>
        Priorité
        <select value={priorite} onChange={(e) => setPriorite(e.target.value)}>
          {PRIORITES.map((p) => (
            <option key={p.valeur} value={p.valeur}>
              {p.libelle}
            </option>
          ))}
        </select>
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Envoyer</button>
    </form>
  );
}
