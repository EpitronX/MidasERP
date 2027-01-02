"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function TamponBouton({ documentId }: { documentId: string }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function apposer() {
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await fetch(`/api/documents/${documentId}/tampon`, {
        method: "POST",
      });
      const corps = await reponse.json();
      if (!reponse.ok) {
        setErreur(corps.error ?? "Échec de l'apposition du tampon");
        return;
      }
      router.push(`/documents/${corps.id}`);
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={apposer} disabled={enCours}>
        {enCours ? "Apposition…" : "Apposer le tampon"}
      </button>
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
