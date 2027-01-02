"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { evenements } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";
import AlerteEvenementLocal from "../alerte-evenement-local";

type Evenement = InferSelectModel<typeof evenements>;

export default function EvenementForm({
  evenement,
}: {
  evenement: Evenement;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(evenement.nom);
  const [date, setDate] = useState(evenement.date);
  const [heureDebut, setHeureDebut] = useState(evenement.heureDebut ?? "");
  const [statut, setStatut] = useState(evenement.statut);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/evenements/${evenement.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, date, heureDebut: heureDebut || null, statut }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer les modifications.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <label>
        Date
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </label>
      <AlerteEvenementLocal date={date} />
      <label>
        Heure de début (facultatif)
        <input
          type="time"
          value={heureDebut}
          onChange={(e) => setHeureDebut(e.target.value)}
        />
      </label>
      <label>
        Statut
        <select value={statut} onChange={(e) => setStatut(e.target.value)}>
          <option value="prevu">Prévu</option>
          <option value="confirme">Confirmé</option>
          <option value="annule">Annulé</option>
          <option value="termine">Terminé</option>
        </select>
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/evenements/${evenement.id}`}
        redirectionApres="/evenements"
      />
    </form>
  );
}
