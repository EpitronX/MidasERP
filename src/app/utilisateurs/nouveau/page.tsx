"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ModaleMiseANiveau from "@/components/modale-mise-a-niveau";

const ROLES = ["administrateur", "gestionnaire", "mc", "artiste", "pilotage"] as const;

export default function NouvelUtilisateurPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("mc");
  const [motDePasse, setMotDePasse] = useState("");
  const [artisteId, setArtisteId] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [messageMiseANiveau, setMessageMiseANiveau] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/utilisateurs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        email,
        role,
        motDePasse,
        artisteId: artisteId || null,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      if (response.status === 409 && corps?.raison === "plafond_atteint") {
        setMessageMiseANiveau(corps.error);
        return;
      }
      setErreur(corps?.error ?? "Impossible de créer le compte.");
      return;
    }

    router.push("/utilisateurs");
    router.refresh();
  }

  return (
    <main>
      <h1>Nouveau compte</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          E-mail
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Rôle
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as (typeof ROLES)[number])}
          >
            {ROLES.map((valeur) => (
              <option key={valeur} value={valeur}>
                {valeur}
              </option>
            ))}
          </select>
        </label>
        {role === "artiste" && (
          <label>
            Identifiant de la fiche Artistes liée
            <input
              value={artisteId}
              onChange={(e) => setArtisteId(e.target.value)}
              placeholder="UUID de la fiche Artistes"
            />
          </label>
        )}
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
        <button type="submit">Créer</button>
      </form>
      {messageMiseANiveau && (
        <ModaleMiseANiveau
          message={messageMiseANiveau}
          onFermer={() => setMessageMiseANiveau(null)}
        />
      )}
    </main>
  );
}
