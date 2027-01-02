"use client";

import { useState } from "react";
import Link from "next/link";

interface AlerteDejaPris {
  residences: { structureNom: string; lieuNom: string }[];
  evenementsVoisins: { titre: string; date: string; structureNom: string; distanceMetres: number }[];
}

// Formulaire volontairement court : date, heure, titre, structure, lieu,
// ville, places d'humoristes à pourvoir. Tout le reste est optionnel.
// Conforme au principe "zéro charge" : la saisie complète vise 30 secondes.
export default function NouvelEvenementPage() {
  const [enEnvoi, setEnEnvoi] = useState(false);
  const [alerte, setAlerte] = useState<AlerteDejaPris | null>(null);
  const [succes, setSucces] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(evenement: React.FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setEnEnvoi(true);
    setErreur(null);

    const formulaire = new FormData(evenement.currentTarget);
    const placesBrut = formulaire.get("placesHumoristes");

    const corps = {
      date: formulaire.get("date"),
      heure: formulaire.get("heure") || null,
      titre: formulaire.get("titre"),
      nomStructure: formulaire.get("nomStructure"),
      nomLieu: formulaire.get("nomLieu"),
      ville: formulaire.get("ville") || null,
      placesHumoristes: placesBrut ? Number(placesBrut) : null,
      lienBilletterie: formulaire.get("lienBilletterie") || null,
    };

    try {
      const reponse = await fetch("/api/evenements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      const resultat = await reponse.json();
      if (!reponse.ok) {
        setErreur(typeof resultat.error === "string" ? resultat.error : "Ce champ est invalide. Vérifiez la saisie.");
        return;
      }
      setSucces(true);
      setAlerte(resultat.alerteDejaPris);
    } catch {
      setErreur("La date n'a pas pu être enregistrée. Réessayez dans un instant.");
    } finally {
      setEnEnvoi(false);
    }
  }

  if (succes) {
    return (
      <main style={{ maxWidth: 560, margin: "0 auto", padding: "2rem" }}>
        <h1>Date enregistrée</h1>
        <p>Merci, votre date apparaît déjà sur le Radar.</p>
        {alerte && (alerte.residences.length > 0 || alerte.evenementsVoisins.length > 0) && (
          <div style={{ background: "#fff8e6", border: "1px solid #f0d98c", borderRadius: 8, padding: "1rem", marginTop: "1rem" }}>
            <p style={{ fontWeight: 600, marginTop: 0 }}>
              À titre d&apos;information, pour information seulement (cela ne change rien à votre date) :
            </p>
            {alerte.residences.map((r, i) => (
              <p key={i}>
                Ce lieu a déjà une résidence portée par <strong>{r.structureNom}</strong>. Un petit message de
                courtoisie pourrait éviter un malentendu.
              </p>
            ))}
            {alerte.evenementsVoisins.map((e, i) => (
              <p key={i}>
                <strong>{e.structureNom}</strong> a une date le {e.date} à environ {Math.round(e.distanceMetres / 1000)}{" "}
                km.
              </p>
            ))}
          </div>
        )}
        <p style={{ marginTop: "1.5rem" }}>
          <Link href="/">Retour à la carte et à la liste</Link>
        </p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 560, margin: "0 auto", padding: "2rem" }}>
      <h1>Ajouter une date</h1>
      <p style={{ color: "#555" }}>
        Cette saisie est entièrement facultative et prend environ 30 secondes. Seuls la date, le titre, votre
        structure et le lieu sont obligatoires.
      </p>
      <form onSubmit={soumettre} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        <ChampLabel libelle="Date" obligatoire>
          <input name="date" type="date" required />
        </ChampLabel>
        <ChampLabel libelle="Heure">
          <input name="heure" type="time" />
        </ChampLabel>
        <ChampLabel libelle="Titre de l'événement" obligatoire>
          <input name="titre" type="text" required maxLength={200} placeholder='ex. "Soirée stand-up"' />
        </ChampLabel>
        <ChampLabel libelle="Votre structure (comedy club, collectif...)" obligatoire>
          <input name="nomStructure" type="text" required maxLength={200} />
        </ChampLabel>
        <ChampLabel libelle="Lieu" obligatoire>
          <input name="nomLieu" type="text" required maxLength={200} />
        </ChampLabel>
        <ChampLabel libelle="Ville">
          <input name="ville" type="text" maxLength={100} />
        </ChampLabel>
        <ChampLabel libelle="Places d'humoristes à pourvoir (facultatif)">
          <input name="placesHumoristes" type="number" min={0} max={50} />
        </ChampLabel>
        <ChampLabel libelle="Lien de billetterie (facultatif)">
          <input name="lienBilletterie" type="url" placeholder="https://..." />
        </ChampLabel>

        {erreur && <p style={{ color: "#b42318" }}>{erreur}</p>}

        <button
          type="submit"
          disabled={enEnvoi}
          style={{ padding: "0.6rem 1rem", background: "#1a1a1a", color: "white", border: "none", borderRadius: 6 }}
        >
          {enEnvoi ? "Enregistrement..." : "Ajouter la date"}
        </button>
      </form>
    </main>
  );
}

function ChampLabel({
  libelle,
  obligatoire,
  children,
}: {
  libelle: string;
  obligatoire?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.9rem" }}>
      <span>
        {libelle}
        {obligatoire && " *"}
      </span>
      {children}
    </label>
  );
}
