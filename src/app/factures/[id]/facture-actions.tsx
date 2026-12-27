"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { factures } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Facture = InferSelectModel<typeof factures>;

export default function FactureActions({ facture }: { facture: Facture }) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [motifAvoir, setMotifAvoir] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function valider() {
    if (
      !window.confirm(
        "Valider cette facture ? Un numéro lui sera affecté et elle deviendra verrouillée (toute correction passera par un avoir).",
      )
    ) {
      return;
    }
    setEnCours(true);
    setErreur(null);
    const response = await fetch(`/api/factures/${facture.id}/valider`, {
      method: "POST",
    });
    setEnCours(false);
    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de valider cette facture.");
      return;
    }
    router.refresh();
  }

  async function envoyerParEmail() {
    setEnCours(true);
    setErreur(null);
    const response = await fetch(`/api/factures/envoi-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ factureIds: [facture.id] }),
    });
    setEnCours(false);
    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de planifier l'envoi.");
      return;
    }
    window.alert(
      "Envoi planifié : la facture sera envoyée par e-mail sous peu.",
    );
  }

  async function emettreAvoir() {
    if (!motifAvoir.trim()) {
      setErreur("Le motif de l'avoir est requis.");
      return;
    }
    if (
      !window.confirm(
        "Émettre un avoir annulant cette facture en totalité ? Un numéro d'avoir lui sera affecté, définitif.",
      )
    ) {
      return;
    }
    setEnCours(true);
    setErreur(null);
    const response = await fetch(`/api/factures/${facture.id}/avoir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motif: motifAvoir }),
    });
    setEnCours(false);
    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'émettre l'avoir.");
      return;
    }
    const avoir = await response.json();
    router.push(`/factures/${avoir.id}`);
    router.refresh();
  }

  return (
    <div>
      {erreur && <p role="alert">{erreur}</p>}

      {facture.statut === "brouillon" && (
        <>
          <button type="button" onClick={valider} disabled={enCours}>
            Valider (affecte le numéro, verrouille)
          </button>
          <BoutonSuppression
            url={`/api/factures/${facture.id}`}
            redirectionApres="/factures"
          />
        </>
      )}

      {facture.statut === "validee" && (
        <>
          <p>
            <a href={`/api/factures/${facture.id}/facturx`}>
              Télécharger le PDF Factur-X
            </a>
          </p>
          <button type="button" onClick={envoyerParEmail} disabled={enCours}>
            Envoyer par e-mail
          </button>
          <fieldset>
            <legend>Émettre un avoir</legend>
            <label>
              Motif
              <input
                value={motifAvoir}
                onChange={(e) => setMotifAvoir(e.target.value)}
              />
            </label>
            <button type="button" onClick={emettreAvoir} disabled={enCours}>
              Émettre l&apos;avoir (annulation totale)
            </button>
          </fieldset>
        </>
      )}

      {facture.statut === "avoir" && (
        <p>
          <a href={`/api/factures/${facture.id}/facturx`}>
            Télécharger le PDF Factur-X de l&apos;avoir
          </a>
        </p>
      )}
    </div>
  );
}
