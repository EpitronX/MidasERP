"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { champsPersonnalisesDefinitions } from "@/db/schema-metier";

type Definition = InferSelectModel<typeof champsPersonnalisesDefinitions>;

export function BoutonActif({ definition }: { definition: Definition }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);

  async function basculer() {
    setEnCours(true);
    await fetch(`/api/champs-personnalises/${definition.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif: !definition.actif }),
    });
    setEnCours(false);
    router.refresh();
  }

  return (
    <button type="button" onClick={basculer} disabled={enCours}>
      {definition.actif ? "Désactiver" : "Réactiver"}
    </button>
  );
}

export default function NouvelleDefinitionForm() {
  const router = useRouter();
  const [entite, setEntite] = useState<"contact" | "adherent" | "evenement">(
    "contact",
  );
  const [cle, setCle] = useState("");
  const [libelle, setLibelle] = useState("");
  const [type, setType] = useState<
    "texte" | "nombre" | "date" | "booleen" | "liste"
  >("texte");
  const [options, setOptions] = useState("");
  const [obligatoire, setObligatoire] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/champs-personnalises", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entite,
        cle,
        libelle,
        type,
        obligatoire,
        options:
          type === "liste"
            ? options
                .split(",")
                .map((option) => option.trim())
                .filter(Boolean)
            : null,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de créer ce champ.");
      return;
    }

    setCle("");
    setLibelle("");
    setOptions("");
    setObligatoire(false);
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Entité
        <select
          value={entite}
          onChange={(e) =>
            setEntite(e.target.value as "contact" | "adherent" | "evenement")
          }
        >
          <option value="contact">Contacts</option>
          <option value="adherent">Adhérents</option>
          <option value="evenement">Événements</option>
        </select>
      </label>
      <label>
        Clé (identifiant technique, ex. taille_tshirt)
        <input value={cle} onChange={(e) => setCle(e.target.value)} required />
      </label>
      <label>
        Libellé affiché
        <input
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          required
        />
      </label>
      <label>
        Type
        <select
          value={type}
          onChange={(e) =>
            setType(
              e.target.value as "texte" | "nombre" | "date" | "booleen" | "liste",
            )
          }
        >
          <option value="texte">Texte</option>
          <option value="nombre">Nombre</option>
          <option value="date">Date</option>
          <option value="booleen">Case à cocher</option>
          <option value="liste">Liste de choix</option>
        </select>
      </label>
      {type === "liste" && (
        <label>
          Options (séparées par des virgules)
          <input value={options} onChange={(e) => setOptions(e.target.value)} />
        </label>
      )}
      <label>
        <input
          type="checkbox"
          checked={obligatoire}
          onChange={(e) => setObligatoire(e.target.checked)}
        />
        Obligatoire
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Ajouter</button>
    </form>
  );
}
