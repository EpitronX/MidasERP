"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { materiel } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Materiel = InferSelectModel<typeof materiel>;

export default function MaterielForm({
  item,
  peutSupprimer = true,
}: {
  item?: Materiel;
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(item?.nom ?? "");
  const [etat, setEtat] = useState(item?.etat ?? "");
  const [localisation, setLocalisation] = useState(item?.localisation ?? "");
  const [alerte, setAlerte] = useState(item?.alerte ?? false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = item ? `/api/materiel/${item.id}` : "/api/materiel";
    const methode = item ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        etat: etat || null,
        localisation: localisation || null,
        alerte,
        // PATCH : champVersion (validation.ts) exige le numéro de version lu,
        // pour le verrouillage optimiste — absent → 400 systématique.
        ...(item ? { version: item.version } : {}),
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer le matériel.");
      return;
    }

    router.push("/materiel");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <label>
        État
        <input value={etat ?? ""} onChange={(e) => setEtat(e.target.value)} />
      </label>
      <label>
        Localisation
        <input
          value={localisation ?? ""}
          onChange={(e) => setLocalisation(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={alerte}
          onChange={(e) => setAlerte(e.target.checked)}
        />
        Alerte
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {item && (
        <BoutonSuppression
          url={`/api/materiel/${item.id}`}
          redirectionApres="/materiel"
          afficher={peutSupprimer}
        />
      )}
    </form>
  );
}
