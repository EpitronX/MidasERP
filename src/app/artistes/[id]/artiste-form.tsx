"use client";

import type { InferSelectModel } from "drizzle-orm";
import { useRouter } from "next/navigation";
import { useState } from "react";
import BoutonSuppression from "@/components/bouton-suppression";
import type { artistes } from "@/db/schema-metier";

type Artiste = InferSelectModel<typeof artistes>;

export default function ArtisteForm({
  artiste,
  peutSupprimer = true,
}: {
  artiste: Artiste;
  /** Droit `artistes/suppression` évalué côté serveur (page [id]) ;
   *  défaut `true` pour tout appelant sans droit. */
  peutSupprimer?: boolean;
}) {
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
      body: JSON.stringify({ nom, email, statutSocial, version: artiste.version }),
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
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Statut social
        <input value={statutSocial} onChange={(e) => setStatutSocial(e.target.value)} />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/artistes/${artiste.id}`}
        redirectionApres="/artistes"
        afficher={peutSupprimer}
      />
    </form>
  );
}
