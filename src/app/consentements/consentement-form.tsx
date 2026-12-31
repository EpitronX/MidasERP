"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { consentements, contacts } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Consentement = InferSelectModel<typeof consentements>;
type Contact = Pick<InferSelectModel<typeof contacts>, "id" | "nom">;

export default function ConsentementForm({
  consentement,
  contactsDisponibles,
  // Détail [id] : false pour non-admin ; pages `nouveau` (pas de suppression)
  // n'omettent rien grâce au défaut true.
  peutSupprimer = true,
}: {
  consentement?: Consentement;
  contactsDisponibles: Contact[];
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [contactId, setContactId] = useState(consentement?.contactId ?? "");
  const [type, setType] = useState(consentement?.type ?? "");
  const [accorde, setAccorde] = useState(consentement?.accorde ?? false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = consentement
      ? `/api/consentements/${consentement.id}`
      : "/api/consentements";
    const methode = consentement ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactId, type, accorde }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer le consentement.");
      return;
    }

    router.push("/consentements");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Contact
        <select
          value={contactId}
          onChange={(e) => setContactId(e.target.value)}
          required
        >
          <option value="" disabled>
            Choisir un contact
          </option>
          {contactsDisponibles.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Type
        <input value={type} onChange={(e) => setType(e.target.value)} required />
      </label>
      <label>
        <input
          type="checkbox"
          checked={accorde}
          onChange={(e) => setAccorde(e.target.checked)}
        />
        Accordé
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {consentement && (
        <BoutonSuppression
          url={`/api/consentements/${consentement.id}`}
          redirectionApres="/consentements"
          afficher={peutSupprimer}
        />
      )}
    </form>
  );
}
