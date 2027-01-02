"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CotisationCandidate, ContactCandidate } from "@/lib/rapprochement-bancaire";

type Ligne = {
  id: string;
  dateOperation: string;
  libelle: string;
  montant: string;
  statutRapprochement: string;
  cotisationId: string | null;
  donId: string | null;
  referenceFacture: string | null;
  nomFichier: string | null;
};

const LIBELLES_STATUT: Record<string, string> = {
  a_rapprocher: "À rapprocher",
  rapproche: "Rapproché",
  ignoree: "Ignorée",
};

export default function LigneRapprochement({
  ligne,
  cotisationsSuggerees,
  donateursSuggeres,
}: {
  ligne: Ligne;
  cotisationsSuggerees: CotisationCandidate[];
  donateursSuggeres: ContactCandidate[];
}) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [referenceFacture, setReferenceFacture] = useState("");
  const [donateurChoisi, setDonateurChoisi] = useState("");
  const [montantDon, setMontantDon] = useState(ligne.montant);

  async function rapprocher(corps: Record<string, unknown>) {
    setErreur(null);
    setEnvoi(true);
    const response = await fetch(`/api/releves-bancaires/lignes/${ligne.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    });
    setEnvoi(false);
    if (!response.ok) {
      const corpsReponse = await response.json().catch(() => null);
      setErreur(corpsReponse?.error ?? "Impossible de rapprocher cette ligne.");
      return;
    }
    router.refresh();
  }

  async function rapprocherCotisation(cotisationId: string) {
    await rapprocher({ statut: "rapproche", cotisationId });
  }

  async function rapprocherFacture() {
    if (!referenceFacture.trim()) return;
    await rapprocher({ statut: "rapproche", referenceFacture });
  }

  async function creerDonEtRapprocher() {
    setErreur(null);
    setEnvoi(true);

    // Idempotency-Key requis pour routes avecIdempotence requis (POST don)
    const idempotencyKey = crypto.randomUUID();

    const reponseDon = await fetch("/api/dons", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        donateurId: donateurChoisi || null,
        montant: Number(montantDon),
        dateDon: ligne.dateOperation,
      }),
    });
    if (!reponseDon.ok) {
      setEnvoi(false);
      setErreur("Impossible d'enregistrer ce don.");
      return;
    }
    const don = await reponseDon.json();
    setEnvoi(false);
    await rapprocher({ statut: "rapproche", donId: don.id });
  }

  async function ignorer() {
    await rapprocher({ statut: "ignoree" });
  }

  async function remettreARapprocher() {
    await rapprocher({ statut: "a_rapprocher" });
  }

  return (
    <tr>
      <td>{ligne.dateOperation}</td>
      <td>{ligne.libelle}</td>
      <td>{ligne.montant} €</td>
      <td>{ligne.nomFichier}</td>
      <td>{LIBELLES_STATUT[ligne.statutRapprochement] ?? ligne.statutRapprochement}</td>
      <td>
        {ligne.statutRapprochement !== "a_rapprocher" ? (
          <button type="button" onClick={remettreARapprocher} disabled={envoi}>
            Annuler le rapprochement
          </button>
        ) : Number(ligne.montant) <= 0 ? (
          <button type="button" onClick={ignorer} disabled={envoi}>
            Ignorer (débit)
          </button>
        ) : (
          <>
            {cotisationsSuggerees.length > 0 && (
              <p>
                Cotisation(s) au même montant :{" "}
                {cotisationsSuggerees.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => rapprocherCotisation(c.id)}
                    disabled={envoi}
                  >
                    {c.adherentNom} ({c.annee})
                  </button>
                ))}
              </p>
            )}
            <p>
              <input
                placeholder="N° de facture"
                value={referenceFacture}
                onChange={(e) => setReferenceFacture(e.target.value)}
              />
              <button type="button" onClick={rapprocherFacture} disabled={envoi}>
                Lier à cette facture
              </button>
            </p>
            <p>
              <select
                value={donateurChoisi}
                onChange={(e) => setDonateurChoisi(e.target.value)}
              >
                <option value="">Donateur inconnu / anonyme</option>
                {donateursSuggeres.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.nom}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                value={montantDon}
                onChange={(e) => setMontantDon(e.target.value)}
              />
              <button type="button" onClick={creerDonEtRapprocher} disabled={envoi}>
                Enregistrer comme don
              </button>
            </p>
            <button type="button" onClick={ignorer} disabled={envoi}>
              Ignorer (virement interne…)
            </button>
          </>
        )}
        {erreur && <p role="alert">{erreur}</p>}
      </td>
    </tr>
  );
}
