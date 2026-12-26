"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function FormulaireReponse({ filId }: { filId: string }) {
  const router = useRouter();
  const [contenu, setContenu] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [nonConnecte, setNonConnecte] = useState(false);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setNonConnecte(false);

    const response = await fetch(`/api/communaute/forum/fils/${filId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contenu }),
    });

    if (response.status === 401) {
      setNonConnecte(true);
      return;
    }

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'envoyer la réponse.");
      return;
    }

    setContenu("");
    router.refresh();
  }

  return (
    <form onSubmit={soumettre}>
      <h2>Répondre</h2>
      {nonConnecte && (
        <p role="alert">
          Vous devez être connecté pour répondre.{" "}
          <Link href="/communaute/connexion">Se connecter</Link> ou{" "}
          <Link href="/communaute/inscription">créer un compte</Link>.
        </p>
      )}
      <label>
        Message
        <textarea
          value={contenu}
          onChange={(e) => setContenu(e.target.value)}
          rows={4}
          required
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Envoyer</button>
    </form>
  );
}
