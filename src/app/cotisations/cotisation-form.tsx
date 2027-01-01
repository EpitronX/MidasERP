"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { cotisations } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Cotisation = InferSelectModel<typeof cotisations>;
type AdherentOption = { id: string; nom: string };

export default function CotisationForm({
  cotisation,
  adherentsDisponibles,
  // Détail [id] : false pour non-admin ; pages `nouveau` (pas de suppression)
  // n'omettent rien grâce au défaut true.
  peutSupprimer = true,
}: {
  cotisation?: Cotisation;
  adherentsDisponibles: AdherentOption[];
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [adherentId, setAdherentId] = useState(cotisation?.adherentId ?? "");
  const [annee, setAnnee] = useState(
    cotisation?.annee?.toString() ?? new Date().getFullYear().toString(),
  );
  const [montant, setMontant] = useState(cotisation?.montant ?? "");
  const [datePaiement, setDatePaiement] = useState(
    cotisation?.datePaiement ?? "",
  );
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = cotisation
      ? `/api/cotisations/${cotisation.id}`
      : "/api/cotisations";
    const methode = cotisation ? "PATCH" : "POST";

    // Idempotency-Key requis pour routes avecIdempotence requis (POST cotisation)
    const idempotencyKey = crypto.randomUUID();

    const response = await fetch(url, {
      method: methode,
      headers: {
        "Content-Type": "application/json",
        ...(methode === "POST" ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify({
        adherentId,
        annee: Number(annee),
        montant: montant ? Number(montant) : undefined,
        datePaiement: datePaiement || null,
        // PATCH : champVersion (validation.ts) exige le numéro de version lu,
        // pour le verrouillage optimiste — absent → 400 systématique.
        ...(cotisation ? { version: cotisation.version } : {}),
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer la cotisation.");
      return;
    }

    router.push("/cotisations");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Adhérent
        <select
          value={adherentId}
          onChange={(e) => setAdherentId(e.target.value)}
          required
        >
          <option value="" disabled>
            Choisir un adhérent
          </option>
          {adherentsDisponibles.map((adherent) => (
            <option key={adherent.id} value={adherent.id}>
              {adherent.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Année
        <input
          type="number"
          value={annee}
          onChange={(e) => setAnnee(e.target.value)}
          required
        />
      </label>
      <label>
        Montant (€)
        <input
          type="number"
          step="0.01"
          min="0"
          value={montant}
          onChange={(e) => setMontant(e.target.value)}
          required
        />
      </label>
      <label>
        Date de paiement
        <input
          type="date"
          value={datePaiement ?? ""}
          onChange={(e) => setDatePaiement(e.target.value)}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {cotisation && (
        <BoutonSuppression
          url={`/api/cotisations/${cotisation.id}`}
          redirectionApres="/cotisations"
          afficher={peutSupprimer}
        />
      )}
    </form>
  );
}
