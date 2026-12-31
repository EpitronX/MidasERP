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
  const [enCours, setEnCours] = useState(false);

  // Droit `suppression` calculé côté serveur par la page appelante — T-084
  if (!afficher) {
    return null;
  }

  async function supprimer() {
    // Garde anti double-clic : une suppression est déjà en vol — BS1 (T-099)
    if (enCours) {
      return;
    }
    if (!window.confirm(confirmation)) {
      return;
    }
    setErreur(null);
    setEnCours(true);

    try {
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
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <button type="button" onClick={supprimer} disabled={enCours}>
        {enCours ? "Suppression…" : libelle}
      </button>
      {erreur && <p role="alert">{erreur}</p>}
    </>
  );
}
