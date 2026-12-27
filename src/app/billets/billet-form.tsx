"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { billets, evenements, contacts } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";
import { useCreationOptimiste } from "@/lib/use-creation-optimiste";
import {
  lireValeurHabituelle,
  memoriserValeurHabituelle,
} from "@/lib/valeur-habituelle";

type Billet = InferSelectModel<typeof billets>;
type Evenement = Pick<InferSelectModel<typeof evenements>, "id" | "nom">;
type Contact = Pick<InferSelectModel<typeof contacts>, "id" | "nom">;

interface BilletListe {
  id: string;
  prix: string;
  dateAchat: string;
  source: string | null;
  evenementNom: string | null;
  contactNom: string | null;
}

export default function BilletForm({
  billet,
  evenementsDisponibles,
  contactsDisponibles,
}: {
  billet?: Billet;
  evenementsDisponibles: Evenement[];
  contactsDisponibles: Contact[];
}) {
  const router = useRouter();
  const [evenementId, setEvenementId] = useState(billet?.evenementId ?? "");
  const [contactId, setContactId] = useState(billet?.contactId ?? "");
  // Valeur par défaut intelligente : la source habituelle (ex. "Guichet",
  // "En ligne"), mémorisée localement après le dernier billet saisi.
  const [prix, setPrix] = useState(billet?.prix ?? "");
  const [source, setSource] = useState(
    billet?.source ?? (billet ? "" : lireValeurHabituelle("billet-source")),
  );
  const [erreur, setErreur] = useState<string | null>(null);

  const creation = useCreationOptimiste<
    BilletListe,
    { evenementId: string; contactId: string | null; prix: number; source: string | null }
  >(
    ["billets"],
    async (corps) => {
      const reponse = await fetch("/api/billets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (!reponse.ok) throw new Error("Impossible d'enregistrer le billet.");
      return (await reponse.json()) as BilletListe;
    },
    (corps, idTemporaire) => ({
      id: idTemporaire,
      prix: String(corps.prix),
      dateAchat: new Date().toISOString(),
      source: corps.source,
      evenementNom:
        evenementsDisponibles.find((e) => e.id === corps.evenementId)?.nom ?? null,
      contactNom: contactsDisponibles.find((c) => c.id === corps.contactId)?.nom ?? null,
    }),
  );

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (billet) {
      const response = await fetch(`/api/billets/${billet.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          evenementId,
          contactId: contactId || null,
          prix: prix ? Number(prix) : undefined,
          source: source || null,
        }),
      });

      if (!response.ok) {
        setErreur("Impossible d'enregistrer le billet.");
        return;
      }

      router.push("/billets");
      router.refresh();
      return;
    }

    memoriserValeurHabituelle("billet-source", source);
    router.push("/billets");
    creation.mutate({
      evenementId,
      contactId: contactId || null,
      prix: Number(prix),
      source: source || null,
    });
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Événement
        <select
          value={evenementId}
          onChange={(e) => setEvenementId(e.target.value)}
          required
        >
          <option value="" disabled>
            Choisir un événement
          </option>
          {evenementsDisponibles.map((evenement) => (
            <option key={evenement.id} value={evenement.id}>
              {evenement.nom}
            </option>
          ))}
        </select>
      </label>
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
        Prix (€)
        <input
          type="number"
          step="0.01"
          min="0"
          value={prix}
          onChange={(e) => setPrix(e.target.value)}
          required
        />
      </label>
      <label>
        Source
        <input value={source ?? ""} onChange={(e) => setSource(e.target.value)} />
      </label>
      {(erreur || creation.isError) && (
        <p role="alert">{erreur ?? "Impossible d'enregistrer le billet."}</p>
      )}
      <button type="submit">Enregistrer</button>
      {billet && (
        <BoutonSuppression
          url={`/api/billets/${billet.id}`}
          redirectionApres="/billets"
        />
      )}
    </form>
  );
}
