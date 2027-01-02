"use client";

import { useState } from "react";

export default function LienPaiement({
  cotisationId,
  dejaPayee,
}: {
  cotisationId: string;
  dejaPayee: boolean;
}) {
  const [lien, setLien] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function genererLien() {
    setErreur(null);
    setEnvoi(true);
    const response = await fetch(`/api/cotisations/${cotisationId}/paiement`, {
      method: "POST",
    });
    setEnvoi(false);

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de générer le lien de paiement.");
      return;
    }

    const { url } = await response.json();
    setLien(url);
  }

  if (dejaPayee) return null;

  return (
    <p>
      <button type="button" onClick={genererLien} disabled={envoi}>
        {envoi ? "Génération…" : "Générer un lien de paiement (carte / SEPA)"}
      </button>
      {erreur && <span role="alert"> {erreur}</span>}
      {lien && (
        <>
          {" "}
          <a href={lien} target="_blank" rel="noreferrer">
            {lien}
          </a>
          , à transmettre à l&apos;adhérent.
        </>
      )}
    </p>
  );
}
