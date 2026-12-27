"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { contacts } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Contact = InferSelectModel<typeof contacts>;

export default function ContactForm({ contact }: { contact: Contact }) {
  const router = useRouter();
  const [nom, setNom] = useState(contact.nom);
  const [email, setEmail] = useState(contact.email ?? "");
  const [telephone, setTelephone] = useState(contact.telephone ?? "");
  const [adresse, setAdresse] = useState(contact.adresse ?? "");
  const [accepteEmails, setAccepteEmails] = useState(contact.accepteEmails);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurRgpd, setErreurRgpd] = useState<string | null>(null);

  async function anonymiser() {
    if (
      !window.confirm(
        "Effacer définitivement le nom, l'e-mail, le téléphone et l'adresse de ce contact ? Ses adhésions, billets et paiements restent liés mais anonymisés. Action irréversible.",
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
      body: JSON.stringify({ nom, email, telephone, adresse, accepteEmails }),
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
        Téléphone
        <input
          value={telephone}
          onChange={(e) => setTelephone(e.target.value)}
        />
      </label>
      <label>
        Adresse
        <input value={adresse} onChange={(e) => setAdresse(e.target.value)} />
      </label>
      <label>
        <input
          type="checkbox"
          checked={accepteEmails}
          onChange={(e) => setAccepteEmails(e.target.checked)}
        />
        Accepte les e-mails
      </label>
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
