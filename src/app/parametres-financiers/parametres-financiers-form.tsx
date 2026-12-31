"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Doit correspondre à profilOrganisationEnum dans src/db/schema-metier.ts
type ProfilOrganisation = "association" | "pme" | "tiers_lieu" | "auto_entrepreneur" | "comedy_clubs";

type Parametres = {
  profilOrganisation: ProfilOrganisation;
  tauxReserveUrssaf: string | number | null;
  tauxReserveTva: string | number | null;
};

// Les taux sont stockés en fraction (0.223 = 22,3 %) mais saisis en
// pourcentage dans le formulaire, plus lisible pour un taux URSSAF/TVA.
function versPourcentage(valeur: string | number | null): string {
  if (valeur === null) return "";
  const nombre = typeof valeur === "number" ? valeur : Number(valeur);
  if (Number.isNaN(nombre)) return "";
  return String(Math.round(nombre * 1000) / 10);
}

export default function ParametresFinanciersForm({
  parametres,
}: {
  parametres: Parametres;
}) {
  const router = useRouter();
  const [profilOrganisation, setProfilOrganisation] = useState(
    parametres.profilOrganisation,
  );
  const [tauxReserveUrssaf, setTauxReserveUrssaf] = useState(
    versPourcentage(parametres.tauxReserveUrssaf),
  );
  const [tauxReserveTva, setTauxReserveTva] = useState(
    versPourcentage(parametres.tauxReserveTva),
  );
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/parametres-financiers", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profilOrganisation,
        tauxReserveUrssaf: tauxReserveUrssaf ? Number(tauxReserveUrssaf) / 100 : null,
        tauxReserveTva: tauxReserveTva ? Number(tauxReserveTva) / 100 : null,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Profil d&apos;organisation
        <select
          value={profilOrganisation}
          onChange={(e) =>
            setProfilOrganisation(
              e.target.value as Parametres["profilOrganisation"],
            )
          }
        >
          <option value="association">Association</option>
          <option value="pme">PME</option>
          <option value="tiers_lieu">Tiers-lieu</option>
          <option value="auto_entrepreneur">Auto-entrepreneur</option>
          <option value="comedy_clubs">Comedy clubs</option>
        </select>
      </label>
      <label>
        Taux de réserve URSSAF (%)
        <input
          type="number"
          min="0"
          max="100"
          step="0.1"
          value={tauxReserveUrssaf}
          onChange={(e) => setTauxReserveUrssaf(e.target.value)}
        />
      </label>
      <label>
        Taux de réserve TVA (%)
        <input
          type="number"
          min="0"
          max="100"
          step="0.1"
          value={tauxReserveTva}
          onChange={(e) => setTauxReserveTva(e.target.value)}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
