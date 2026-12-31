"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { questionnaires, questionsQuestionnaire } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Questionnaire = InferSelectModel<typeof questionnaires>;
type Question = InferSelectModel<typeof questionsQuestionnaire>;

const TYPES_QUESTION: { valeur: Question["type"]; libelle: string }[] = [
  { valeur: "texte_court", libelle: "Texte court" },
  { valeur: "texte_long", libelle: "Texte long" },
  { valeur: "choix_unique", libelle: "Choix unique" },
  { valeur: "choix_multiple", libelle: "Choix multiple" },
  { valeur: "echelle", libelle: "Échelle (bornes)" },
  { valeur: "date", libelle: "Date" },
  { valeur: "email", libelle: "E-mail" },
];

const TYPES_AVEC_OPTIONS = new Set(["choix_unique", "choix_multiple", "echelle"]);

export default function QuestionnaireBuilder({
  questionnaire,
  questionsInitiales,
  lienReponse,
  peutSupprimer = true,
}: {
  questionnaire: Questionnaire;
  questionsInitiales: Question[];
  lienReponse: string;
  /** Droit `questionnaires/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [statut, setStatut] = useState(questionnaire.statut);
  const [accesPublic, setAccesPublic] = useState(questionnaire.accesPublic);
  const [questions, setQuestions] = useState(questionsInitiales);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrerParametres() {
    setErreur(null);
    const reponse = await fetch(`/api/questionnaires/${questionnaire.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titre: questionnaire.titre,
        description: questionnaire.description,
        statut,
        accesPublic,
        modele: questionnaire.modele,
      }),
    });
    if (!reponse.ok) {
      const corps = await reponse.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer.");
      return;
    }
    router.refresh();
  }

  async function ajouterQuestion() {
    const reponse = await fetch(`/api/questionnaires/${questionnaire.id}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "texte_court",
        libelle: "Nouvelle question",
        obligatoire: false,
        ordre: questions.length,
      }),
    });
    if (!reponse.ok) {
      setErreur("Impossible d'ajouter la question.");
      return;
    }
    const creee = await reponse.json();
    setQuestions([...questions, creee]);
  }

  async function modifierQuestion(id: string, champs: Partial<Question>) {
    const question = questions.find((q) => q.id === id);
    if (!question) return;
    const miseAJour = { ...question, ...champs };
    setQuestions(questions.map((q) => (q.id === id ? miseAJour : q)));

    const reponse = await fetch(
      `/api/questionnaires/${questionnaire.id}/questions/${id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: miseAJour.type,
          libelle: miseAJour.libelle,
          obligatoire: miseAJour.obligatoire,
          ordre: miseAJour.ordre,
          options: miseAJour.options,
        }),
      },
    );
    if (!reponse.ok) {
      setErreur("Impossible d'enregistrer la question.");
    }
  }

  async function supprimerQuestion(id: string) {
    if (!window.confirm("Supprimer cette question ?")) return;
    const reponse = await fetch(
      `/api/questionnaires/${questionnaire.id}/questions/${id}`,
      { method: "DELETE" },
    );
    if (!reponse.ok) {
      setErreur("Impossible de supprimer la question.");
      return;
    }
    setQuestions(questions.filter((q) => q.id !== id));
  }

  return (
    <div>
      <section>
        <h2>Paramètres</h2>
        <label>
          Statut
          <select
            value={statut}
            onChange={(e) => setStatut(e.target.value as Questionnaire["statut"])}
          >
            <option value="brouillon">Brouillon</option>
            <option value="publie">Publié</option>
            <option value="archive">Archivé</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={accesPublic}
            onChange={(e) => setAccesPublic(e.target.checked)}
          />
          Accès public (réponse possible sans connexion)
        </label>
        <button type="button" onClick={enregistrerParametres}>
          Enregistrer les paramètres
        </button>
        {erreur && <p role="alert">{erreur}</p>}
        {statut === "publie" && accesPublic && (
          <p>
            Lien de réponse à partager : <code>{lienReponse}</code>
          </p>
        )}
        <p>
          <Link href={`/questionnaires/${questionnaire.id}/statistiques`}>
            Voir les statistiques
          </Link>
        </p>
      </section>

      <section>
        <h2>Questions</h2>
        {questions.map((question) => (
          <fieldset key={question.id}>
            <label>
              Libellé
              <input
                value={question.libelle}
                onChange={(e) =>
                  modifierQuestion(question.id, { libelle: e.target.value })
                }
              />
            </label>
            <label>
              Type
              <select
                value={question.type}
                onChange={(e) =>
                  modifierQuestion(question.id, {
                    type: e.target.value as Question["type"],
                  })
                }
              >
                {TYPES_QUESTION.map((t) => (
                  <option key={t.valeur} value={t.valeur}>
                    {t.libelle}
                  </option>
                ))}
              </select>
            </label>
            {TYPES_AVEC_OPTIONS.has(question.type) && (
              <label>
                Options (une par ligne ; échelle : deux bornes, ex. 1 puis 5)
                <textarea
                  value={question.options ?? ""}
                  onChange={(e) =>
                    modifierQuestion(question.id, { options: e.target.value })
                  }
                />
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={question.obligatoire}
                onChange={(e) =>
                  modifierQuestion(question.id, { obligatoire: e.target.checked })
                }
              />
              Obligatoire
            </label>
            <button type="button" onClick={() => supprimerQuestion(question.id)}>
              Supprimer la question
            </button>
          </fieldset>
        ))}
        <button type="button" onClick={ajouterQuestion}>
          Ajouter une question
        </button>
      </section>

      <BoutonSuppression
        url={`/api/questionnaires/${questionnaire.id}`}
        redirectionApres="/questionnaires"
        libelle="Supprimer le questionnaire"
        confirmation="Supprimer ce questionnaire et toutes ses réponses ?"
        afficher={peutSupprimer}
      />
    </div>
  );
}
