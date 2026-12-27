"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { parametresFacturation } from "@/db/schema-metier";

type Parametres = InferSelectModel<typeof parametresFacturation>;

export default function ParametresFacturationForm({
  parametres,
}: {
  parametres: Parametres | null;
}) {
  const router = useRouter();
  const [nomEmetteur, setNomEmetteur] = useState(parametres?.nomEmetteur ?? "");
  const [adresseEmetteur, setAdresseEmetteur] = useState(
    parametres?.adresseEmetteur ?? "",
  );
  const [siret, setSiret] = useState(parametres?.siret ?? "");
  const [tvaIntracommunautaire, setTvaIntracommunautaire] = useState(
    parametres?.tvaIntracommunautaire ?? "",
  );
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/parametres-facturation", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nomEmetteur,
        adresseEmetteur,
        siret,
        tvaIntracommunautaire,
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer les paramètres.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom de l&apos;émetteur
        <input
          value={nomEmetteur}
          onChange={(e) => setNomEmetteur(e.target.value)}
          required
        />
      </label>
      <label>
        Adresse
        <input
          value={adresseEmetteur}
          onChange={(e) => setAdresseEmetteur(e.target.value)}
        />
      </label>
      <label>
        SIRET
        <input value={siret} onChange={(e) => setSiret(e.target.value)} />
      </label>
      <label>
        TVA intracommunautaire
        <input
          value={tvaIntracommunautaire}
          onChange={(e) => setTvaIntracommunautaire(e.target.value)}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
