"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NouveauSujetForumPage() {
  const router = useRouter();
  const [titre, setTitre] = useState("");
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [nonConnecte, setNonConnecte] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setNonConnecte(false);

    const response = await fetch("/api/communaute/forum/fils", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titre, message }),
    });

    if (response.status === 401) {
      setNonConnecte(true);
      return;
    }

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de créer le sujet.");
      return;
    }

    const fil = await response.json();
    router.push(`/communaute/forum/${fil.id}`);
    router.refresh();
  }

  return (
    <main>
      <h1>Ouvrir un sujet</h1>
      {nonConnecte && (
        <p role="alert">
          Vous devez être connecté pour ouvrir un sujet.{" "}
          <Link href="/communaute/connexion">Se connecter</Link> ou{" "}
          <Link href="/communaute/inscription">créer un compte</Link>.
        </p>
      )}
      <form onSubmit={soumettre}>
        <label>
          Titre du sujet
          <input value={titre} onChange={(e) => setTitre(e.target.value)} required />
        </label>
        <label>
          Message
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={6}
            required
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Publier</button>
      </form>
    </main>
  );
}
