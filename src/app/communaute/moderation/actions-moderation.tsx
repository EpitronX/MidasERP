"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ActionsModeration({
  contributionId,
}: {
  contributionId: string;
}) {
  const router = useRouter();
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function decider(statut: "publie" | "rejete" | "suspendu") {
    setErreur(null);
    const response = await fetch(
      `/api/communaute/contributions/${contributionId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statut, motifDecision: motif || null }),
      },
    );

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Action impossible.");
      return;
    }

    router.refresh();
  }

  return (
    <div>
      <label>
        Motif (visible par l&apos;auteur, requis pour un rejet)
        <input value={motif} onChange={(e) => setMotif(e.target.value)} />
      </label>
      <button type="button" onClick={() => decider("publie")}>
        Publier
      </button>
      <button type="button" onClick={() => decider("rejete")}>
        Rejeter
      </button>
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
