"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type LigneLiberee = { id: string; nom: string; jeton: string };

// Annulation (Flash Seat Release) : si l'annulation survient à moins de 3
// heures de l'événement, l'API déclenche une vague vers la liste d'attente
// et renvoie les liens de réclamation à transmettre manuellement (voir
// POST /api/billets/[id]/annuler) : aucun canal d'envoi direct aux
// spectateurs n'est câblé aujourd'hui.
export default function AnnulerBillet({ billetId }: { billetId: string }) {
  const router = useRouter();
  const [vague, setVague] = useState<LigneLiberee[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function annuler() {
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await fetch(`/api/billets/${billetId}/annuler`, {
        method: "POST",
      });
      const corps = await reponse.json();
      if (!reponse.ok) {
        setErreur(corps.error ?? "Échec de l'annulation");
        return;
      }
      setVague(corps.vagueLiberation ?? []);
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section>
      <h2>Annulation</h2>
      <button type="button" onClick={annuler} disabled={enCours}>
        Annuler ce billet
      </button>
      {erreur && <p role="alert">{erreur}</p>}
      {vague && vague.length > 0 && (
        <div role="status">
          <p>
            Annulation à moins de 3 heures de l&apos;événement : une vague de
            libération éclair a été envoyée à l&apos;équipe (groupe WhatsApp).
            Liens de réclamation à transmettre :
          </p>
          <ul>
            {vague.map((v) => (
              <li key={v.id}>
                {v.nom} : <code>/liste-attente/reclamer/{v.jeton}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
      {vague && vague.length === 0 && (
        <p role="status">Billet annulé.</p>
      )}
    </section>
  );
}
