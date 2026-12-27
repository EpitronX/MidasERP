"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function BoutonImpersonation({
  utilisateurId,
  nom,
}: {
  utilisateurId: string;
  nom: string;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function demarrer() {
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await fetch("/api/impersonation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ utilisateurCibleId: utilisateurId }),
      });
      if (!reponse.ok) {
        const corps = await reponse.json();
        setErreur(corps.error ?? "Impossible de se connecter en tant que cet utilisateur.");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="button" onClick={demarrer} disabled={enCours}>
        Se connecter en tant que {nom} (30 min, dépannage)
      </button>
    </div>
  );
}
