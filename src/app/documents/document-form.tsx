"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const TYPES = [
  { valeur: "facture", libelle: "Facture" },
  { valeur: "attestation", libelle: "Attestation" },
  { valeur: "contrat", libelle: "Contrat" },
  { valeur: "convention", libelle: "Convention" },
  { valeur: "devis", libelle: "Devis" },
  { valeur: "releve_bancaire", libelle: "Relevé bancaire" },
  { valeur: "correspondance", libelle: "Correspondance" },
  { valeur: "justificatif", libelle: "Justificatif" },
  { valeur: "autre", libelle: "Autre" },
] as const;

export default function DocumentForm() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [typeDocument, setTypeDocument] = useState<(typeof TYPES)[number]["valeur"]>("autre");
  const [dateDocument, setDateDocument] = useState("");
  const [description, setDescription] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (!fichier) {
      setErreur("Un fichier est requis (PDF, JPEG ou PNG).");
      return;
    }

    const formulaire = new FormData();
    formulaire.set("nom", nom);
    formulaire.set("typeDocument", typeDocument);
    if (dateDocument) formulaire.set("dateDocument", dateDocument);
    if (description) formulaire.set("description", description);
    formulaire.set("fichier", fichier);

    setEnvoi(true);
    const response = await fetch("/api/documents", {
      method: "POST",
      body: formulaire,
    });
    setEnvoi(false);

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer le document.");
      return;
    }

    router.push("/documents");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <label>
        Type
        <select
          value={typeDocument}
          onChange={(e) => setTypeDocument(e.target.value as (typeof TYPES)[number]["valeur"])}
        >
          {TYPES.map((type) => (
            <option key={type.valeur} value={type.valeur}>
              {type.libelle}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date du document
        <input
          type="date"
          value={dateDocument}
          onChange={(e) => setDateDocument(e.target.value)}
        />
      </label>
      <label>
        Description
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label>
        Fichier (PDF, JPEG ou PNG)
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
          required
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" disabled={envoi}>
        {envoi ? "Envoi en cours…" : "Enregistrer"}
      </button>
    </form>
  );
}
