"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { vitrineInformations } from "@/db/schema-metier";

type Informations = InferSelectModel<typeof vitrineInformations>;

export default function ParametresVitrineForm({
  informations,
}: {
  informations: Informations | null;
}) {
  const router = useRouter();
  const [texte, setTexte] = useState(informations?.texte ?? "");
  const [adresse, setAdresse] = useState(informations?.adresse ?? "");
  const [email, setEmail] = useState(informations?.email ?? "");
  const [telephone, setTelephone] = useState(informations?.telephone ?? "");
  const [horaires, setHoraires] = useState(informations?.horaires ?? "");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/vitrine-informations", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texte, adresse, email, telephone, horaires }),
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
        Présentation (texte enrichi : **gras**, *italique*, lignes "- ")
        <textarea
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          rows={6}
        />
      </label>
      <label>
        Adresse
        <input value={adresse} onChange={(e) => setAdresse(e.target.value)} />
      </label>
      <label>
        E-mail de contact
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Téléphone
        <input value={telephone} onChange={(e) => setTelephone(e.target.value)} />
      </label>
      <label>
        Horaires
        <textarea
          value={horaires}
          onChange={(e) => setHoraires(e.target.value)}
          rows={3}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
    </form>
  );
}
