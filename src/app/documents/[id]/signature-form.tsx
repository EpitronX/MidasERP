"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Signataire = { email: string; nomComplet: string; ancreChamp: string };

export default function SignatureForm({
  documentId,
  statutSignature,
  peutEditer = true,
}: {
  documentId: string;
  statutSignature: string;
  peutEditer?: boolean;
}) {
  const router = useRouter();
  const [signataires, setSignataires] = useState<Signataire[]>([
    { email: "", nomComplet: "", ancreChamp: "" },
  ]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function passerEnBrouillon() {
    setErreur(null);
    setEnvoi(true);
    const response = await fetch(`/api/documents/${documentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statutSignature: "brouillon" }),
    });
    setEnvoi(false);
    if (!response.ok) {
      setErreur("Impossible de préparer ce document pour la signature.");
      return;
    }
    router.refresh();
  }

  async function envoyerEnSignature(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setEnvoi(true);
    const response = await fetch(`/api/documents/${documentId}/signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        signataires: signataires
          .filter((s) => s.email && s.ancreChamp)
          .map((s) => ({
            email: s.email,
            ancreChamp: s.ancreChamp,
            ...(s.nomComplet ? { nomComplet: s.nomComplet } : {}),
          })),
      }),
    });
    setEnvoi(false);
    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'envoyer ce document en signature.");
      return;
    }
    router.refresh();
  }

  // Sans droit d'écriture documents (MATRICE : admin + gestionnaire),
  // aucun PATCH statutSignature ni POST signature n'est rendu.
  if (!peutEditer) {
    return null;
  }

  if (statutSignature === "non_concerne") {
    return (
      <p>
        <button type="button" onClick={passerEnBrouillon} disabled={envoi}>
          Préparer pour la signature électronique
        </button>
        {erreur && <span role="alert"> {erreur}</span>}
      </p>
    );
  }

  if (statutSignature === "brouillon") {
    return (
      <form onSubmit={envoyerEnSignature}>
        <h2>Envoyer en signature</h2>
        {signataires.map((signataire, index) => (
          <fieldset key={index}>
            <legend>Signataire {index + 1}</legend>
            <label>
              E-mail
              <input
                type="email"
                value={signataire.email}
                onChange={(e) => {
                  const copie = [...signataires];
                  copie[index] = { ...copie[index], email: e.target.value };
                  setSignataires(copie);
                }}
                required
              />
            </label>
            <label>
              Nom complet
              <input
                value={signataire.nomComplet}
                onChange={(e) => {
                  const copie = [...signataires];
                  copie[index] = { ...copie[index], nomComplet: e.target.value };
                  setSignataires(copie);
                }}
              />
            </label>
            <label>
              Ancre du champ de signature (texte exact dans le PDF)
              <input
                value={signataire.ancreChamp}
                onChange={(e) => {
                  const copie = [...signataires];
                  copie[index] = { ...copie[index], ancreChamp: e.target.value };
                  setSignataires(copie);
                }}
                required
              />
            </label>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() =>
            setSignataires([...signataires, { email: "", nomComplet: "", ancreChamp: "" }])
          }
        >
          Ajouter un signataire
        </button>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit" disabled={envoi}>
          {envoi ? "Envoi en cours…" : "Envoyer en signature"}
        </button>
      </form>
    );
  }

  return null;
}
