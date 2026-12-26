"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { abonnements, clients } from "@/db/schema";
import BoutonSuppression from "@/components/bouton-suppression";

type Client = InferSelectModel<typeof clients>;
type Abonnement = InferSelectModel<typeof abonnements>;

function dateEnSaisie(date: Date | string | null): string {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

export default function ClientForm({
  client,
  abonnement,
}: {
  client: Client;
  abonnement: Abonnement | null;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(client.nom);
  const [typeStructure, setTypeStructure] = useState(client.typeStructure);
  const [email, setEmail] = useState(client.email);
  const [palier, setPalier] = useState(abonnement?.palier ?? "decouverte");
  const [statut, setStatut] = useState(abonnement?.statut ?? "essai");
  const [dateFin, setDateFin] = useState(dateEnSaisie(abonnement?.dateFin ?? null));
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const reponseClient = await fetch(`/api/clients/${client.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, typeStructure, email }),
    });

    if (!reponseClient.ok) {
      setErreur("Impossible d'enregistrer le client.");
      return;
    }

    if (abonnement) {
      const reponseAbonnement = await fetch(`/api/abonnements/${abonnement.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ palier, statut, dateFin }),
      });

      if (!reponseAbonnement.ok) {
        setErreur("Impossible d'enregistrer l'abonnement.");
        return;
      }
    }

    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <label>
        Type de structure
        <select
          value={typeStructure}
          onChange={(e) =>
            setTypeStructure(e.target.value as Client["typeStructure"])
          }
        >
          <option value="association">Association</option>
          <option value="pme">PME</option>
          <option value="tiers_lieu">Tiers-lieu</option>
        </select>
      </label>
      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>

      {abonnement && (
        <>
          <label>
            Palier
            <select
              value={palier}
              onChange={(e) => setPalier(e.target.value as Abonnement["palier"])}
            >
              <option value="decouverte">Découverte</option>
              <option value="essentiel">Essentiel</option>
              <option value="pro">Pro</option>
              <option value="custom">Custom</option>
            </select>
          </label>
          <label>
            Statut de l&apos;abonnement
            <select
              value={statut}
              onChange={(e) => setStatut(e.target.value as Abonnement["statut"])}
            >
              <option value="essai">Essai</option>
              <option value="actif">Actif</option>
              <option value="expire">Expiré</option>
              <option value="annule">Annulé</option>
            </select>
          </label>
          <label>
            Date de fin
            <input
              type="date"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
            />
          </label>
        </>
      )}

      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/clients/${client.id}`}
        redirectionApres="/editeur/clients"
        confirmation="Confirmez-vous la suppression de ce client et de son abonnement ?"
      />
    </form>
  );
}
