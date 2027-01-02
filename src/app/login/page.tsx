"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  demarrerSuiviAnonyme,
  suivreEvenementMetier,
} from "@/lib/openreplay";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    demarrerSuiviAnonyme();
  }, []);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setEnCours(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, motDePasse }),
      });

      if (!response.ok) {
        setErreur("Identifiants invalides.");
        suivreEvenementMetier("connexion_echouee");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setErreur("Impossible de contacter le serveur. Vérifiez votre connexion puis réessayez.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <main>
      <h1>Connexion</h1>
      <form onSubmit={soumettre}>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="username"
          />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit" disabled={enCours} aria-label="Se connecter">
          {enCours ? "Connexion en cours…" : "Se connecter"}
        </button>
      </form>
    </main>
  );
}
