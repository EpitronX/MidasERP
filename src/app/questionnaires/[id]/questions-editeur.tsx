"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { questionnaireQuestions } from "@/db/schema-metier";

type Question = InferSelectModel<typeof questionnaireQuestions>;

const TYPES = [
  { valeur: "texte_court", libelle: "Texte court" },
  { valeur: "texte_long", libelle: "Texte long" },
  { valeur: "choix_unique", libelle: "Choix unique" },
  { valeur: "choix_multiple", libelle: "Choix multiple" },
  { valeur: "echelle", libelle: "Échelle" },
  { valeur: "oui_non", libelle: "Oui / Non" },
] as const;

const BESOIN_OPTIONS = new Set(["choix_unique", "choix_multiple"]);

function libelleType(type: string): string {
  return TYPES.find((t) => t.valeur === type)?.libelle ?? type;
}

function optionsEnListe(options: string | null): string[] {
  if (!options) return [];
  try {
    const parsed = JSON.parse(options);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export default function QuestionsEditeur({
  questionnaireId,
  questionsInitiales,
}: {
  questionnaireId: string;
  questionsInitiales: Question[];
}) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);

  const [type, setType] = useState<(typeof TYPES)[number]["valeur"]>("texte_court");
  const [libelle, setLibelle] = useState("");
  const [obligatoire, setObligatoire] = useState(false);
  const [optionsTexte, setOptionsTexte] = useState("");
  const [echelleMin, setEchelleMin] = useState(1);
  const [echelleMax, setEchelleMax] = useState(5);

  async function ajouterQuestion(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const corps: Record<string, unknown> = { type, libelle, obligatoire };
    if (BESOIN_OPTIONS.has(type)) {
      corps.options = optionsTexte
        .split("\n")
        .map((o) => o.trim())
        .filter(Boolean);
    }
    if (type === "echelle") {
      corps.echelleMin = echelleMin;
      corps.echelleMax = echelleMax;
    }

    const response = await fetch(
      `/api/questionnaires/${questionnaireId}/questions`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      },
    );

    if (!response.ok) {
      const donnees = await response.json().catch(() => null);
      setErreur(donnees?.error ?? "Impossible d'ajouter la question.");
      return;
    }

    setLibelle("");
    setOptionsTexte("");
    setObligatoire(false);
    router.refresh();
  }

  async function supprimerQuestion(questionId: string) {
    if (!window.confirm("Supprimer cette question ?")) return;

    const response = await fetch(
      `/api/questionnaires/${questionnaireId}/questions/${questionId}`,
      { method: "DELETE" },
    );

    if (!response.ok) {
      setErreur("Impossible de supprimer cette question.");
      return;
    }

    router.refresh();
  }

  async function deplacer(index: number, direction: -1 | 1) {
    const cible = questionsInitiales[index + direction];
    const courante = questionsInitiales[index];
    if (!cible) return;

    setErreur(null);

    const patch = async (question: Question, ordre: number) =>
      fetch(`/api/questionnaires/${questionnaireId}/questions/${question.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: question.type,
          libelle: question.libelle,
          obligatoire: question.obligatoire,
          options: optionsEnListe(question.options),
          echelleMin: question.echelleMin ?? undefined,
          echelleMax: question.echelleMax ?? undefined,
          ordre,
        }),
      });

    const [r1, r2] = await Promise.all([
      patch(courante, cible.ordre),
      patch(cible, courante.ordre),
    ]);

    if (!r1.ok || !r2.ok) {
      setErreur("Impossible de réordonner les questions.");
      return;
    }

    router.refresh();
  }

  return (
    <>
      {erreur && <p role="alert">{erreur}</p>}

      {questionsInitiales.length === 0 && <p>Aucune question pour l&apos;instant.</p>}

      {questionsInitiales.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Question</th>
              <th>Type</th>
              <th>Obligatoire</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {questionsInitiales.map((question, index) => (
              <tr key={question.id}>
                <td>
                  {question.libelle}
                  {BESOIN_OPTIONS.has(question.type) && (
                    <div>
                      Options : {optionsEnListe(question.options).join(", ")}
                    </div>
                  )}
                  {question.type === "echelle" && (
                    <div>
                      De {question.echelleMin} à {question.echelleMax}
                    </div>
                  )}
                </td>
                <td>{libelleType(question.type)}</td>
                <td>{question.obligatoire ? "Oui" : "Non"}</td>
                <td>
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => deplacer(index, -1)}
                  >
                    ↑
                  </button>{" "}
                  <button
                    type="button"
                    disabled={index === questionsInitiales.length - 1}
                    onClick={() => deplacer(index, 1)}
                  >
                    ↓
                  </button>{" "}
                  <button type="button" onClick={() => supprimerQuestion(question.id)}>
                    Supprimer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>Ajouter une question</h3>
      <form onSubmit={ajouterQuestion}>
        <label>
          Libellé
          <input value={libelle} onChange={(e) => setLibelle(e.target.value)} required />
        </label>
        <label>
          Type
          <select
            value={type}
            onChange={(e) => setType(e.target.value as typeof type)}
          >
            {TYPES.map((t) => (
              <option key={t.valeur} value={t.valeur}>
                {t.libelle}
              </option>
            ))}
          </select>
        </label>
        {BESOIN_OPTIONS.has(type) && (
          <label>
            Options (une par ligne)
            <textarea
              value={optionsTexte}
              onChange={(e) => setOptionsTexte(e.target.value)}
              placeholder={"Oui\nNon"}
            />
          </label>
        )}
        {type === "echelle" && (
          <>
            <label>
              Minimum
              <input
                type="number"
                value={echelleMin}
                onChange={(e) => setEchelleMin(Number(e.target.value))}
              />
            </label>
            <label>
              Maximum
              <input
                type="number"
                value={echelleMax}
                onChange={(e) => setEchelleMax(Number(e.target.value))}
              />
            </label>
          </>
        )}
        <label>
          <input
            type="checkbox"
            checked={obligatoire}
            onChange={(e) => setObligatoire(e.target.checked)}
          />
          Obligatoire
        </label>
        <button type="submit">Ajouter la question</button>
      </form>
    </>
  );
}
