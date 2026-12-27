"use client";

import { useState } from "react";
import Link from "next/link";

export interface FactureLigne {
  id: string;
  numero: string | null;
  statut: string;
  montantTtc: string | null;
  dateEmission: string | null;
  contactNom: string | null;
}

const LIBELLES_STATUT: Record<string, string> = {
  brouillon: "Brouillon",
  validee: "Validée",
  avoir: "Avoir",
};

// Liste des factures avec sélection multiple, pour l'envoi par lots
// (brique 1 : génération de PDF par lots). Seules les factures validées
// ou avoirs ont un numéro et peuvent être envoyées (un brouillon n'a rien
// à délivrer).
export default function FactureListeActions({
  factures,
}: {
  factures: FactureLigne[];
}) {
  const [selection, setSelection] = useState<string[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function basculer(id: string) {
    setSelection((precedente) =>
      precedente.includes(id)
        ? precedente.filter((v) => v !== id)
        : [...precedente, id],
    );
  }

  async function envoyerSelection() {
    if (selection.length === 0) return;
    setEnCours(true);
    setMessage(null);
    const response = await fetch("/api/factures/envoi-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ factureIds: selection }),
    });
    setEnCours(false);
    if (!response.ok) {
      setMessage("Échec de la planification de l'envoi.");
      return;
    }
    setMessage(`${selection.length} facture(s) planifiée(s) pour envoi.`);
    setSelection([]);
  }

  return (
    <>
      <p>
        <button
          type="button"
          onClick={envoyerSelection}
          disabled={enCours || selection.length === 0}
        >
          Envoyer par e-mail la sélection ({selection.length})
        </button>
        {message && <span> {message}</span>}
      </p>
      <table>
        <thead>
          <tr>
            <th></th>
            <th>Numéro</th>
            <th>Statut</th>
            <th>Destinataire</th>
            <th>Montant TTC</th>
            <th>Date d&apos;émission</th>
          </tr>
        </thead>
        <tbody>
          {factures.map((facture) => (
            <tr key={facture.id}>
              <td>
                {facture.statut !== "brouillon" && (
                  <input
                    type="checkbox"
                    checked={selection.includes(facture.id)}
                    onChange={() => basculer(facture.id)}
                    aria-label={`Sélectionner la facture ${facture.numero ?? facture.id}`}
                  />
                )}
              </td>
              <td>
                <Link href={`/factures/${facture.id}`}>
                  {facture.numero ?? "Brouillon"}
                </Link>
              </td>
              <td>{LIBELLES_STATUT[facture.statut] ?? facture.statut}</td>
              <td>{facture.contactNom ?? "—"}</td>
              <td>{facture.montantTtc ? `${facture.montantTtc} €` : "—"}</td>
              <td>{facture.dateEmission ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {factures.length === 0 && <p>Aucune facture pour l&apos;instant.</p>}
    </>
  );
}
