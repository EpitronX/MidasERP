"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { parametresApprobation } from "@/db/schema-metier";

type Parametres = InferSelectModel<typeof parametresApprobation>;

export default function SeuilApprobationForm({
  parametres,
}: {
  parametres: Parametres | null;
}) {
  const router = useRouter();
  const [montant, setMontant] = useState(parametres?.montantSeuil ?? "");
  const [actif, setActif] = useState(parametres?.montantSeuil != null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setEnCours(true);
    setErreur(null);
    const response = await fetch("/api/parametres-approbation", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        montantSeuil: actif ? Number(montant) : null,
      }),
    });
    setEnCours(false);
    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Échec de l'enregistrement.");
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={enregistrer}>
      <h2>Seuil d&apos;approbation</h2>
      <label>
        <input
          type="checkbox"
          checked={actif}
          onChange={(e) => setActif(e.target.checked)}
        />
        Activer la validation managériale au-delà d&apos;un montant
      </label>
      {actif && (
        <label>
          Montant seuil (€)
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
          />
        </label>
      )}
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" disabled={enCours}>
        Enregistrer
      </button>
    </form>
  );
}
