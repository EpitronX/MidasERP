"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const STATUTS = [
  { valeur: "ouvert", libelle: "Ouvert" },
  { valeur: "en_cours", libelle: "En cours" },
  { valeur: "resolu", libelle: "Résolu" },
  { valeur: "ferme", libelle: "Fermé" },
];

const PRIORITES = [
  { valeur: "basse", libelle: "Basse" },
  { valeur: "normale", libelle: "Normale" },
  { valeur: "haute", libelle: "Haute" },
  { valeur: "bloquante", libelle: "Bloquante" },
];

export default function SavReponseForm({
  ticketId,
  statutActuel,
  prioriteActuelle,
}: {
  ticketId: string;
  statutActuel: string;
  prioriteActuelle: string;
}) {
  const router = useRouter();
  const [contenu, setContenu] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function changerStatut(statut: string) {
    await fetch(`/api/sav/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut }),
    });
    router.refresh();
  }

  async function changerPriorite(priorite: string) {
    await fetch(`/api/sav/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priorite }),
    });
    router.refresh();
  }

  async function envoyerReponse(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (!contenu.trim()) return;

    const response = await fetch(`/api/sav/tickets/${ticketId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contenu }),
    });

    if (!response.ok) {
      setErreur("Impossible d'envoyer la réponse.");
      return;
    }

    setContenu("");
    router.refresh();
  }

  return (
    <section>
      <label>
        Statut
        <select value={statutActuel} onChange={(e) => changerStatut(e.target.value)}>
          {STATUTS.map((s) => (
            <option key={s.valeur} value={s.valeur}>
              {s.libelle}
            </option>
          ))}
        </select>
      </label>
      <label>
        Priorité
        <select
          value={prioriteActuelle}
          onChange={(e) => changerPriorite(e.target.value)}
        >
          {PRIORITES.map((p) => (
            <option key={p.valeur} value={p.valeur}>
              {p.libelle}
            </option>
          ))}
        </select>
      </label>

      <form onSubmit={envoyerReponse}>
        <label>
          Réponse
          <textarea value={contenu} onChange={(e) => setContenu(e.target.value)} />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Envoyer</button>
      </form>
    </section>
  );
}
