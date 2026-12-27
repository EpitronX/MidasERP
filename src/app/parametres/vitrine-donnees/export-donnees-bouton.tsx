"use client";

import { useState } from "react";

export default function ExportDonneesBouton() {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function exporter() {
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await fetch("/api/export-complet");
      if (!reponse.ok) {
        setErreur("Impossible de générer l'export pour le moment.");
        return;
      }
      const blob = await reponse.blob();
      const url = URL.createObjectURL(blob);
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = `midas-export-${new Date().toISOString().slice(0, 10)}.zip`;
      lien.click();
      URL.revokeObjectURL(url);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <button type="button" onClick={exporter} disabled={enCours}>
        {enCours ? "Génération…" : "Exporter toutes les données (ZIP)"}
      </button>
      {erreur && <p role="alert">{erreur}</p>}
    </>
  );
}
