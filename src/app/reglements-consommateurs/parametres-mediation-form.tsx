"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { parametresMediation } from "@/db/schema-metier";

type Mediation = InferSelectModel<typeof parametresMediation>;

export default function ParametresMediationForm({
  mediation,
}: {
  mediation: Mediation | null;
}) {
  const router = useRouter();
  const [nomMediateur, setNomMediateur] = useState(mediation?.nomMediateur ?? "");
  const [adresseMediateur, setAdresseMediateur] = useState(
    mediation?.adresseMediateur ?? "",
  );
  const [siteUrlMediateur, setSiteUrlMediateur] = useState(
    mediation?.siteUrlMediateur ?? "",
  );
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/parametres-mediation", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nomMediateur, adresseMediateur, siteUrlMediateur }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer ces paramètres.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom du médiateur
        <input value={nomMediateur} onChange={(e) => setNomMediateur(e.target.value)} />
      </label>
      <label>
        Adresse
        <input
          value={adresseMediateur ?? ""}
          onChange={(e) => setAdresseMediateur(e.target.value)}
        />
      </label>
      <label>
        Site internet
        <input
          value={siteUrlMediateur ?? ""}
          onChange={(e) => setSiteUrlMediateur(e.target.value)}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
