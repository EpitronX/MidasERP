"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { adherents, contacts } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";
import { useCreationOptimiste } from "@/lib/use-creation-optimiste";

type Adherent = InferSelectModel<typeof adherents>;
type Contact = Pick<InferSelectModel<typeof contacts>, "id" | "nom">;

interface AdherentListe {
  id: string;
  dateAdhesion: string;
  alerte: boolean;
  contactNom: string | null;
}

function aujourdhuiISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function AdherentForm({
  adherent,
  contactsDisponibles,
}: {
  adherent?: Adherent;
  contactsDisponibles: Contact[];
}) {
  const router = useRouter();
  const [contactId, setContactId] = useState(adherent?.contactId ?? "");
  // Valeur par défaut intelligente : date du jour, le cas le plus fréquent
  // (une adhésion s'enregistre en général au moment où elle est reçue).
  const [dateAdhesion, setDateAdhesion] = useState(
    adherent?.dateAdhesion ?? aujourdhuiISO(),
  );
  const [alerte, setAlerte] = useState(adherent?.alerte ?? false);
  const [erreur, setErreur] = useState<string | null>(null);

  const creation = useCreationOptimiste<
    AdherentListe,
    { contactId: string | null; dateAdhesion: string; alerte: boolean }
  >(
    ["adherents"],
    async (corps) => {
      const reponse = await fetch("/api/adherents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (!reponse.ok) throw new Error("Impossible d'enregistrer l'adhérent.");
      return (await reponse.json()) as AdherentListe;
    },
    (corps, idTemporaire) => ({
      id: idTemporaire,
      dateAdhesion: corps.dateAdhesion,
      alerte: corps.alerte,
      contactNom: contactsDisponibles.find((c) => c.id === corps.contactId)?.nom ?? null,
    }),
  );

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (adherent) {
      const response = await fetch(`/api/adherents/${adherent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: contactId || null,
          dateAdhesion,
          alerte,
        }),
      });

      if (!response.ok) {
        setErreur("Impossible d'enregistrer l'adhérent.");
        return;
      }

      router.push("/adherents");
      router.refresh();
      return;
    }

    router.push("/adherents");
    creation.mutate({ contactId: contactId || null, dateAdhesion, alerte });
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
      {(erreur || creation.isError) && (
        <p role="alert">{erreur ?? "Impossible d'enregistrer l'adhérent."}</p>
      )}
      <button type="submit">Enregistrer</button>
      {adherent && (
        <BoutonSuppression
          url={`/api/adherents/${adherent.id}`}
          redirectionApres="/adherents"
        />
      )}
    </form>
  );
}
