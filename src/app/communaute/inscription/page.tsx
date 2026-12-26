"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function InscriptionCommunautePage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [nomAffiche, setNomAffiche] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/communaute/auth/inscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, motDePasse, nomAffiche }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de créer le compte.");
      return;
    }

    router.push("/communaute/mes-contributions");
    router.refresh();
  }

  return (
    <main>
      <h1>Créer un compte contributeur</h1>
      <p>
        Ce compte sert uniquement à partager des modules ou questionnaires
        sur l&apos;espace communautaire, indépendamment de votre compte MIDAS
        ERP si vous êtes déjà client.
      </p>
      <form onSubmit={soumettre}>
        <label>
          Nom affiché publiquement
          <input
            value={nomAffiche}
            onChange={(e) => setNomAffiche(e.target.value)}
            required
          />
        </label>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Mot de passe (12 caractères minimum)
          <input
            type="password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            minLength={12}
            required
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer le compte</button>
      </form>
    </main>
  );
}
