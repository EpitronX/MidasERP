"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ContactOption = { id: string; nom: string };

export default function DonForm({
  contactsDisponibles,
}: {
  contactsDisponibles: ContactOption[];
}) {
  const router = useRouter();
  const [donateurId, setDonateurId] = useState("");
  const [montant, setMontant] = useState("");
  const [dateDon, setDateDon] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    // Idempotency-Key requis pour routes avecIdempotence requis (POST don)
    const idempotencyKey = crypto.randomUUID();

    const response = await fetch("/api/dons", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        donateurId: donateurId || null,
        montant: Number(montant),
        dateDon: dateDon || null,
        commentaire: commentaire || null,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer ce don.");
      return;
    }

    router.push("/dons");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Donateur
        <select value={donateurId} onChange={(e) => setDonateurId(e.target.value)}>
          <option value="">Anonyme</option>
          {contactsDisponibles.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Montant (€)
        <input
          type="number"
          step="0.01"
          min="0.01"
          value={montant}
          onChange={(e) => setMontant(e.target.value)}
          required
        />
      </label>
      <label>
        Date
        <input type="date" value={dateDon} onChange={(e) => setDateDon(e.target.value)} />
      </label>
      <label>
        Commentaire
        <textarea value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
