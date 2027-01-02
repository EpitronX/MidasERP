"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Parametres = {
  actif: boolean;
};

export default function ParametresIaForm({
  parametres,
  peutModifier,
}: {
  parametres: Parametres;
  peutModifier: boolean;
}) {
  const router = useRouter();
  const [actif, setActif] = useState(parametres.actif);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistrement, setEnregistrement] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setMessage(null);
    setEnregistrement(true);

    const response = await fetch("/api/parametres-ia", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif }),
    });

    setEnregistrement(false);

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    setMessage("Paramètres enregistrés.");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        <input
          type="checkbox"
          checked={actif}
          onChange={(e) => setActif(e.target.checked)}
          disabled={!peutModifier}
        />{" "}
        Copilote IA activé
      </label>
      {!peutModifier && (
        <p>Seul un administrateur peut modifier ce réglage.</p>
      )}
      {erreur && <p role="alert">{erreur}</p>}
      {message && <p role="status">{message}</p>}
      <button type="submit" disabled={!peutModifier || enregistrement}>
        {enregistrement ? "Enregistrement..." : "Enregistrer"}
      </button>
    </form>
  );
}
