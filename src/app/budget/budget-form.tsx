"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { budget } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Budget = InferSelectModel<typeof budget>;

export default function BudgetForm({
  ligne,
  peutSupprimer = true,
}: {
  ligne?: Budget;
  /** Droit `budget/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour `budget/nouveau` et tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [annee, setAnnee] = useState(
    ligne?.annee?.toString() ?? new Date().getFullYear().toString(),
  );
  const [poste, setPoste] = useState(ligne?.poste ?? "");
  const [sens, setSens] = useState(ligne?.sens ?? "");
  const [montantPrevu, setMontantPrevu] = useState(ligne?.montantPrevu ?? "");
  const [alerte, setAlerte] = useState(ligne?.alerte ?? false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = ligne ? `/api/budget/${ligne.id}` : "/api/budget";
    const methode = ligne ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        annee: Number(annee),
        poste,
        sens,
        montantPrevu: montantPrevu ? Number(montantPrevu) : undefined,
        alerte,
        // Le PATCH exige la version lue (optimistic locking) : on renvoie celle
        // de la ligne affichée pour que le serveur détecte une édition concurrente.
        ...(ligne ? { version: ligne.version } : {}),
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer la ligne de budget.");
      return;
    }

    router.push("/budget");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Année
        <input
          type="number"
          value={annee}
          onChange={(e) => setAnnee(e.target.value)}
          min={2000}
          max={2100}
          required
        />
      </label>
      <label>
        Poste
        <input value={poste} onChange={(e) => setPoste(e.target.value)} required />
      </label>
      <label>
        Sens
        <select value={sens} onChange={(e) => setSens(e.target.value)} required>
          <option value="entree">Recette</option>
          <option value="sortie">Dépense</option>
        </select>
      </label>
      <label>
        Montant prévu (€)
        <input
          type="number"
          step="0.01"
          value={montantPrevu}
          onChange={(e) => setMontantPrevu(e.target.value)}
          required
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={alerte}
          onChange={(e) => setAlerte(e.target.checked)}
        />
        Alerte
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {ligne && (
        <BoutonSuppression
          url={`/api/budget/${ligne.id}`}
          redirectionApres="/budget"
          afficher={peutSupprimer}
        />
      )}
    </form>
  );
}
