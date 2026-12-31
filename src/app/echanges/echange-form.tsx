"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { echanges, contacts } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";

type Echange = InferSelectModel<typeof echanges>;
type Contact = Pick<InferSelectModel<typeof contacts>, "id" | "nom">;

export default function EchangeForm({
  echange,
  contactsDisponibles,
  peutSupprimer = true,
}: {
  echange?: Echange;
  contactsDisponibles: Contact[];
  /** Droit `echanges:suppression` du session (défaut `true` : page `nouveau`). */
  peutSupprimer?: boolean;
}) {
  const router = useRouter();
  const [contactId, setContactId] = useState(echange?.contactId ?? "");
  const [canal, setCanal] = useState(echange?.canal ?? "");
  const [resume, setResume] = useState(echange?.resume ?? "");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const url = echange ? `/api/echanges/${echange.id}` : "/api/echanges";
    const methode = echange ? "PATCH" : "POST";

    const response = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contactId: contactId || null,
        canal: canal || null,
        resume: resume || null,
        // PATCH : champVersion (validation.ts) exige le numéro de version lu,
        // pour le verrouillage optimiste — absent → 400 systématique.
        // Le POST (`echangeSchema` seul) n'exige pas `version` : on ne l'ajoute
        // que si un échange existant est en édition.
        ...(echange ? { version: echange.version } : {}),
      }),
    });

    if (!response.ok) {
      setErreur("Impossible d'enregistrer l'échange.");
      return;
    }

    router.push("/echanges");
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
        Canal
        <input value={canal ?? ""} onChange={(e) => setCanal(e.target.value)} />
      </label>
      <label>
        Résumé
        <textarea value={resume ?? ""} onChange={(e) => setResume(e.target.value)} />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      {echange && (
        <BoutonSuppression
          afficher={peutSupprimer}
          url={`/api/echanges/${echange.id}`}
          redirectionApres="/echanges"
        />
      )}
    </form>
  );
}
