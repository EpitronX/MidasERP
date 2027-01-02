"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InferSelectModel } from "drizzle-orm";
import type { parametresEntite } from "@/db/schema-metier";
import type { CandidatEntreprise } from "@/lib/recherche-entreprises";

type Entite = InferSelectModel<typeof parametresEntite>;
type ProfilOrganisation = "auto_entrepreneur" | "association" | "pme";

const LIBELLES_PROFIL: Record<ProfilOrganisation, string> = {
  auto_entrepreneur: "Auto-entrepreneur",
  association: "Association",
  pme: "PME",
};

export default function StructureForm({
  entite,
  profilOrganisation,
  tauxReserveUrssaf,
  tauxReserveTva,
}: {
  entite: Entite | null;
  profilOrganisation: string;
  tauxReserveUrssaf: string | null;
  tauxReserveTva: string | null;
}) {
  const router = useRouter();
  const [profil, setProfil] = useState<ProfilOrganisation>(
    (["auto_entrepreneur", "association", "pme"] as const).includes(
      profilOrganisation as ProfilOrganisation,
    )
      ? (profilOrganisation as ProfilOrganisation)
      : "association",
  );
  const [nom, setNom] = useState(entite?.nom ?? "");
  const [formeJuridique, setFormeJuridique] = useState(entite?.formeJuridique ?? "");
  const [siret, setSiret] = useState(entite?.siret ?? "");
  const [rna, setRna] = useState(entite?.rna ?? "");
  const [adresseLigne1, setAdresseLigne1] = useState(entite?.adresseLigne1 ?? "");
  const [codePostal, setCodePostal] = useState(entite?.codePostal ?? "");
  const [ville, setVille] = useState(entite?.ville ?? "");
  const [tva, setTva] = useState(entite?.tvaIntracommunautaire ?? "");
  const [email, setEmail] = useState(entite?.email ?? "");

  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState<CandidatEntreprise[]>([]);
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
        `/api/recherche-entreprises?q=${encodeURIComponent(recherche)}`,
      );
      const corps = await reponse.json();
      if (!reponse.ok) {
        setErreur(corps?.error ?? "Recherche impossible pour le moment.");
        return;
      }
      setResultats(corps ?? []);
    } finally {
      setRechercheEnCours(false);
    }
  }

  function appliquerResultat(candidat: CandidatEntreprise) {
    setNom(candidat.nom);
    setSiret(candidat.siret ?? "");
    setAdresseLigne1(candidat.adresse ?? "");
    setTva(candidat.tvaIntracommunautaire ?? "");
    setRna(candidat.rna ?? "");
    if (candidat.estAssociation) setProfil("association");
    else if (candidat.estEntrepreneurIndividuel) setProfil("auto_entrepreneur");
    setResultats([]);
    setRecherche("");
  }

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setMessage(null);

    const [reponseEntite, reponseProfil] = await Promise.all([
      fetch("/api/configuration-initiale/entite", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom,
          formeJuridique,
          siret,
          rna,
          adresseLigne1,
          codePostal,
          ville,
          tvaIntracommunautaire: tva,
          email,
        }),
      }),
      fetch("/api/parametres-financiers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profilOrganisation: profil,
          // Champs non affichés dans cet onglet : on renvoie les valeurs
          // déjà enregistrées pour ne pas les écraser (voir l'onglet
          // Fiscalité & comptabilité pour les modifier).
          tauxReserveUrssaf: tauxReserveUrssaf ? Number(tauxReserveUrssaf) : null,
          tauxReserveTva: tauxReserveTva ? Number(tauxReserveTva) : null,
        }),
      }),
    ]);

    if (!reponseEntite.ok || !reponseProfil.ok) {
      const corps = await (reponseEntite.ok ? reponseProfil : reponseEntite)
        .json()
        .catch(() => null);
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
          {resultats.map((candidat) => (
            <li key={candidat.siren}>
              <button type="button" onClick={() => appliquerResultat(candidat)}>
                <strong>{candidat.nom}</strong>
                <br />
                {candidat.adresse ?? "Adresse inconnue"} — SIRET {candidat.siret ?? "n/c"}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={soumettre}>
        <fieldset>
          <legend>Profil juridique</legend>
          {(Object.keys(LIBELLES_PROFIL) as ProfilOrganisation[]).map((valeur) => (
            <label key={valeur}>
              <input
                type="radio"
                name="profil"
                value={valeur}
                checked={profil === valeur}
                onChange={() => setProfil(valeur)}
              />
              {LIBELLES_PROFIL[valeur]}
            </label>
          ))}
        </fieldset>

        <label>
          Nom / raison sociale
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Forme juridique
          <input value={formeJuridique} onChange={(e) => setFormeJuridique(e.target.value)} />
        </label>
        <label>
          SIRET
          <input value={siret} onChange={(e) => setSiret(e.target.value)} maxLength={14} />
        </label>
        {profil === "association" && (
          <label>
            Numéro RNA
            <input value={rna} onChange={(e) => setRna(e.target.value)} />
          </label>
        )}
        <label>
          Adresse
          <input value={adresseLigne1} onChange={(e) => setAdresseLigne1(e.target.value)} />
        </label>
        <label>
          Code postal
          <input value={codePostal} onChange={(e) => setCodePostal(e.target.value)} />
        </label>
        <label>
          Ville
          <input value={ville} onChange={(e) => setVille(e.target.value)} />
        </label>
        <label>
          Numéro de TVA intracommunautaire
          <input value={tva} onChange={(e) => setTva(e.target.value)} />
        </label>
        <label>
          E-mail de contact
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>

        {erreur && <p role="alert">{erreur}</p>}
        {message && <p role="status">{message}</p>}
        <button type="submit">Enregistrer</button>
      </form>
    </>
  );
}
