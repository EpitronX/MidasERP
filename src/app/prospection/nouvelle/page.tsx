"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NouvelleCampagnePage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [canal, setCanal] = useState<"email" | "instagram" | "whatsapp">(
    "email",
  );
  const [modeleMessage, setModeleMessage] = useState("");
  const [delaiRelanceJours, setDelaiRelanceJours] = useState(14);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/prospection/campagnes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, canal, modeleMessage, delaiRelanceJours }),
    });

    if (!response.ok) {
      setErreur("Impossible de créer la campagne.");
      return;
    }

    const creee = await response.json();
    router.push(`/prospection/${creee.id}`);
  }

  return (
    <main>
      <h1>Nouvelle campagne de prospection</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom (ex. « Recherche de salle 2027 »)
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Canal
          <select
            value={canal}
            onChange={(e) =>
              setCanal(e.target.value as "email" | "instagram" | "whatsapp")
            }
          >
            <option value="email">E-mail</option>
            <option value="instagram">Instagram</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </label>
        {canal !== "email" && (
          <p>
            Le premier message sur ce canal reste manuel (règle de la
            plateforme) : envoyez-le vous-même, puis ajoutez le
            destinataire ici pour démarrer le suivi.
          </p>
        )}
        <label>
          Modèle de message
          <textarea
            value={modeleMessage}
            onChange={(e) => setModeleMessage(e.target.value)}
            required
          />
        </label>
        <label>
          Délai de relance (jours)
          <input
            type="number"
            min={1}
            max={90}
            value={delaiRelanceJours}
            onChange={(e) => setDelaiRelanceJours(Number(e.target.value))}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
