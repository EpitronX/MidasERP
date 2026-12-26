"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Modele = { cle: string; titre: string; description: string };

export default function NouveauQuestionnaireForm({
  modeles,
}: {
  modeles: Modele[];
}) {
  const router = useRouter();
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function creer(corps: Record<string, unknown>) {
    setErreur(null);
    const response = await fetch("/api/questionnaires", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    });

    if (!response.ok) {
      const donnees = await response.json().catch(() => null);
      setErreur(donnees?.error ?? "Impossible de créer le questionnaire.");
      return;
    }

    const cree = await response.json();
    router.push(`/questionnaires/${cree.id}`);
    router.refresh();
  }

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          creer({ titre, description });
        }}
      >
        <label>
          Titre
          <input value={titre} onChange={(e) => setTitre(e.target.value)} required />
        </label>
        <label>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer un questionnaire vierge</button>
      </form>

      {modeles.length > 0 && (
        <>
          <h2>Ou partir d&apos;un modèle</h2>
          <ul>
            {modeles.map((modele) => (
              <li key={modele.cle}>
                <strong>{modele.titre}</strong> — {modele.description}{" "}
                <button type="button" onClick={() => creer({ modele: modele.cle })}>
                  Utiliser ce modèle
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
