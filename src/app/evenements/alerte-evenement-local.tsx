"use client";

import { useEffect, useState } from "react";

type EvenementLocal = {
  id: string;
  nom: string;
  ville: string;
  dateDebut: string;
  dateFin: string;
  source: string | null;
};

// Marge autour de la date choisie pour signaler un recoupement (un
// événement majeur local qui commence la veille ou se termine le
// lendemain reste pertinent pour l'affluence).
const MARGE_JOURS = 1;

function recoupe(date: string, evenement: EvenementLocal): boolean {
  const cible = new Date(date).getTime();
  const debut = new Date(evenement.dateDebut).getTime() - MARGE_JOURS * 86400000;
  const fin = new Date(evenement.dateFin).getTime() + MARGE_JOURS * 86400000;
  return cible >= debut && cible <= fin;
}

// Indicateur contextuel (Alerte Événements Majeurs Locaux) : recoupe la
// date choisie avec le référentiel entretenu par l'équipe
// (evenementsLocauxReference). Silencieux si la liste est vide ou si
// aucune date n'est encore saisie.
export default function AlerteEvenementLocal({ date }: { date: string }) {
  const [liste, setListe] = useState<EvenementLocal[] | null>(null);

  useEffect(() => {
    fetch("/api/evenements-locaux")
      .then((r) => (r.ok ? r.json() : []))
      .then(setListe)
      .catch(() => setListe([]));
  }, []);

  if (!date || !liste || liste.length === 0) return null;

  const correspondances = liste.filter((e) => recoupe(date, e));
  if (correspondances.length === 0) return null;

  return (
    <p role="status" className="evenements__alerte-locale">
      Attention, cette date recoupe : {" "}
      {correspondances.map((e) => `${e.nom} (${e.ville})`).join(", ")}. Cela
      peut affecter l&apos;affluence ou l&apos;accès.
    </p>
  );
}
