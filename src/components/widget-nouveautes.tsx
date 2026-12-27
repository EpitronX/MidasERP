"use client";

import { useEffect, useState } from "react";

type EntreeNouveaute = {
  version: string;
  date: string;
  titre: string;
  description: string;
};

type Reponse = { entrees: EntreeNouveaute[]; nonLues: boolean };

// Widget discret "Nouveautés" (barre de navigation) : un point d'alerte
// tant que l'utilisateur n'a pas ouvert le panneau depuis la dernière
// version livrée (voir src/lib/nouveautes.ts et /api/nouveautes).
export default function WidgetNouveautes() {
  const [donnees, setDonnees] = useState<Reponse | null>(null);
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => {
    fetch("/api/nouveautes")
      .then((r) => (r.ok ? r.json() : null))
      .then(setDonnees)
      .catch(() => {});
  }, []);

  function basculer() {
    const prochainEtat = !ouvert;
    setOuvert(prochainEtat);
    if (prochainEtat && donnees?.nonLues) {
      fetch("/api/nouveautes", { method: "POST" }).catch(() => {});
      setDonnees({ ...donnees, nonLues: false });
    }
  }

  if (!donnees) return null;

  return (
    <div className="widget-nouveautes">
      <button
        type="button"
        onClick={basculer}
        className="widget-nouveautes__bouton"
        aria-expanded={ouvert}
      >
        Nouveautés
        {donnees.nonLues && (
          <span className="widget-nouveautes__point" aria-label="nouveautés non lues" />
        )}
      </button>
      {ouvert && (
        <div className="widget-nouveautes__panneau" role="dialog" aria-label="Nouveautés">
          <ul>
            {donnees.entrees.map((entree, index) => (
              <li key={`${entree.version}-${index}`}>
                <strong>{entree.titre}</strong>
                <span className="widget-nouveautes__version">
                  {entree.version} · {entree.date}
                </span>
                <p>{entree.description}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
