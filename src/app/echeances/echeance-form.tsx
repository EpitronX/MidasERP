"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { echeances } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Echeance = InferSelectModel<typeof echeances>;

export default function EcheanceForm({ echeance }: { echeance?: Echeance }) {
  const router = useRouter();
  const [libelle, setLibelle] = useState(echeance?.libelle ?? "");
  const [dateEcheance, setDateEcheance] = useState(
    echeance?.dateEcheance ?? "",
  );
  const [montant, setMontant] = useState(echeance?.montant ?? "");
  const [alerte, setAlerte] = useState(echeance?.alerte ?? false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = echeance ? `/api/echeances/${echeance.id}` : "/api/echeances";
    const methode = echeance ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        libelle,
        dateEcheance,
        montant: montant ? Number(montant) : null,
        alerte,
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer l'échéance.");
      return;
    }

    router.push("/echeances");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Libellé
        <input
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          required
        />
      </label>
      <label>
        Date d&apos;échéance
        <input
          type="date"
          value={dateEcheance}
          onChange={(e) => setDateEcheance(e.target.value)}
          required
        />
      </label>
      <label>
        Montant (€)
        <input
          type="number"
          step="0.01"
          value={montant ?? ""}
          onChange={(e) => setMontant(e.target.value)}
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
      {echeance && (
        <BoutonSuppression
          url={`/api/echeances/${echeance.id}`}
          redirectionApres="/echeances"
        />
      )}
    </form>
  );
}
