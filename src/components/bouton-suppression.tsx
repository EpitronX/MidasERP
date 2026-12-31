"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function BoutonSuppression({
  url,
  redirectionApres,
  libelle = "Supprimer",
  confirmation = "Confirmez-vous la suppression ?",
  afficher = true,
}: {
  url: string;
  redirectionApres: string;
  libelle?: string;
  confirmation?: string;
  afficher?: boolean;
}) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);

  // Droit `suppression` calculé côté serveur par la page appelante — T-084
  if (!afficher) {
    return null;
  }

  async function supprimer() {
    if (!window.confirm(confirmation)) {
      return;
    }
    setErreur(null);

    const response = await fetch(url, { method: "DELETE" });

    if (response.status === 409) {
      const corps = await response.json().catch(() => null);
      setErreur(
        corps?.error ??
          "Suppression impossible : des données y sont encore rattachées.",
      );
      return;
    }

    if (!response.ok) {
      setErreur("Impossible de supprimer cet élément.");
      return;
    }

    router.push(redirectionApres);
    router.refresh();
  }

  return (
    <>
      <button type="button" onClick={supprimer}>
        {libelle}
      </button>
      {erreur && <p role="alert">{erreur}</p>}
    </>
  );
}
