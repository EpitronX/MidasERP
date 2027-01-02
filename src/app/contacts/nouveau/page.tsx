"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CandidatEntreprise } from "@/lib/recherche-entreprises";

export default function NouveauContactPage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [siret, setSiret] = useState("");
  const [adresse, setAdresse] = useState("");
  const [tvaIntracommunautaire, setTvaIntracommunautaire] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  const [candidats, setCandidats] = useState<CandidatEntreprise[]>([]);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [erreurRecherche, setErreurRecherche] = useState<string | null>(null);

  async function rechercherEntreprise() {
    if (!nom.trim()) return;
    setRechercheEnCours(true);
    setErreurRecherche(null);
    setCandidats([]);

    const response = await fetch(
      `/api/recherche-entreprises?q=${encodeURIComponent(nom)}`,
    );
    setRechercheEnCours(false);

    if (!response.ok) {
      setErreurRecherche("Recherche indisponible, saisissez les informations manuellement.");
      return;
    }

    const resultats: CandidatEntreprise[] = await response.json();
    if (resultats.length === 0) {
      setErreurRecherche("Aucune entreprise trouvée pour ce nom.");
    }
    setCandidats(resultats);
  }

  function choisirCandidat(candidat: CandidatEntreprise) {
    setNom(candidat.nom);
    setSiret(candidat.siret ?? "");
    setAdresse(candidat.adresse ?? "");
    setTvaIntracommunautaire(candidat.tvaIntracommunautaire ?? "");
    setCandidats([]);
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);

    const response = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom,
        email,
        telephone,
        siret,
        adresse,
        tvaIntracommunautaire,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de créer le contact.");
      return;
    }

    router.push("/contacts");
    router.refresh();
  }

  return (
    <main>
      <h1>Nouveau contact</h1>
      <form onSubmit={soumettre}>
        <label>
          Nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <button
          type="button"
          onClick={rechercherEntreprise}
          disabled={rechercheEnCours || !nom.trim()}
        >
          {rechercheEnCours ? "Recherche…" : "Rechercher cette entreprise (SIRET)"}
        </button>
        <div aria-live="polite" aria-atomic="true">
          {erreurRecherche && <p role="alert">{erreurRecherche}</p>}
          {candidats.length > 0 && (
            <p>{candidats.length} résultat{candidats.length > 1 ? "s" : ""} trouvé{candidats.length > 1 ? "s" : ""}.</p>
          )}
        </div>
        {candidats.length > 0 && (
          <ul aria-label="Résultats de recherche d'entreprise">
            {candidats.map((candidat) => (
              <li key={candidat.siren}>
                <button type="button" onClick={() => choisirCandidat(candidat)}>
                  {candidat.nom}
                  {candidat.siret ? ` — SIRET ${candidat.siret}` : ""}
                  {candidat.adresse ? ` — ${candidat.adresse}` : ""}
                </button>
              </li>
            ))}
          </ul>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Téléphone
          <input
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
          />
        </label>
        <label>
          SIRET
          <input
            value={siret}
            onChange={(e) => setSiret(e.target.value)}
            maxLength={14}
          />
        </label>
        <label>
          Adresse
          <input value={adresse} onChange={(e) => setAdresse(e.target.value)} />
        </label>
        <label>
          TVA intracommunautaire
          <input
            value={tvaIntracommunautaire}
            onChange={(e) => setTvaIntracommunautaire(e.target.value)}
          />
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit">Créer</button>
      </form>
    </main>
  );
}
