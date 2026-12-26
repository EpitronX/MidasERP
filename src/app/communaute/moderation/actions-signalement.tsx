"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ActionsSignalement({
  signalementId,
  contributionId,
}: {
  signalementId: string;
  contributionId: string;
}) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);

  async function cloreSignalement(statut: "traite" | "rejete") {
    setErreur(null);
    const response = await fetch(`/api/communaute/signalements/${signalementId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Action impossible.");
      return;
    }

    router.refresh();
  }

  async function suspendreContribution() {
    setErreur(null);
    const response = await fetch(`/api/communaute/contributions/${contributionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut: "suspendu", motifDecision: "Suite à signalement" }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Action impossible.");
      return;
    }

    router.refresh();
  }

  return (
    <div>
      <button type="button" onClick={suspendreContribution}>
        Suspendre la contribution
      </button>
      <button type="button" onClick={() => cloreSignalement("traite")}>
        Marquer comme traité
      </button>
      <button type="button" onClick={() => cloreSignalement("rejete")}>
        Rejeter le signalement
      </button>
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
