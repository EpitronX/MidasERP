"use client";

import { useState } from "react";
import Link from "next/link";
import { SCOPES_API_PUBLIQUE_DISPONIBLES } from "@/lib/api-publique-scopes";

const LIBELLE_SCOPE: Record<string, string> = {
  "evenements:lecture": "Événements — lecture",
  "evenements:ecriture": "Événements — écriture",
  "lieux:lecture": "Lieux — lecture",
  "billets:lecture": "Billets — lecture",
  "billets:ecriture": "Billets — écriture",
  "contacts:lecture": "Contacts — lecture (données personnelles)",
};

export default function NouvelleCleForm() {
  const [nom, setNom] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);

  function basculerScope(scope: string) {
    setScopes((actuels) =>
      actuels.includes(scope)
        ? actuels.filter((s) => s !== scope)
        : [...actuels, scope],
    );
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    if (scopes.length === 0) {
      setErreur("Sélectionnez au moins un scope.");
      return;
    }

    const response = await fetch("/api/parametres-api/cles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, scopes }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de créer la clé. Réessayez plus tard.");
      return;
    }

    const cree = await response.json();
    setSecret(cree.secret);
  }

  if (secret) {
    return (
      <div>
        <p role="alert">
          Clé créée. Notez ce secret maintenant : il ne sera plus jamais
          affiché.
        </p>
        <pre>{secret}</pre>
        <p>
          <Link href="/parametres-api">Retour à la liste des clés</Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={soumettre}>
      <label>
        Nom (ex. nom de l&apos;intégration)
        <input value={nom} onChange={(e) => setNom(e.target.value)} required />
      </label>
      <fieldset>
        <legend>Scopes</legend>
        {SCOPES_API_PUBLIQUE_DISPONIBLES.map((scope) => (
          <label key={scope}>
            <input
              type="checkbox"
              checked={scopes.includes(scope)}
              onChange={() => basculerScope(scope)}
            />
            {LIBELLE_SCOPE[scope] ?? scope}
          </label>
        ))}
      </fieldset>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Créer la clé</button>
    </form>
  );
}
