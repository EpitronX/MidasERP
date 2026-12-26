"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { artistes } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Artiste = InferSelectModel<typeof artistes>;

export default function ArtisteForm({ artiste }: { artiste: Artiste }) {
  const router = useRouter();
  const [nom, setNom] = useState(artiste.nom);
  const [email, setEmail] = useState(artiste.email ?? "");
  const [statutSocial, setStatutSocial] = useState(artiste.statutSocial ?? "");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/artistes/${artiste.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, email, statutSocial }),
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
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Statut social
        <input
          value={statutSocial}
          onChange={(e) => setStatutSocial(e.target.value)}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/artistes/${artiste.id}`}
        redirectionApres="/artistes"
      />
    </form>
  );
}
