"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Actions de la zone de pilotage (D5) : un message en "relance_bloquee"
// (Instagram/WhatsApp, relance due mais interdite par la plateforme tant
// que le contact n'a pas répondu) attend une décision manuelle ici.
export default function ActionsMessage({
  messageId,
  statut,
}: {
  messageId: string;
  statut: string;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);

  async function agir(action: string) {
    setEnCours(true);
    await fetch(`/api/prospection/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setEnCours(false);
    router.refresh();
  }

  if (statut === "repondu" || statut === "annule") {
    return null;
  }

  return (
    <>
      <button onClick={() => agir("marquer_repondu")} disabled={enCours}>
        Marquer répondu
      </button>
      {statut === "relance_bloquee" && (
        <button
          onClick={() => agir("relancer_manuellement")}
          disabled={enCours}
        >
          J&apos;ai relancé moi-même
        </button>
      )}
      <button onClick={() => agir("annuler")} disabled={enCours}>
        Annuler
      </button>
    </>
  );
}
