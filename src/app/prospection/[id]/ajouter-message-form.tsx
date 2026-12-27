"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AjouterMessageForm({
  campagneId,
  canal,
}: {
  campagneId: string;
  canal: "email" | "instagram" | "whatsapp";
}) {
  const router = useRouter();
  const [destinataireNom, setDestinataireNom] = useState("");
  const [destinataireIdentifiant, setDestinataireIdentifiant] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(
      `/api/prospection/campagnes/${campagneId}/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destinataireNom, destinataireIdentifiant }),
      },
    );

    if (!response.ok) {
      setErreur("Impossible d'ajouter ce destinataire.");
      return;
    }

    setDestinataireNom("");
    setDestinataireIdentifiant("");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <h2>Ajouter un destinataire</h2>
      {canal !== "email" && (
        <p>
          Envoyez d&apos;abord le premier message vous-même, puis ajoutez
          le destinataire ici pour démarrer le suivi des réponses et des
          relances.
        </p>
      )}
      <label>
        Nom
        <input
          value={destinataireNom}
          onChange={(e) => setDestinataireNom(e.target.value)}
          required
        />
      </label>
      <label>
        {canal === "email"
          ? "Adresse e-mail"
          : canal === "whatsapp"
            ? "Numéro WhatsApp"
            : "Identifiant Instagram"}
        <input
          value={destinataireIdentifiant}
          onChange={(e) => setDestinataireIdentifiant(e.target.value)}
          required
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">
        {canal === "email" ? "Envoyer" : "Ajouter au suivi"}
      </button>
    </form>
  );
}
