"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { questionnaireQuestions } from "@/db/schema-metier";

type Question = InferSelectModel<typeof questionnaireQuestions>;

function optionsEnListe(options: string | null): string[] {
  if (!options) return [];
  try {
    const parsed = JSON.parse(options);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export default function RepondreForm({
  questionnaireId,
  questions,
}: {
  questionnaireId: string;
  questions: Question[];
}) {
  const router = useRouter();
  const [valeurs, setValeurs] = useState<Record<string, string | string[]>>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);

  function fixerValeur(questionId: string, valeur: string | string[]) {
    setValeurs((precedent) => ({ ...precedent, [questionId]: valeur }));
  }

  function basculerChoixMultiple(questionId: string, option: string) {
    setValeurs((precedent) => {
      const actuel = Array.isArray(precedent[questionId])
        ? (precedent[questionId] as string[])
        : [];
      const suivant = actuel.includes(option)
        ? actuel.filter((o) => o !== option)
        : [...actuel, option];
      return { ...precedent, [questionId]: suivant };
    });
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const corpsValeurs = questions.map((question) => {
      const brut = valeurs[question.id];
      const valeur = Array.isArray(brut) ? JSON.stringify(brut) : brut ?? "";
      return { questionId: question.id, valeur };
    });

    const response = await fetch(
      `/api/questionnaires/${questionnaireId}/reponses`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ valeurs: corpsValeurs }),
      },
    );

    if (!response.ok) {
      const donnees = await response.json().catch(() => null);
      setErreur(donnees?.error ?? "Impossible d'envoyer vos réponses.");
      return;
    }

    setEnvoye(true);
    router.refresh();
  }

  if (envoye) {
    return <p>Merci, votre réponse a bien été enregistrée.</p>;
  }

  return (
    <form onSubmit={soumettre}>
      {questions.map((question) => (
        <label key={question.id}>
          {question.libelle}
          {question.obligatoire ? " *" : ""}
          {(question.type === "texte_court" || question.type === "texte_long") &&
            (question.type === "texte_court" ? (
              <input
                value={(valeurs[question.id] as string) ?? ""}
                onChange={(e) => fixerValeur(question.id, e.target.value)}
                required={question.obligatoire}
              />
            ) : (
              <textarea
                value={(valeurs[question.id] as string) ?? ""}
                onChange={(e) => fixerValeur(question.id, e.target.value)}
                required={question.obligatoire}
              />
            ))}
          {question.type === "choix_unique" && (
            <select
              value={(valeurs[question.id] as string) ?? ""}
              onChange={(e) => fixerValeur(question.id, e.target.value)}
              required={question.obligatoire}
            >
              <option value="" disabled>
                Choisir
              </option>
              {optionsEnListe(question.options).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          )}
          {question.type === "choix_multiple" &&
            optionsEnListe(question.options).map((option) => (
              <span key={option} style={{ display: "block" }}>
                <input
                  type="checkbox"
                  checked={
                    Array.isArray(valeurs[question.id]) &&
                    (valeurs[question.id] as string[]).includes(option)
                  }
                  onChange={() => basculerChoixMultiple(question.id, option)}
                />{" "}
                {option}
              </span>
            ))}
          {question.type === "echelle" && (
            <select
              value={(valeurs[question.id] as string) ?? ""}
              onChange={(e) => fixerValeur(question.id, e.target.value)}
              required={question.obligatoire}
            >
              <option value="" disabled>
                Choisir
              </option>
              {Array.from(
                {
                  length:
                    (question.echelleMax ?? 5) - (question.echelleMin ?? 1) + 1,
                },
                (_, i) => (question.echelleMin ?? 1) + i,
              ).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          )}
          {question.type === "oui_non" && (
            <select
              value={(valeurs[question.id] as string) ?? ""}
              onChange={(e) => fixerValeur(question.id, e.target.value)}
              required={question.obligatoire}
            >
              <option value="" disabled>
                Choisir
              </option>
              <option value="oui">Oui</option>
              <option value="non">Non</option>
            </select>
          )}
        </label>
      ))}
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Envoyer mes réponses</button>
    </form>
  );
}
