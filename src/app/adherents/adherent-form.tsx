"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { adherents, contacts } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";
import ModaleMiseANiveau from "@/components/modale-mise-a-niveau";

type Adherent = InferSelectModel<typeof adherents>;
type Contact = Pick<InferSelectModel<typeof contacts>, "id" | "nom">;

export default function AdherentForm({
  adherent,
  contactsDisponibles,
}: {
  adherent?: Adherent;
  contactsDisponibles: Contact[];
}) {
  const router = useRouter();
  const [contactId, setContactId] = useState(adherent?.contactId ?? "");
  const [dateAdhesion, setDateAdhesion] = useState(
    adherent?.dateAdhesion ?? "",
  );
  const [alerte, setAlerte] = useState(adherent?.alerte ?? false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [messageMiseANiveau, setMessageMiseANiveau] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = adherent ? `/api/adherents/${adherent.id}` : "/api/adherents";
    const methode = adherent ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contactId: contactId || null,
        dateAdhesion,
        alerte,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      if (response.status === 409 && corps?.raison === "plafond_atteint") {
        setMessageMiseANiveau(corps.error);
        return;
      }
      setErreur(corps?.error ?? "Impossible d'enregistrer l'adhérent.");
      return;
    }

    router.push("/adherents");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Contact
        <select value={contactId} onChange={(e) => setContactId(e.target.value)}>
          <option value="">Aucun</option>
          {contactsDisponibles.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date d&apos;adhésion
        <input
          type="date"
          value={dateAdhesion}
          onChange={(e) => setDateAdhesion(e.target.value)}
          required
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={alerte}
          onChange={(e) => setAlerte(e.target.checked)}
        />
        Alerte
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {adherent && (
        <BoutonSuppression
          url={`/api/adherents/${adherent.id}`}
          redirectionApres="/adherents"
        />
      )}
      {messageMiseANiveau && (
        <ModaleMiseANiveau
          message={messageMiseANiveau}
          onFermer={() => setMessageMiseANiveau(null)}
        />
      )}
    </form>
  );
}
