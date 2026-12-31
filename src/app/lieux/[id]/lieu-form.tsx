"use client";

import type { InferSelectModel } from "drizzle-orm";
import { useRouter } from "next/navigation";
import { useState } from "react";
import BoutonSuppression from "@/components/bouton-suppression";
import type { lieux } from "@/db/schema-metier";

type Lieu = InferSelectModel<typeof lieux>;

export default function LieuForm({
  lieu,
  peutSupprimer = true,
}: {
  lieu: Lieu;
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(lieu.nom);
  const [ville, setVille] = useState(lieu.ville ?? "");
  const [capacite, setCapacite] = useState(lieu.capacite?.toString() ?? "");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/lieux/${lieu.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        ville,
        capacite: capacite ? Number(capacite) : null,
        version: lieu.version,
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
        Ville
        <input value={ville} onChange={(e) => setVille(e.target.value)} />
      </label>
      <label>
        Capacité
        <input type="number" value={capacite} onChange={(e) => setCapacite(e.target.value)} />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/lieux/${lieu.id}`}
        redirectionApres="/lieux"
        afficher={peutSupprimer}
      />
    </form>
  );
}
