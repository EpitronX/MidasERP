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
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem 1rem",
        maxWidth: "none",
        margin: 0,
      }}
    >
      <div style={{ width: "100%", maxWidth: "480px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "1rem",
            marginBottom: "1.5rem",
          }}
        >
          {/* TODO: Remplacer par <img /brand/logo-midas-vert.png> dès dépôt du binaire public/brand/ (branding V4.5-B). */}
          <span
            className="cut-xs"
            aria-hidden="true"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "64px",
              height: "64px",
              background: "var(--accent-solid)",
              color: "var(--accent-ink)",
              fontFamily: "var(--disp)",
              fontSize: "2rem",
              lineHeight: 1,
              flex: "none",
            }}
          >
            M
          </span>
          <div>
            <p
              style={{
                margin: 0,
                fontSize: "0.75rem",
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "var(--ink-faint)",
              }}
            >
              Espace de gestion
            </p>
            <h1
              className="kpi-display"
              style={{
                margin: 0,
                fontSize: "clamp(2.2rem, 6vw, 3.4rem)",
                color: "var(--ink)",
              }}
            >
              MIDAS ERP
            </h1>
          </div>
        </div>

        <section
          className="cut"
          aria-labelledby="login-title"
          style={{
            background: "var(--couleur-surface)",
            border: "1px solid var(--line)",
            padding: "1.75rem 1.5rem 1.5rem",
            boxShadow: "0 16px 40px -20px var(--glass-shadow)",
          }}
        >
          <p
            style={{
              margin: "0 0 0.35rem 0",
              fontSize: "0.75rem",
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "var(--ink-faint)",
            }}
          >
            Accès sécurisé
          </p>
          <h2
            id="login-title"
            style={{
              margin: "0 0 0.25rem 0",
              fontFamily: "var(--disp)",
              fontSize: "2rem",
              lineHeight: 1,
              letterSpacing: "0.02em",
              textTransform: "uppercase",
              color: "var(--ink)",
            }}
          >
            Connexion
          </h2>
          <p
            style={{
              margin: "0 0 1.25rem 0",
              fontSize: "0.9rem",
              color: "var(--ink-soft)",
              maxWidth: "32ch",
            }}
          >
            Connectez-vous pour accéder à votre espace.
          </p>

          <form onSubmit={soumettre} style={{ maxWidth: "none", marginTop: 0 }}>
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
            {erreur && (
              <p role="alert" style={{ color: "var(--bad)", margin: 0 }}>
                {erreur}
              </p>
            )}
            <button
              type="submit"
              disabled={enCours}
              aria-label="Se connecter"
              className="btn-primary cut-xs"
              style={{ marginTop: "0.5rem", alignSelf: "flex-start" }}
            >
              {enCours ? "Connexion en cours…" : "Se connecter"}
            </button>
          </form>
        </section>

        <p
          style={{
            margin: "1rem 0 0",
            fontSize: "0.8rem",
            color: "var(--ink-faint)",
          }}
        >
          MIDAS ERP — plateforme de gestion
        </p>
      </div>
    </main>
  );
}
