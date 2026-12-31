"use client";

import { useEffect, useState } from "react";
import { CAPACITES_DISPONIBLES } from "@/lib/modules-capacites";
import {
  demarrerSuiviAnonyme,
  suivreEvenementMetier,
} from "@/lib/openreplay";

export default function ProposerModulePage() {
  const [charteVersion, setCharteVersion] = useState<string | null>(null);
  const [nomAuteur, setNomAuteur] = useState("");
  const [emailAuteur, setEmailAuteur] = useState("");
  const [nom, setNom] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [categorie, setCategorie] = useState("");
  const [prixMensuel, setPrixMensuel] = useState("");
  const [numeroVersion, setNumeroVersion] = useState("1.0.0");
  const [cheminPackage, setCheminPackage] = useState("");
  const [capacitesDemandees, setCapacitesDemandees] = useState<string[]>([]);
  const [accepteCharte, setAccepteCharte] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    demarrerSuiviAnonyme();
  }, []);

  useEffect(() => {
    fetch("/api/store/guideline")
      .then((r) => (r.ok ? r.json() : null))
      .then((charte) => setCharteVersion(charte?.version ?? null));
  }, []);

  async function soumettre(event: React.FormEvent) {
    event.preventDefault();
    // Garde anti double-clic : une soumission est déjà en vol (clic ou Entrée).
    if (enCours) return;
    setErreur(null);

    if (!accepteCharte || !charteVersion) {
      setErreur("Merci d'accepter la charte de publication.");
      return;
    }

    setEnCours(true);

    try {
      const response = await fetch("/api/store/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomAuteur,
          emailAuteur,
          nom,
          slug,
          description,
          categorie: categorie || null,
          prixMensuelCentimes: prixMensuel ? Math.round(Number(prixMensuel) * 100) : null,
          numeroVersion,
          cheminPackage: cheminPackage || null,
          capacitesDemandees,
          versionGuidelineAcceptee: charteVersion,
        }),
      });

      if (!response.ok) {
        const corps = await response.json().catch(() => null);
        setErreur(corps?.error ?? "Impossible d'envoyer la soumission.");
        return;
      }

      suivreEvenementMetier("module_propose", { categorie: categorie || "aucune" });
      setEnvoye(true);
    } catch {
      setErreur("Impossible d'envoyer la soumission.");
    } finally {
      setEnCours(false);
    }
  }

  if (envoye) {
    return (
      <main>
        <h1>Module soumis</h1>
        <p>Il sera examiné par l&apos;équipe MIDAS ERP avant toute mise en vente.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Proposer un module</h1>
      <p>
        Toute soumission est examinée avant publication (voir{" "}
        <a href="/store/charte">la charte de publication</a>).
      </p>
      <form onSubmit={soumettre}>
        <label>
          Votre nom
          <input value={nomAuteur} onChange={(e) => setNomAuteur(e.target.value)} required />
        </label>
        <label>
          Votre e-mail
          <input
            type="email"
            value={emailAuteur}
            onChange={(e) => setEmailAuteur(e.target.value)}
            required
          />
        </label>
        <label>
          Nom du module
          <input value={nom} onChange={(e) => setNom(e.target.value)} required />
        </label>
        <label>
          Identifiant (slug, ex. mon-module)
          <input value={slug} onChange={(e) => setSlug(e.target.value)} required />
        </label>
        <label>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </label>
        <label>
          Catégorie (facultatif)
          <input value={categorie} onChange={(e) => setCategorie(e.target.value)} />
        </label>
        <label>
          Prix mensuel en euros (laisser vide si gratuit)
          <input
            type="number"
            step="0.01"
            min="0"
            value={prixMensuel}
            onChange={(e) => setPrixMensuel(e.target.value)}
          />
        </label>
        <label>
          Numéro de version
          <input
            value={numeroVersion}
            onChange={(e) => setNumeroVersion(e.target.value)}
            required
          />
        </label>
        <label>
          Lien vers le dépôt / l&apos;archive à examiner
          <input value={cheminPackage} onChange={(e) => setCheminPackage(e.target.value)} />
        </label>
        <fieldset>
          <legend>
            Capacités demandées (facultatif, liste fermée ; l&apos;administrateur peut en
            approuver moins que demandé)
          </legend>
          {CAPACITES_DISPONIBLES.map((capacite) => (
            <label key={capacite} style={{ display: "block" }}>
              <input
                type="checkbox"
                checked={capacitesDemandees.includes(capacite)}
                onChange={() =>
                  setCapacitesDemandees((liste) =>
                    liste.includes(capacite)
                      ? liste.filter((c) => c !== capacite)
                      : [...liste, capacite],
                  )
                }
              />
              {capacite}
            </label>
          ))}
        </fieldset>
        <label>
          <input
            type="checkbox"
            checked={accepteCharte}
            onChange={(e) => setAccepteCharte(e.target.checked)}
          />
          J&apos;accepte la charte de publication
          {charteVersion ? ` (version ${charteVersion})` : ""}
        </label>
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit" disabled={enCours}>
          {enCours ? "Envoi en cours…" : "Soumettre"}
        </button>
      </form>
    </main>
  );
}
