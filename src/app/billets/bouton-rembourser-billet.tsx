"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./billets.module.css";

export function BoutonRembourserBillet({ billetId }: { billetId: string }) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function rembourser() {
    if (enCours) return;
    if (!window.confirm("Confirmez-vous le remboursement de ce billet ? Le paiement Stripe sera remboursé.")) {
      return;
    }
    setErreur(null);
    setEnCours(true);
    try {
      const response = await fetch(`/api/billets/${billetId}/rembourser`, {
        method: "POST",
      });
      if (!response.ok) {
        const corps = await response.json().catch(() => null);
        setErreur(corps?.error ?? "Impossible de rembourser ce billet.");
        return;
      }
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className={styles.actions}>
      <button type="button" onClick={rembourser} disabled={enCours}>
        {enCours ? "Remboursement..." : "Rembourser"}
      </button>
      {erreur && <p role="alert" className={styles.erreurAction}>{erreur}</p>}
    </div>
  );
}
