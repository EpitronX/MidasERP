"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CompteBancaireForm() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [ibanMasque, setIbanMasque] = useState("");
  const [estCompteReserve, setEstCompteReserve] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/comptes-bancaires", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, ibanMasque, estCompteReserve }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer ce compte.");
      return;
    }

    router.refresh();
    setNom("");
    setIbanMasque("");
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <label>
        IBAN masqué (ex. FR76 •••• 4321)
        <input value={ibanMasque} onChange={(e) => setIbanMasque(e.target.value)} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={estCompteReserve}
          onChange={(e) => setEstCompteReserve(e.target.checked)}
        />
        Compte de réserve (suggestion de virement en cas de risque)
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Créer</button>
    </form>
  );
}
