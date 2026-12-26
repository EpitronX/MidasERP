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
  const [accepteEmails, setAccepteEmails] = useState(contact.accepteEmails);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/contacts/${contact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, email, accepteEmails }),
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
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/contacts/${contact.id}`}
        redirectionApres="/contacts"
      />
    </form>
  );
}
