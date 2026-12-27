"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function BandeauImpersonation({
  nomUtilisateurCible,
}: {
  nomUtilisateurCible: string;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);

  async function quitter() {
    setEnCours(true);
    try {
      await fetch("/api/impersonation/terminer", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="bandeau-impersonation" role="alert">
      Vous visualisez l&apos;application en tant que {nomUtilisateurCible}{" "}
      (dépannage, 30 minutes maximum).{" "}
      <button type="button" onClick={quitter} disabled={enCours}>
        Quitter ce mode
      </button>
    </div>
  );
}
