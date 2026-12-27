"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { contacts } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";
import ChampsPersonnalisesEdition from "@/components/champs-personnalises-edition";

type Contact = InferSelectModel<typeof contacts>;

export default function ContactForm({ contact }: { contact: Contact }) {
  const router = useRouter();
  const [nom, setNom] = useState(contact.nom);
  const [email, setEmail] = useState(contact.email ?? "");
  const [accepteEmails, setAccepteEmails] = useState(contact.accepteEmails);
  const [champsPersonnalises, setChampsPersonnalises] = useState(
    (contact.champsPersonnalises as Record<string, unknown>) ?? {},
  );
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurRgpd, setErreurRgpd] = useState<string | null>(null);

  async function anonymiser() {
    if (
      !window.confirm(
        "Effacer définitivement le nom, l'e-mail et le téléphone de ce contact ? Ses adhésions, billets et paiements restent liés mais anonymisés. Action irréversible.",
      )
    ) {
      return;
    }
    setErreurRgpd(null);
    const response = await fetch(`/api/contacts/${contact.id}/anonymiser`, {
      method: "POST",
    });
    if (!response.ok) {
      setErreurRgpd("Impossible d'anonymiser ce contact.");
      return;
    }
    router.refresh();
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/contacts/${contact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, email, accepteEmails, champsPersonnalises }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer les modifications.");
      return;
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
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={accepteEmails}
          onChange={(e) => setAccepteEmails(e.target.checked)}
        />
        Accepte les e-mails
      </label>
      <ChampsPersonnalisesEdition
        entite="contact"
        valeurs={champsPersonnalises}
        onChange={setChampsPersonnalises}
      />
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/contacts/${contact.id}`}
        redirectionApres="/contacts"
      />
      <p>
        <a href={`/api/contacts/${contact.id}/export`} target="_blank" rel="noreferrer">
          Exporter les données (RGPD, droit à la portabilité)
        </a>
      </p>
      <p>
        <button type="button" onClick={anonymiser}>
          Anonymiser (RGPD, droit à l&apos;effacement)
        </button>
        {erreurRgpd && <span role="alert"> {erreurRgpd}</span>}
      </p>
    </form>
  );
}
