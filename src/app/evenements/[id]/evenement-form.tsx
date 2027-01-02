"use client";

import type { InferSelectModel } from "drizzle-orm";
import { useRouter } from "next/navigation";
import { useState } from "react";
import BoutonSuppression from "@/components/bouton-suppression";
import type { evenements } from "@/db/schema-metier";

type Evenement = InferSelectModel<typeof evenements>;

export default function EvenementForm({
  evenement,
  peutSupprimer = true,
}: {
  evenement: Evenement;
  /** Droit `evenements/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(evenement.nom);
  const [date, setDate] = useState(evenement.date);
  const [statut, setStatut] = useState(evenement.statut);
  const [communicationLancee, setCommunicationLancee] = useState(evenement.communicationLancee);
  const [communicationForcee, setCommunicationForcee] = useState(evenement.communicationForcee);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/evenements/${evenement.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        date,
        statut,
        communicationLancee,
        communicationForcee,
        version: evenement.version,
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
        Nom
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <label>
        Date
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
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
      <label>
        <input
          type="checkbox"
          checked={communicationLancee}
          onChange={(e) => setCommunicationLancee(e.target.checked)}
        />
        Communication lancée
      </label>
      <label>
        <input
          type="checkbox"
          checked={communicationForcee}
          onChange={(e) => setCommunicationForcee(e.target.checked)}
        />
        Forcer cette valeur (date annulée, rodage privé...) : l&apos;indicateur de diffusion
        affichera &laquo;&nbsp;N/A&nbsp;&raquo; à la place d&apos;un état
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/evenements/${evenement.id}`}
        redirectionApres="/evenements"
        afficher={peutSupprimer}
      />
    </form>
  );
}
