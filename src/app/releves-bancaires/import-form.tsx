"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ImportReleveForm() {
  const router = useRouter();
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [avertissement, setAvertissement] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setAvertissement(null);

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

    // C4 : l'API renvoie `nombreRejets` (+ un extrait `rejets`, 20 max).
    // Champs optionnels : un corps sans eux (ancienne version) reste géré.
    const corps = await response.json().catch(() => null);
    const nombreRejets = typeof corps?.nombreRejets === "number" ? corps.nombreRejets : 0;
    setAvertissement(
      nombreRejets > 0
        ? `${nombreRejets} ligne${nombreRejets > 1 ? "s" : ""} ignorée${nombreRejets > 1 ? "s" : ""} (dates invalides, montants illisibles…).`
        : null,
    );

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
      {avertissement && <p role="status">{avertissement}</p>}
      <button type="submit" disabled={envoi}>
        {envoi ? "Import en cours…" : "Importer"}
      </button>
    </form>
  );
}
