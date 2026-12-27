"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ImportReleveForm() {
  const router = useRouter();
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (!fichier) {
      setErreur("Un fichier CSV ou OFX est requis.");
      return;
    }

    const formulaire = new FormData();
    formulaire.set("fichier", fichier);

    setEnvoi(true);
    const response = await fetch("/api/releves-bancaires/import", {
      method: "POST",
      body: formulaire,
    });
    setEnvoi(false);

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'importer ce relevé.");
      return;
    }

    setFichier(null);
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <h2>Importer un relevé</h2>
      <label>
        Fichier (CSV ou OFX, export de la banque en ligne)
        <input
          type="file"
          accept=".csv,.ofx,text/csv"
          onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
          required
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" disabled={envoi}>
        {envoi ? "Import en cours…" : "Importer"}
      </button>
    </form>
  );
}
