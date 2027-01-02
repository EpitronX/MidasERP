"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { parametresFinanciers } from "@/db/schema-metier";

type Financiers = InferSelectModel<typeof parametresFinanciers>;

export default function FiscaliteForm({ financiers }: { financiers: Financiers }) {
  const router = useRouter();
  const [franchiseTva, setFranchiseTva] = useState(financiers.franchiseTva);
  const [tauxReserveUrssaf, setTauxReserveUrssaf] = useState(
    financiers.tauxReserveUrssaf ? String(Number(financiers.tauxReserveUrssaf) * 100) : "",
  );
  const [eligibiliteCerfa, setEligibiliteCerfa] = useState(financiers.eligibiliteCerfa);
  const [exerciceDebut, setExerciceDebut] = useState(financiers.exerciceDebut ?? "");
  const [exerciceFin, setExerciceFin] = useState(financiers.exerciceFin ?? "");
  const [tvaMultiTaux, setTvaMultiTaux] = useState(financiers.tvaMultiTaux);
  const [tvaEncaissement, setTvaEncaissement] = useState(
    financiers.tvaExigibiliteEncaissement,
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setMessage(null);

    const response = await fetch("/api/parametres-financiers", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        // Champ non affiché dans cet onglet : on renvoie la valeur déjà
        // enregistrée (voir l'onglet Structure & identité pour la changer).
        profilOrganisation: financiers.profilOrganisation,
        tauxReserveUrssaf: tauxReserveUrssaf ? Number(tauxReserveUrssaf) / 100 : null,
        tauxReserveTva: financiers.tauxReserveTva ? Number(financiers.tauxReserveTva) : null,
        franchiseTva,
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
      {financiers.profilOrganisation === "auto_entrepreneur" && (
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
            Taux de cotisations URSSAF à réserver (%)
            <input
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={tauxReserveUrssaf}
              onChange={(e) => setTauxReserveUrssaf(e.target.value)}
            />
          </label>
          <p>
            Ce taux alimente aussi la jauge de réserve du{" "}
            <a href="/pilotage">prévisionnel de trésorerie</a>. Le suivi du
            plafond d&apos;encaissement annuel reste calculé automatiquement.
          </p>
        </fieldset>
      )}

      {financiers.profilOrganisation === "association" && (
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

      {financiers.profilOrganisation === "pme" && (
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
            dont le taux réduit spectacle vivant. Se configure ligne par
            ligne dans Facturation &gt; Taux de TVA.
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

      {financiers.profilOrganisation !== "auto_entrepreneur" &&
        financiers.profilOrganisation !== "association" &&
        financiers.profilOrganisation !== "pme" && (
          <p>
            Profil « {financiers.profilOrganisation} » : configuration
            fiscale dédiée non couverte par cet écran.
          </p>
        )}

      {erreur && <p role="alert">{erreur}</p>}
      {message && <p role="status">{message}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
