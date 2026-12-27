"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { factures } from "@/db/schema-metier";
import FactureLignesEdition, {
  type LigneEdition,
} from "../facture-lignes-edition";

type Facture = InferSelectModel<typeof factures>;
type Option = { id: string; nom: string };

export default function FactureBrouillonForm({
  facture,
  contactsDisponibles,
  evenementsDisponibles,
}: {
  facture: Facture;
  contactsDisponibles: Option[];
  evenementsDisponibles: Option[];
}) {
  const router = useRouter();
  const [contactId, setContactId] = useState(facture.contactId ?? "");
  const [evenementId, setEvenementId] = useState(facture.evenementId ?? "");
  const [tauxTva, setTauxTva] = useState(Number(facture.tauxTva));
  const [dateEcheance, setDateEcheance] = useState(facture.dateEcheance ?? "");
  const [lignes, setLignes] = useState<LigneEdition[]>(
    facture.lignes as LigneEdition[],
  );
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/factures/${facture.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contactId: contactId || null,
        evenementId: evenementId || null,
        lignes,
        tauxTva,
        dateEcheance: dateEcheance || null,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Destinataire
        <select value={contactId} onChange={(e) => setContactId(e.target.value)}>
          <option value="">Choisir un contact</option>
          {contactsDisponibles.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Événement (optionnel)
        <select value={evenementId} onChange={(e) => setEvenementId(e.target.value)}>
          <option value="">Aucun</option>
          {evenementsDisponibles.map((evenement) => (
            <option key={evenement.id} value={evenement.id}>
              {evenement.nom}
            </option>
          ))}
        </select>
      </label>
      <FactureLignesEdition lignes={lignes} onChange={setLignes} />
      <label>
        Taux de TVA (%)
        <input
          type="number"
          min="0"
          max="100"
          step="0.1"
          value={tauxTva}
          onChange={(e) => setTauxTva(Number(e.target.value))}
        />
      </label>
      <label>
        Échéance
        <input
          type="date"
          value={dateEcheance}
          onChange={(e) => setDateEcheance(e.target.value)}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer le brouillon</button>
    </form>
  );
}
