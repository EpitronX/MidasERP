"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ContactConfianceForm({
  utilisateurs,
}: {
  utilisateurs: { id: string; nom: string }[];
}) {
  const router = useRouter();
  const [contactUtilisateurId, setContactUtilisateurId] = useState("");
  const [delaiCarenceHeures, setDelaiCarenceHeures] = useState(72);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/contacts-confiance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactUtilisateurId, delaiCarenceHeures }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer ce tiers de confiance.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Tiers de confiance
        <select
          value={contactUtilisateurId}
          onChange={(e) => setContactUtilisateurId(e.target.value)}
          required
        >
          <option value="" disabled>
            Choisir un compte existant
          </option>
          {utilisateurs.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Délai de carence (heures)
        <input
          type="number"
          min={1}
          max={720}
          value={delaiCarenceHeures}
          onChange={(e) => setDelaiCarenceHeures(Number(e.target.value))}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Désigner</button>
    </form>
  );
}
