"use client";

import { useEffect, useState } from "react";

type Seuil = {
  type: "micro_entreprise" | "franchise_tva_base" | "franchise_tva_majore";
  seuil: number;
  depasse: boolean;
  tauxAtteint: number;
};

type Donnees = {
  annee: number;
  lignes: {
    date: string;
    origine: string;
    montant: string;
    justificatif: string;
    cumulAnnuel: string;
  }[];
  totalAnnuel: string;
  cotisationsUrssaf: {
    taux: number;
    montantCotisations: string;
    montantNet: string;
  };
  seuils: Seuil[];
};

const LIBELLES_SEUIL: Record<Seuil["type"], string> = {
  micro_entreprise: "Plafond de chiffre d'affaires micro-entreprise",
  franchise_tva_base: "Seuil de franchise de TVA (art. 293 B du CGI)",
  franchise_tva_majore: "Seuil majoré de franchise de TVA",
};

export default function LivreRecettesVue() {
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let annule = false;
    setErreur(null);
    fetch(`/api/livre-recettes?annee=${annee}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => {
        if (!annule) setDonnees(d);
      })
      .catch(() => {
        if (!annule) setErreur("Impossible de charger le livre des recettes.");
      });
    return () => {
      annule = true;
    };
  }, [annee]);

  return (
    <div>
      <label>
        Année civile
        <input
          type="number"
          value={annee}
          onChange={(e) => setAnnee(Number(e.target.value))}
        />
      </label>

      {erreur && <p role="alert">{erreur}</p>}

      {donnees && (
        <>
          {donnees.seuils
            .filter((s) => s.tauxAtteint >= 80)
            .map((s) => (
              <p key={s.type} role="alert">
                {LIBELLES_SEUIL[s.type]} : {s.tauxAtteint} % atteint
                {s.depasse ? ", seuil dépassé" : ""} (seuil {s.seuil} €).
              </p>
            ))}

          <p>
            Chiffre d&apos;affaires encaissé : {donnees.totalAnnuel} € —
            cotisations URSSAF estimées ({donnees.cotisationsUrssaf.taux} %) :{" "}
            {donnees.cotisationsUrssaf.montantCotisations} € — net estimé :{" "}
            {donnees.cotisationsUrssaf.montantNet} €.
          </p>

          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Origine</th>
                <th>Montant</th>
                <th>Justificatif</th>
                <th>Cumul annuel</th>
              </tr>
            </thead>
            <tbody>
              {donnees.lignes.map((l, i) => (
                <tr key={i}>
                  <td>{l.date}</td>
                  <td>{l.origine}</td>
                  <td>{l.montant} €</td>
                  <td>{l.justificatif}</td>
                  <td>{l.cumulAnnuel} €</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p>
            <a href={`/api/livre-recettes?annee=${annee}&format=csv`} download>
              Télécharger le livre des recettes ({annee})
            </a>
          </p>
        </>
      )}
    </div>
  );
}
