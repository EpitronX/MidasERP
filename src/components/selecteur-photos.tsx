"use client";

import { useState } from "react";

// Textes avec une URL par ligne (URLs externes collées à la main ou
// fichiers uploadés), plus un bouton d'upload qui ajoute l'URL renvoyée.
export default function SelecteurPhotos({
  value,
  onChange,
}: {
  value: string;
  onChange: (valeur: string) => void;
}) {
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function televerser(event: React.ChangeEvent<HTMLInputElement>) {
    const fichiers = event.target.files;
    if (!fichiers || fichiers.length === 0) return;

    setEnvoi(true);
    setErreur(null);

    const urlsAjoutees: string[] = [];
    for (const fichier of Array.from(fichiers)) {
      const formulaire = new FormData();
      formulaire.append("fichier", fichier);

      const response = await fetch("/api/pages-publiques/upload", {
        method: "POST",
        body: formulaire,
      });

      if (!response.ok) {
        const corps = await response.json().catch(() => null);
        setErreur(corps?.error ?? "Impossible d'envoyer ce fichier.");
        continue;
      }

      const { url } = await response.json();
      urlsAjoutees.push(url);
    }

    setEnvoi(false);
    event.target.value = "";

    if (urlsAjoutees.length === 0) return;
    const lignesExistantes = value.split("\n").filter(Boolean);
    onChange([...lignesExistantes, ...urlsAjoutees].join("\n"));
  }

  return (
    <div>
      <label>
        Photos (collez une URL par ligne, ou téléversez un fichier ;
        1 incluse, davantage selon votre offre)
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          placeholder="https://..."
        />
      </label>
      <label>
        Téléverser une photo (jpeg, png, webp ou gif, 5 Mo maximum)
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={televerser}
          disabled={envoi}
        />
      </label>
      {envoi && <p>Envoi en cours…</p>}
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}
