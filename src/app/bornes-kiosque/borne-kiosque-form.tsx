"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function BorneKiosqueForm() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [pin, setPin] = useState("");
  const [autoriseAdhesion, setAutoriseAdhesion] = useState(true);
  const [autoriseEmargement, setAutoriseEmargement] = useState(true);
  const [autoriseBilletterie, setAutoriseBilletterie] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/bornes-kiosque", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        pin,
        autoriseAdhesion,
        autoriseEmargement,
        autoriseBilletterie,
      }),
    });

    if (!response.ok) {
      const d = await response.json().catch(() => ({}));
      setErreur(d.error ?? "Impossible d'enregistrer la borne.");
      return;
    }

    router.refresh();
    setNom("");
    setPin("");
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <label>
        Code PIN (4 à 8 chiffres)
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          inputMode="numeric"
          required
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={autoriseAdhesion}
          onChange={(e) => setAutoriseAdhesion(e.target.checked)}
        />
        Adhésion
      </label>
      <label>
        <input
          type="checkbox"
          checked={autoriseEmargement}
          onChange={(e) => setAutoriseEmargement(e.target.checked)}
        />
        Émargement
      </label>
      <label>
        <input
          type="checkbox"
          checked={autoriseBilletterie}
          onChange={(e) => setAutoriseBilletterie(e.target.checked)}
        />
        Billetterie
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Créer</button>
    </form>
  );
}
