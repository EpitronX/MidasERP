"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { questionnaires } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Questionnaire = InferSelectModel<typeof questionnaires>;

const STATUTS = [
  { valeur: "brouillon", libelle: "Brouillon" },
  { valeur: "publie", libelle: "Publié" },
  { valeur: "ferme", libelle: "Fermé" },
];

export default function QuestionnaireForm({
  questionnaire,
}: {
  questionnaire: Questionnaire;
}) {
  const router = useRouter();
  const [titre, setTitre] = useState(questionnaire.titre);
  const [description, setDescription] = useState(
    questionnaire.description ?? "",
  );
  const [statut, setStatut] = useState(questionnaire.statut);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/questionnaires/${questionnaire.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titre, description, statut }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer le questionnaire.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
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
      <label>
        Statut
        <select value={statut} onChange={(e) => setStatut(e.target.value as typeof statut)}>
          {STATUTS.map((s) => (
            <option key={s.valeur} value={s.valeur}>
              {s.libelle}
            </option>
          ))}
        </select>
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/questionnaires/${questionnaire.id}`}
        redirectionApres="/questionnaires"
      />
    </form>
  );
}
