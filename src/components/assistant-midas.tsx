"use client";

import { useState } from "react";

// Panneau latéral "Assistant MIDAS" (règle 3 de la demande). Lecture
// seule dans cette première version : le copilote répond à des
// questions d'analyse en s'appuyant sur les outils MCP (trésorerie,
// URSSAF, remplissage, impayés), sans jamais écrire en base depuis ce
// panneau. Un futur moteur de suggestions avec actions à valider
// (brouillon de relance, etc.) viendra dans une étape ultérieure.
export default function AssistantMidas() {
  const [question, setQuestion] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [reponse, setReponse] = useState<string | null>(null);
  const [outilsAppeles, setOutilsAppeles] = useState<string[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);

  async function poserQuestion(evenement: React.FormEvent) {
    evenement.preventDefault();
    if (!question.trim() || enCours) return;

    setEnCours(true);
    setErreur(null);
    setReponse(null);

    try {
      const reponseHttp = await fetch("/api/copilote/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const corps = await reponseHttp.json();

      if (!reponseHttp.ok) {
        setErreur(corps.error ?? "Le copilote n'a pas pu répondre.");
        return;
      }

      setReponse(corps.reponse);
      setOutilsAppeles(corps.outilsAppeles ?? []);
    } catch {
      setErreur("Impossible de contacter le copilote IA.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <aside className="assistant-midas" aria-label="Assistant MIDAS">
      <h2>Assistant MIDAS</h2>
      <p className="assistant-midas__note">
        Copilote d&apos;analyse local (lecture seule). Posez une question sur
        la trésorerie, les cotisations, le remplissage d&apos;un événement ou
        les impayés.
      </p>

      <form onSubmit={poserQuestion} className="assistant-midas__formulaire">
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ex. : Quel est notre runway de trésorerie en ce moment ?"
          rows={3}
          maxLength={2000}
        />
        <button type="submit" disabled={enCours || !question.trim()}>
          {enCours ? "Analyse en cours…" : "Demander"}
        </button>
      </form>

      {erreur && <p className="assistant-midas__erreur">{erreur}</p>}

      {reponse && (
        <div className="assistant-midas__reponse">
          <p>{reponse}</p>
          {outilsAppeles.length > 0 && (
            <p className="assistant-midas__outils">
              Outils consultés : {outilsAppeles.join(", ")}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}
