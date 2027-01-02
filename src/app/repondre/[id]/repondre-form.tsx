"use client";

import { useEffect, useState } from "react";
import type { InferSelectModel } from "drizzle-orm";
import type { questionsQuestionnaire } from "@/db/schema-metier";

type Question = InferSelectModel<typeof questionsQuestionnaire>;

function optionsListe(options: string | null): string[] {
  return (options ?? "").split("\n").map((o) => o.trim()).filter(Boolean);
}

function idQuestion(questionId: string) {
  return `question-${questionId}`;
}

function idOption(questionId: string, index: number) {
  return `question-${questionId}-option-${index}`;
}

function estEmailValide(valeur: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valeur);
}

type ErreurChamp = {
  message: string;
  cibleId: string;
  libelle: string;
};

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
  const [erreurServeur, setErreurServeur] = useState<string | null>(null);
  const [erreursChamps, setErreursChamps] = useState<Record<string, ErreurChamp>>({});
  const [envoye, setEnvoye] = useState(false);
  const [tentative, setTentative] = useState(0);

  function definir(id: string, valeur: string | string[]) {
    setValeurs((precedent) => ({ ...precedent, [id]: valeur }));
    setErreursChamps((precedent) => {
      if (!precedent[id]) return precedent;
      const suivant = { ...precedent };
      delete suivant[id];
      return suivant;
    });
  }

  function definirRepondantNom(valeur: string) {
    setRepondantNom(valeur);
    setErreursChamps((precedent) => {
      if (!precedent["repondant-nom"]) return precedent;
      const suivant = { ...precedent };
      delete suivant["repondant-nom"];
      return suivant;
    });
  }

  function definirRepondantEmail(valeur: string) {
    setRepondantEmail(valeur);
    setErreursChamps((precedent) => {
      if (!precedent["repondant-email"]) return precedent;
      const suivant = { ...precedent };
      delete suivant["repondant-email"];
      return suivant;
    });
  }

  useEffect(() => {
    if (tentative === 0) return;
    const premier = Object.values(erreursChamps)[0];
    if (premier) {
      document.getElementById(premier.cibleId)?.focus();
    }
  }, [tentative, erreursChamps]);

  function valider(): Record<string, ErreurChamp> {
    const prochaines: Record<string, ErreurChamp> = {};

    for (const question of questions) {
      const id = idQuestion(question.id);
      const valeur = valeurs[question.id];

      if (question.type === "choix_multiple") {
        const selection = Array.isArray(valeur) ? valeur : [];
        if (question.obligatoire && selection.length === 0) {
          prochaines[question.id] = {
            message: "Veuillez sélectionner au moins une option.",
            cibleId: idOption(question.id, 0),
            libelle: question.libelle,
          };
        }
        continue;
      }

      if (question.type === "choix_unique" || question.type === "echelle") {
        const texte = typeof valeur === "string" ? valeur.trim() : "";
        if (question.obligatoire && !texte) {
          prochaines[question.id] = {
            message: "Veuillez sélectionner une option.",
            cibleId: idOption(question.id, 0),
            libelle: question.libelle,
          };
        }
        continue;
      }

      const texte = typeof valeur === "string" ? valeur.trim() : "";
      if (question.obligatoire && !texte) {
        prochaines[question.id] = {
          message: "Ce champ est obligatoire.",
          cibleId: id,
          libelle: question.libelle,
        };
        continue;
      }

      if (question.type === "email" && texte && !estEmailValide(texte)) {
        prochaines[question.id] = {
          message: "Veuillez saisir une adresse e-mail valide (exemple : nom@domaine.fr).",
          cibleId: id,
          libelle: question.libelle,
        };
      }
    }

    const emailRepondant = repondantEmail.trim();
    if (emailRepondant && !estEmailValide(emailRepondant)) {
      prochaines["repondant-email"] = {
        message: "Veuillez saisir une adresse e-mail valide (exemple : nom@domaine.fr).",
        cibleId: "repondant-email",
        libelle: "Votre e-mail (facultatif)",
      };
    }

    return prochaines;
  }

  async function soumettre(evenement: React.FormEvent) {
    evenement.preventDefault();
    setErreurServeur(null);

    const prochainesErreurs = valider();
    setErreursChamps(prochainesErreurs);

    if (Object.keys(prochainesErreurs).length > 0) {
      setTentative((t) => t + 1);
      return;
    }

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
      setErreurServeur(corps?.error ?? "Impossible d'envoyer vos réponses.");
      return;
    }

    setEnvoye(true);
  }

  if (envoye) {
    return <p role="status">Merci, votre réponse a bien été enregistrée.</p>;
  }

  const listeErreurs = Object.entries(erreursChamps);

  return (
    <form onSubmit={soumettre} noValidate>
      {listeErreurs.length > 0 && (
        <div role="alert" aria-labelledby="resume-erreurs-titre" tabIndex={-1}>
          <h2 id="resume-erreurs-titre">Il y a un problème</h2>
          <ul>
            {listeErreurs.map(([cle, erreur]) => (
              <li key={cle}>
                <a href={`#${erreur.cibleId}`}>
                  {erreur.libelle} : {erreur.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {erreurServeur && <p role="alert">{erreurServeur}</p>}

      {questions.map((question) => {
        const options = optionsListe(question.options);
        const id = idQuestion(question.id);
        const erreurChamp = erreursChamps[question.id];
        const erreurId = `${id}-erreur`;
        const valeurTexte = typeof valeurs[question.id] === "string" ? (valeurs[question.id] as string) : "";
        const valeurMultiple = Array.isArray(valeurs[question.id]) ? (valeurs[question.id] as string[]) : [];

        if (question.type === "choix_unique" || question.type === "choix_multiple" || question.type === "echelle") {
          const optionsAffichees =
            question.type === "echelle"
              ? (() => {
                  const [min, max] = [Number(options[0] ?? "1"), Number(options[1] ?? "5")];
                  return Array.from({ length: Math.max(max - min + 1, 1) }, (_, i) => String(min + i));
                })()
              : options;

          return (
            <fieldset
              key={question.id}
              aria-describedby={erreurChamp ? erreurId : undefined}
            >
              <legend>
                {question.libelle}
                {question.obligatoire && " *"}
              </legend>
              {erreurChamp && (
                <p id={erreurId} role="alert">
                  {erreurChamp.message}
                </p>
              )}
              {optionsAffichees.map((option, index) => {
                const optionId = idOption(question.id, index);
                if (question.type === "choix_multiple") {
                  return (
                    <div key={optionId}>
                      <input
                        id={optionId}
                        type="checkbox"
                        name={id}
                        value={option}
                        checked={valeurMultiple.includes(option)}
                        onChange={(e) => {
                          const actuel = valeurMultiple;
                          definir(
                            question.id,
                            e.target.checked
                              ? [...actuel, option]
                              : actuel.filter((v) => v !== option),
                          );
                        }}
                        aria-invalid={erreurChamp ? true : undefined}
                        aria-describedby={erreurChamp ? erreurId : undefined}
                      />
                      <label htmlFor={optionId}>{option}</label>
                    </div>
                  );
                }

                return (
                  <div key={optionId}>
                    <input
                      id={optionId}
                      type="radio"
                      name={id}
                      value={option}
                      checked={valeurTexte === option}
                      onChange={() => definir(question.id, option)}
                      aria-invalid={erreurChamp ? true : undefined}
                      aria-describedby={erreurChamp ? erreurId : undefined}
                    />
                    <label htmlFor={optionId}>{option}</label>
                  </div>
                );
              })}
            </fieldset>
          );
        }

        const estZoneTexte = question.type === "texte_long";
        const typeInput =
          question.type === "email" ? "email" : question.type === "date" ? "date" : "text";

        return (
          <div key={question.id}>
            <label htmlFor={id}>
              {question.libelle}
              {question.obligatoire && " *"}
            </label>
            {erreurChamp && (
              <p id={erreurId} role="alert">
                {erreurChamp.message}
              </p>
            )}
            {estZoneTexte ? (
              <textarea
                id={id}
                name={id}
                value={valeurTexte}
                aria-invalid={erreurChamp ? true : undefined}
                aria-describedby={erreurChamp ? erreurId : undefined}
                onChange={(e) => definir(question.id, e.target.value)}
              />
            ) : (
              <input
                id={id}
                name={id}
                type={typeInput}
                value={valeurTexte}
                aria-invalid={erreurChamp ? true : undefined}
                aria-describedby={erreurChamp ? erreurId : undefined}
                onChange={(e) => definir(question.id, e.target.value)}
              />
            )}
          </div>
        );
      })}

      <div>
        <label htmlFor="repondant-nom">Votre nom (facultatif)</label>
        <input
          id="repondant-nom"
          name="repondant-nom"
          type="text"
          value={repondantNom}
          onChange={(e) => definirRepondantNom(e.target.value)}
          autoComplete="name"
        />
      </div>
      <div>
        <label htmlFor="repondant-email">Votre e-mail (facultatif)</label>
        {erreursChamps["repondant-email"] && (
          <p id="repondant-email-erreur" role="alert">
            {erreursChamps["repondant-email"].message}
          </p>
        )}
        <input
          id="repondant-email"
          name="repondant-email"
          type="email"
          value={repondantEmail}
          onChange={(e) => definirRepondantEmail(e.target.value)}
          aria-invalid={erreursChamps["repondant-email"] ? true : undefined}
          aria-describedby={
            erreursChamps["repondant-email"] ? "repondant-email-erreur" : undefined
          }
          autoComplete="email"
        />
      </div>

      <button type="submit">Envoyer</button>
    </form>
  );
}
