"use client";

import { useEffect, useState } from "react";

type StatistiqueChoix = {
  questionId: string;
  libelle: string;
  type: string;
  decompte: { valeur: string; nombre: number }[];
  moyenne?: number | null;
};
type StatistiqueTexte = {
  questionId: string;
  libelle: string;
  type: string;
  reponses: string[];
};
type Statistique = StatistiqueChoix | StatistiqueTexte;

export default function StatistiquesQuestionnaire({
  questionnaireId,
}: {
  questionnaireId: string;
}) {
  const [nombreReponses, setNombreReponses] = useState<number | null>(null);
  const [statistiques, setStatistiques] = useState<Statistique[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/questionnaires/${questionnaireId}/statistiques`)
      .then(async (reponse) => {
        if (!reponse.ok) {
          setErreur("Vous n'avez pas accès à ces statistiques.");
          return;
        }
        const corps = await reponse.json();
        setNombreReponses(corps.nombreReponses);
        setStatistiques(corps.statistiques);
      })
      .catch(() => setErreur("Impossible de charger les statistiques."));
  }, [questionnaireId]);

  if (erreur) return <p role="alert">{erreur}</p>;
  if (nombreReponses === null) return <p>Chargement...</p>;

  return (
    <div>
      <p>{nombreReponses} réponse(s) au total.</p>
      {statistiques.map((statistique) => (
        <section key={statistique.questionId}>
          <h2>{statistique.libelle}</h2>
          {"decompte" in statistique ? (
            <>
            {typeof statistique.moyenne === "number" && (
              <p>Moyenne : {statistique.moyenne.toFixed(1)}</p>
            )}
            <ul className="statistique-questionnaire__barres">
              {statistique.decompte.map(({ valeur, nombre }) => (
                <li key={valeur}>
                  <span>{valeur}</span>
                  <span
                    className="statistique-questionnaire__barre"
                    style={{
                      width: `${nombreReponses > 0 ? Math.round((nombre / nombreReponses) * 100) : 0}%`,
                    }}
                  />
                  <span>{nombre}</span>
                </li>
              ))}
              {statistique.decompte.length === 0 && <li>Aucune réponse.</li>}
            </ul>
            </>
          ) : (
            <ul>
              {statistique.reponses.map((reponse, index) => (
                <li key={index}>{reponse}</li>
              ))}
              {statistique.reponses.length === 0 && <li>Aucune réponse.</li>}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
