"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rendreTexteRiche } from "@/lib/texte-riche";

export default function NouvellePagePubliquePage() {
  const router = useRouter();
  const [titre, setTitre] = useState("");
  const [date, setDate] = useState("");
  const [contenu, setContenu] = useState("");
  const [photoUrls, setPhotoUrls] = useState("");
  const [publie, setPublie] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/pages-publiques", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titre,
        date: date || null,
        contenu,
        photoUrls: photoUrls
          .split("\n")
          .map((url) => url.trim())
          .filter(Boolean),
        publie,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de créer la page.");
      return;
    }

    router.push("/pages-publiques");
    router.refresh();
  }

  return (
    <main>
      <h1>Nouvelle page publique</h1>
      <form onSubmit={soumettre}>
        <label>
          Titre
          <input value={titre} onChange={(e) => setTitre(e.target.value)} required />
        </label>
        <label>
          Date (optionnelle)
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Contenu (**gras**, *italique*, lignes "- " pour une liste)
          <textarea
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            rows={8}
            required
          />
        </label>
        <label>
          Photos (une URL par ligne ; 1 incluse, davantage selon votre offre)
          <textarea
            value={photoUrls}
            onChange={(e) => setPhotoUrls(e.target.value)}
            rows={2}
            placeholder="https://..."
          />
        </label>
        <label>
          Publiée (visible des visiteurs)
          <input
            type="checkbox"
            checked={publie}
            onChange={(e) => setPublie(e.target.checked)}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
      {contenu && (
        <section>
          <h2>Aperçu</h2>
          <div dangerouslySetInnerHTML={{ __html: rendreTexteRiche(contenu) }} />
        </section>
      )}
    </main>
  );
}
