"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCreationOptimiste } from "@/lib/use-creation-optimiste";

interface Evenement {
  id: string;
  nom: string;
  date: string;
  statut: string;
  archive: boolean;
}

function aujourdhuiISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function NouvelEvenementPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  // Valeur par défaut intelligente : la date du jour, le cas le plus
  // fréquent (un événement se crée en général à son approche ou le jour
  // même, cf. demande d'optimisation de la saisie).
  const [date, setDate] = useState(aujourdhuiISO());

  const creation = useCreationOptimiste<Evenement, { nom: string; date: string }>(
    ["evenements", { afficherArchives: false }],
    async (corps) => {
      const reponse = await fetch("/api/evenements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (!reponse.ok) throw new Error("Impossible de créer l'événement.");
      return (await reponse.json()) as Evenement;
    },
    (corps, idTemporaire) => ({
      id: idTemporaire,
      nom: corps.nom,
      date: corps.date,
      statut: "prevu",
      archive: false,
    }),
  );

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    // Mise à jour optimiste : l'événement apparaît dans la liste
    // immédiatement, avant la confirmation du serveur ; navigation tout de
    // suite, pas d'attente de la réponse réseau.
    router.push("/evenements");
    creation.mutate({ nom, date });
  }

  return (
    <main>
      <h1>Nouvel événement</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </label>
        {creation.isError && (
          <p role="alert">Impossible de créer l&apos;événement.</p>
        )}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
