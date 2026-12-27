"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { demandesApprobation } from "@/db/schema-metier";

type Demande = InferSelectModel<typeof demandesApprobation>;

export default function DemandeApprobationActions({
  demande,
}: {
  demande: Demande;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function approuver() {
    if (!window.confirm("Approuver cette demande ?")) return;
    setEnCours(true);
    setErreur(null);
    const response = await fetch(`/api/demandes-approbation/${demande.id}/approuver`, {
      method: "POST",
    });
    setEnCours(false);
    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Échec de l'approbation.");
      return;
    }
    router.refresh();
  }

  async function rejeter() {
    if (!motif.trim()) {
      setErreur("Le motif du refus est requis.");
      return;
    }
    setEnCours(true);
    setErreur(null);
    const response = await fetch(`/api/demandes-approbation/${demande.id}/rejeter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motif }),
    });
    setEnCours(false);
    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Échec du refus.");
      return;
    }
    router.refresh();
  }

  return (
    <div>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="button" onClick={approuver} disabled={enCours}>
        Approuver
      </button>
      <input
        placeholder="Motif de refus"
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
      />
      <button type="button" onClick={rejeter} disabled={enCours}>
        Rejeter
      </button>
    </div>
  );
}
