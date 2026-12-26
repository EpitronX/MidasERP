"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MODELES } from "@/lib/modeles-questionnaires";

export default function NouveauQuestionnairePage() {
  const router = useRouter();
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [modele, setModele] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur(null);

    const reponse = await fetch("/api/questionnaires", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titre, description, modele: modele || null }),
    });

    if (!reponse.ok) {
      const corps = await reponse.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de créer le questionnaire.");
      return;
    }

    const cree = await reponse.json();

    if (modele) {
      const questionsModele = MODELES.find((m) => m.cle === modele)?.questions ?? [];
      for (const [index, question] of questionsModele.entries()) {
        await fetch(`/api/questionnaires/${cree.id}/questions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...question, ordre: index }),
        });
      }
    }

    router.push(`/questionnaires/${cree.id}`);
  }

  return (
    <main>
      <h1>Nouveau questionnaire</h1>
      <form onSubmit={soumettre}>
        <label>
          Titre
          <input
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
            required
          />
        </label>
        <label>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>Partir d&apos;un modèle (facultatif)</legend>
          <label>
            <input
              type="radio"
              name="modele"
              value=""
              checked={modele === ""}
              onChange={() => setModele("")}
            />
            Vierge
          </label>
          {MODELES.map((m) => (
            <label key={m.cle}>
              <input
                type="radio"
                name="modele"
                value={m.cle}
                checked={modele === m.cle}
                onChange={() => setModele(m.cle)}
              />
              {m.nom} — {m.description}
            </label>
          ))}
        </fieldset>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
