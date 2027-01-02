"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ConnecteurAffiche = {
  id: string;
  canal: "email" | "instagram" | "whatsapp";
  fournisseur: string | null;
  compteLabel: string | null;
  connecte: boolean;
  updatedAt: Date;
} | null;

export default function ConnecteurProspectionForm({
  canal,
  connecteur,
}: {
  canal: "email" | "instagram" | "whatsapp";
  connecteur: ConnecteurAffiche;
}) {
  const router = useRouter();
  const [fournisseur, setFournisseur] = useState(
    connecteur?.fournisseur ?? "gmail",
  );
  const [compteLabel, setCompteLabel] = useState(connecteur?.compteLabel ?? "");
  const [hote, setHote] = useState("");
  const [port, setPort] = useState(587);
  const [utilisateur, setUtilisateur] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [token, setToken] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  function secretPourCanal(): string {
    if (canal === "email") {
      return JSON.stringify({
        hote,
        port,
        securise: port === 465,
        utilisateur,
        motDePasse,
      });
    }
    if (canal === "whatsapp") {
      return JSON.stringify({ phoneNumberId, token });
    }
    return token;
  }

  async function connecter(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setEnCours(true);

    const response = await fetch("/api/connecteurs-prospection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        canal,
        fournisseur: canal === "email" ? fournisseur : null,
        compteLabel,
        secret: secretPourCanal(),
      }),
    });

    setEnCours(false);
    if (!response.ok) {
      setErreur("Connexion refusée : vérifiez les informations saisies.");
      return;
    }
    router.refresh();
  }

  async function deconnecter() {
    setEnCours(true);
    await fetch(`/api/connecteurs-prospection/${canal}`, { method: "DELETE" });
    setEnCours(false);
    router.refresh();
  }

  if (connecteur?.connecte) {
    return (
      <div>
        <p>
          Connecté : <strong>{connecteur.compteLabel}</strong>
        </p>
        <button onClick={deconnecter} disabled={enCours}>
          Déconnecter
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={connecter}>
      <label>
        Compte (affiché dans l&apos;application)
        <input
          value={compteLabel}
          onChange={(e) => setCompteLabel(e.target.value)}
          required
        />
      </label>

      {canal === "email" && (
        <>
          <label>
            Fournisseur
            <select
              value={fournisseur}
              onChange={(e) => setFournisseur(e.target.value)}
            >
              <option value="gmail">Gmail</option>
              <option value="outlook">Outlook</option>
              <option value="imap">Autre (IMAP/SMTP)</option>
            </select>
          </label>
          <p>
            Utilisez un mot de passe d&apos;application (pas votre mot de
            passe principal), généré depuis les paramètres de sécurité de
            votre fournisseur mail.
          </p>
          <label>
            Serveur SMTP
            <input value={hote} onChange={(e) => setHote(e.target.value)} required />
          </label>
          <label>
            Port
            <input
              type="number"
              value={port}
              onChange={(e) => setPort(Number(e.target.value))}
              required
            />
          </label>
          <label>
            Adresse e-mail
            <input
              type="email"
              value={utilisateur}
              onChange={(e) => setUtilisateur(e.target.value)}
              required
            />
          </label>
          <label>
            Mot de passe d&apos;application
            <input
              type="password"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              required
            />
          </label>
        </>
      )}

      {canal === "whatsapp" && (
        <>
          <label>
            Identifiant du numéro (phone_number_id, API Cloud WhatsApp)
            <input
              value={phoneNumberId}
              onChange={(e) => setPhoneNumberId(e.target.value)}
              required
            />
          </label>
          <label>
            Jeton d&apos;accès
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </label>
        </>
      )}

      {canal === "instagram" && (
        <label>
          Jeton d&apos;accès (compte professionnel connecté via Instagram
          Login)
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />
        </label>
      )}

      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" disabled={enCours}>
        Connecter
      </button>
    </form>
  );
}
