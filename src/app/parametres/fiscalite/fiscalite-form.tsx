"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { organisationProfil } from "@/db/schema-metier";

type Profil = InferSelectModel<typeof organisationProfil>;

export default function FiscaliteForm({ profil }: { profil: Profil }) {
  const router = useRouter();
  const [franchiseTva, setFranchiseTva] = useState(profil.franchiseTva);
  const [tauxUrssaf, setTauxUrssaf] = useState(profil.tauxUrssaf ?? "");
  const [eligibiliteCerfa, setEligibiliteCerfa] = useState(profil.eligibiliteCerfa);
  const [exerciceDebut, setExerciceDebut] = useState(profil.exerciceDebut ?? "");
  const [exerciceFin, setExerciceFin] = useState(profil.exerciceFin ?? "");
  const [tvaMultiTaux, setTvaMultiTaux] = useState(profil.tvaMultiTaux);
  const [tvaEncaissement, setTvaEncaissement] = useState(
    profil.tvaExigibiliteEncaissement,
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setMessage(null);

    const response = await fetch("/api/organisation-profil", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profil: profil.profil,
        raisonSociale: profil.raisonSociale,
        siret: profil.siret,
        siren: profil.siren,
        rna: profil.rna,
        adresse: profil.adresse,
        tvaIntracommunautaire: profil.tvaIntracommunautaire,
        franchiseTva,
        tauxUrssaf: tauxUrssaf === "" ? null : tauxUrssaf,
        eligibiliteCerfa,
        exerciceDebut,
        exerciceFin,
        tvaMultiTaux,
        tvaExigibiliteEncaissement: tvaEncaissement,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    setMessage("Configuration fiscale enregistrée.");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      {profil.profil === "auto_entrepreneur" && (
        <fieldset>
          <legend>Auto-entrepreneur</legend>
          <label>
            <input
              type="checkbox"
              checked={franchiseTva}
              onChange={(e) => setFranchiseTva(e.target.checked)}
            />
            Franchise en base de TVA (Art. 293 B du CGI) : mention
            automatique sur les factures, pas de TVA collectée.
          </label>
          <label>
            Taux de cotisations URSSAF applicable (%)
            <input
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={tauxUrssaf}
              onChange={(e) => setTauxUrssaf(e.target.value)}
            />
          </label>
          <p>
            Le suivi du plafond d&apos;encaissement annuel reste calculé
            automatiquement à partir du livre des recettes existant.
          </p>
        </fieldset>
      )}

      {profil.profil === "association" && (
        <fieldset>
          <legend>Association</legend>
          <label>
            <input
              type="checkbox"
              checked={eligibiliteCerfa}
              onChange={(e) => setEligibiliteCerfa(e.target.checked)}
            />
            Structure éligible à l&apos;émission de reçus fiscaux (Cerfa)
            pour les dons reçus.
          </label>
          <p>
            Active la numérotation Cerfa configurable dans l&apos;onglet
            Documents &amp; numérotation.
          </p>
        </fieldset>
      )}

      {profil.profil === "pme" && (
        <fieldset>
          <legend>PME</legend>
          <label>
            Début d&apos;exercice comptable (JJ/MM)
            <input
              value={exerciceDebut}
              onChange={(e) => setExerciceDebut(e.target.value)}
              placeholder="01/01"
            />
          </label>
          <label>
            Fin d&apos;exercice comptable (JJ/MM)
            <input
              value={exerciceFin}
              onChange={(e) => setExerciceFin(e.target.value)}
              placeholder="31/12"
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={tvaMultiTaux}
              onChange={(e) => setTvaMultiTaux(e.target.checked)}
            />
            Facturer à plusieurs taux de TVA (20 %, 10 %, 5,5 %, 2,1 %),
            dont le taux réduit spectacle vivant.
          </label>
          <label>
            <input
              type="checkbox"
              checked={tvaEncaissement}
              onChange={(e) => setTvaEncaissement(e.target.checked)}
            />
            TVA sur les encaissements (plutôt que sur les débits).
          </label>
        </fieldset>
      )}

      {erreur && <p role="alert">{erreur}</p>}
      {message && <p role="status">{message}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
