"use client";

import { useState } from "react";
import type { InferSelectModel } from "drizzle-orm";
import type { questionsQuestionnaire } from "@/db/schema-metier";

type Question = InferSelectModel<typeof questionsQuestionnaire>;

function optionsListe(options: string | null): string[] {
  return (options ?? "").split("\n").map((o) => o.trim()).filter(Boolean);
}

export default function RepondreForm({
  questionnaireId,
  questions,
}: {
  questionnaireId: string;
  questions: Question[];
}) {
  const [valeurs, setValeurs] = useState<Record<string, string | string[]>>({});
  const [repondantNom, setRepondantNom] = useState("");
  const [repondantEmail, setRepondantEmail] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);

  function definir(id: string, valeur: string | string[]) {
    setValeurs({ ...valeurs, [id]: valeur });
  }

  async function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreur(null);

    const reponse = await fetch(`/api/questionnaires/${questionnaireId}/reponses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        repondantNom: repondantNom || null,
        repondantEmail: repondantEmail || null,
        reponses: valeurs,
      }),
    });

    if (!reponse.ok) {
      const corps = await reponse.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'envoyer vos réponses.");
      return;
    }

    setEnvoye(true);
  }

  if (envoye) {
    return <p>Merci, votre réponse a bien été enregistrée.</p>;
  }

  return (
    <form onSubmit={soumettre}>
      {questions.map((question) => {
        const options = optionsListe(question.options);
        return (
          <div key={question.id}>
            <label>
              {question.libelle}
              {question.obligatoire && " *"}
            </label>

            {(question.type === "texte_court" || question.type === "email") && (
              <input
                type={question.type === "email" ? "email" : "text"}
                required={question.obligatoire}
                onChange={(e) => definir(question.id, e.target.value)}
              />
            )}

            {question.type === "texte_long" && (
              <textarea
                required={question.obligatoire}
                onChange={(e) => definir(question.id, e.target.value)}
              />
            )}

            {question.type === "date" && (
              <input
                type="date"
                required={question.obligatoire}
                onChange={(e) => definir(question.id, e.target.value)}
              />
            )}

            {question.type === "choix_unique" && (
              <div>
                {options.map((option) => (
                  <label key={option}>
                    <input
                      type="radio"
                      name={question.id}
                      required={question.obligatoire}
                      onChange={() => definir(question.id, option)}
                    />
                    {option}
                  </label>
                ))}
              </div>
            )}

            {question.type === "choix_multiple" && (
              <div>
                {options.map((option) => (
                  <label key={option}>
                    <input
                      type="checkbox"
                      onChange={(e) => {
                        const actuel = (valeurs[question.id] as string[]) ?? [];
                        definir(
                          question.id,
                          e.target.checked
                            ? [...actuel, option]
                            : actuel.filter((v) => v !== option),
                        );
                      }}
                    />
                    {option}
                  </label>
                ))}
              </div>
            )}

            {question.type === "echelle" && (
              <div>
                {(() => {
                  const [min, max] = [
                    Number(options[0] ?? "1"),
                    Number(options[1] ?? "5"),
                  ];
                  const valeursEchelle = Array.from(
                    { length: Math.max(max - min + 1, 1) },
                    (_, i) => String(min + i),
                  );
                  return valeursEchelle.map((valeur) => (
                    <label key={valeur}>
                      <input
                        type="radio"
                        name={question.id}
                        required={question.obligatoire}
                        onChange={() => definir(question.id, valeur)}
                      />
                      {valeur}
                    </label>
                  ));
                })()}
              </div>
            )}
          </div>
        );
      })}

      <label>
        Votre nom (facultatif)
        <input value={repondantNom} onChange={(e) => setRepondantNom(e.target.value)} />
      </label>
      <label>
        Votre e-mail (facultatif)
        <input
          type="email"
          value={repondantEmail}
          onChange={(e) => setRepondantEmail(e.target.value)}
        />
      </label>

      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Envoyer</button>
    </form>
  );
}
