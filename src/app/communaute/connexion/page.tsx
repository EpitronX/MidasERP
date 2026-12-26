"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function ConnexionCommunautePage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/communaute/auth/connexion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, motDePasse }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Identifiants invalides.");
      return;
    }

    router.push("/communaute/mes-contributions");
    router.refresh();
  }

  return (
    <main>
      <h1>Connexion à l&apos;espace communautaire</h1>
      <form onSubmit={soumettre}>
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
          Mot de passe
          <input
            type="password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            required
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Se connecter</button>
      </form>
      <p>
        Pas encore de compte ?{" "}
        <Link href="/communaute/inscription">Créer un compte contributeur</Link>
      </p>
    </main>
  );
}
