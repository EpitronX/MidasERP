"use client";

import { useState } from "react";

const CLE_PANIER = "store-panier";

type LignePanier = { id: string; nom: string; prixMensuelCentimes: number };

export function lirePanier(): LignePanier[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(CLE_PANIER) ?? "[]");
  } catch {
    return [];
  }
}

function ecrirePanier(lignes: LignePanier[]) {
  window.localStorage.setItem(CLE_PANIER, JSON.stringify(lignes));
}

// Panier côté visiteur uniquement (localStorage) : pas de donnée créée en
// base tant que le paiement n'est pas initié (voir /store/panier).
export default function AjouterPanierBouton({
  module: module_,
}: {
  module: LignePanier;
}) {
  const [ajoute, setAjoute] = useState(false);

  function ajouter() {
    const panier = lirePanier();
    if (!panier.some((ligne) => ligne.id === module_.id)) {
      ecrirePanier([...panier, module_]);
    }
    setAjoute(true);
  }

  return (
    <button onClick={ajouter} disabled={ajoute}>
      {ajoute ? "Ajouté au panier" : "Ajouter au panier"}
    </button>
  );
}
