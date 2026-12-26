"use client";

import { useEffect, useState } from "react";
import { lirePanier } from "@/components/ajouter-panier-bouton";

type LignePanier = { id: string; nom: string; prixMensuelCentimes: number };

export default function PanierPage() {
  const [lignes, setLignes] = useState<LignePanier[]>([]);
  const [sousDomaine, setSousDomaine] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    setLignes(lirePanier());
  }, []);

  function retirer(id: string) {
    const nouvelles = lignes.filter((ligne) => ligne.id !== id);
    setLignes(nouvelles);
    window.localStorage.setItem("store-panier", JSON.stringify(nouvelles));
  }

  const total = lignes.reduce((somme, ligne) => somme + ligne.prixMensuelCentimes, 0);

  async function commander(event: React.FormEvent) {
    event.preventDefault();
    setErreur(null);
    setEnCours(true);

    const response = await fetch("/api/store/panier/commander", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sousDomaine, moduleIds: lignes.map((ligne) => ligne.id) }),
    });

    if (!response.ok) {
      const corps = await response.json().catch(() => null);
      setErreur(corps?.error ?? "Impossible de lancer le paiement.");
      setEnCours(false);
      return;
    }

    const { url } = await response.json();
    window.location.href = url;
  }

  return (
    <main>
      <h1>Panier</h1>
      {lignes.length === 0 ? (
        <p>Votre panier est vide.</p>
      ) : (
        <>
          <ul>
            {lignes.map((ligne) => (
              <li key={ligne.id}>
                {ligne.nom} — {(ligne.prixMensuelCentimes / 100).toFixed(2)} €/mois{" "}
                <button onClick={() => retirer(ligne.id)}>Retirer</button>
              </li>
            ))}
          </ul>
          <p>Total : {(total / 100).toFixed(2)} €/mois</p>
          <form onSubmit={commander}>
            <label>
              Votre sous-domaine MIDAS ERP (ex. moncollectif)
              <input
                value={sousDomaine}
                onChange={(e) => setSousDomaine(e.target.value)}
                required
              />
            </label>
            {erreur && <p role="alert">{erreur}</p>}
            <button type="submit" disabled={enCours}>
              Payer
            </button>
          </form>
        </>
      )}
    </main>
  );
}
