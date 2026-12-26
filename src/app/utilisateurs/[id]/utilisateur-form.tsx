"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BoutonSuppression from "@/components/bouton-suppression";

const ROLES = ["administrateur", "gestionnaire", "mc", "artiste"] as const;

// "editeur" (équipe MIDAS, voir src/db/creer-editeur.ts) est un rôle
// possible en base mais volontairement absent de ROLES : il ne doit pas
// être assignable depuis cet écran, pour qu'un administrateur client ne
// puisse pas se l'auto-attribuer. Un compte existant avec ce rôle reste
// affichable (lecture seule du champ) sans pouvoir être choisi ici.
type Utilisateur = {
  id: string;
  nom: string;
  email: string;
  role: (typeof ROLES)[number] | "editeur";
  actif: boolean;
  artisteId: string | null;
};

export default function UtilisateurForm({
  utilisateur,
}: {
  utilisateur: Utilisateur;
}) {
  const router = useRouter();
  const [nom, setNom] = useState(utilisateur.nom);
  const [email, setEmail] = useState(utilisateur.email);
  const [role, setRole] = useState(utilisateur.role);
  const [actif, setActif] = useState(utilisateur.actif);
  const [artisteId, setArtisteId] = useState(utilisateur.artisteId ?? "");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch(`/api/utilisateurs/${utilisateur.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        email,
        role,
        actif,
        artisteId: artisteId || null,
        ...(motDePasse ? { motDePasse } : {}),
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    router.refresh();
  }

  return (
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
        Actif
        <input
          type="checkbox"
          checked={actif}
          onChange={(e) => setActif(e.target.checked)}
        />
      </label>
      <label>
        Nouveau mot de passe (laisser vide pour ne pas changer)
        <input
          type="password"
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          minLength={12}
        />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit">Enregistrer</button>
      <BoutonSuppression
        url={`/api/utilisateurs/${utilisateur.id}`}
        redirectionApres="/utilisateurs"
      />
    </form>
  );
}
