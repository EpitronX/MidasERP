"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { organisationProfil } from "@/db/schema-metier";
import type { ResultatRechercheEntreprise } from "@/lib/recherche-entreprises";

type Profil = InferSelectModel<typeof organisationProfil>;

const LIBELLES_PROFIL = {
  auto_entrepreneur: "Auto-entrepreneur",
  association: "Association",
  pme: "PME",
} as const;

export default function StructureForm({ profil }: { profil: Profil | null }) {
  const router = useRouter();
  const [typeProfil, setTypeProfil] = useState<keyof typeof LIBELLES_PROFIL>(
    profil?.profil ?? "association",
  );
  const [raisonSociale, setRaisonSociale] = useState(profil?.raisonSociale ?? "");
  const [siret, setSiret] = useState(profil?.siret ?? "");
  const [siren, setSiren] = useState(profil?.siren ?? "");
  const [rna, setRna] = useState(profil?.rna ?? "");
  const [adresse, setAdresse] = useState(profil?.adresse ?? "");
  const [tva, setTva] = useState(profil?.tvaIntracommunautaire ?? "");

  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState<ResultatRechercheEntreprise[]>([]);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function rechercher(event: React.FormEvent) {
    event.preventDefault();
    if (recherche.trim().length < 2) return;
    setRechercheEnCours(true);
    setErreur(null);
    try {
      const reponse = await fetch(
        `/api/organisation-profil/recherche?q=${encodeURIComponent(recherche)}`,
      );
      const corps = await reponse.json();
      if (!reponse.ok) {
        setErreur(corps?.error ?? "Recherche impossible pour le moment.");
        return;
      }
      setResultats(corps.resultats ?? []);
    } finally {
      setRechercheEnCours(false);
    }
  }

  function appliquerResultat(resultat: ResultatRechercheEntreprise) {
    setRaisonSociale(resultat.nomComplet);
    setSiret(resultat.siret ?? "");
    setSiren(resultat.siren);
    setRna(resultat.rna ?? "");
    setAdresse(resultat.adresse ?? "");
    setTva(resultat.tva ?? "");
    if (resultat.estAssociation) setTypeProfil("association");
    else if (resultat.estEntrepreneurIndividuel) setTypeProfil("auto_entrepreneur");
    setResultats([]);
    setRecherche("");
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setMessage(null);

    const response = await fetch("/api/organisation-profil", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profil: typeProfil,
        raisonSociale,
        siret,
        siren,
        rna,
        adresse,
        tvaIntracommunautaire: tva,
      }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible d'enregistrer les modifications.");
      return;
    }

    setMessage("Profil enregistré.");
    router.refresh();
  }

  return (
    <>
      <form onSubmit={rechercher} className="parametres__recherche-entreprise">
        <label>
          Rechercher votre structure (nom, SIRET ou SIREN)
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Ex : Association MIDAS, ou son SIRET"
          />
        </label>
        <button type="submit" disabled={rechercheEnCours}>
          {rechercheEnCours ? "Recherche…" : "Rechercher"}
        </button>
      </form>

      {resultats.length > 0 && (
        <ul className="parametres__resultats-recherche">
          {resultats.map((resultat) => (
            <li key={resultat.siren}>
              <button type="button" onClick={() => appliquerResultat(resultat)}>
                <strong>{resultat.nomComplet}</strong>
                <br />
                {resultat.adresse ?? "Adresse inconnue"} — SIRET {resultat.siret ?? "n/c"}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={soumettre}>
        <fieldset>
          <legend>Profil juridique</legend>
          {(Object.keys(LIBELLES_PROFIL) as Array<keyof typeof LIBELLES_PROFIL>).map(
            (valeur) => (
              <label key={valeur}>
                <input
                  type="radio"
                  name="profil"
                  value={valeur}
                  checked={typeProfil === valeur}
                  onChange={() => setTypeProfil(valeur)}
                />
                {LIBELLES_PROFIL[valeur]}
              </label>
            ),
          )}
        </fieldset>

        <label>
          Raison sociale
          <input value={raisonSociale} onChange={(e) => setRaisonSociale(e.target.value)} />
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
          SIREN
          <input
            value={siren}
            onChange={(e) => setSiren(e.target.value)}
            maxLength={9}
          />
        </label>
        {typeProfil === "association" && (
          <label>
            Numéro RNA
            <input value={rna} onChange={(e) => setRna(e.target.value)} />
          </label>
        )}
        <label>
          Adresse du siège
          <input value={adresse} onChange={(e) => setAdresse(e.target.value)} />
        </label>
        <label>
          Numéro de TVA intracommunautaire
          <input value={tva} onChange={(e) => setTva(e.target.value)} />
        </label>

        {erreur && <p role="alert">{erreur}</p>}
        {message && <p role="status">{message}</p>}
        <button type="submit">Enregistrer</button>
      </form>
    </>
  );
}
