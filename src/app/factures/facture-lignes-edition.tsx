"use client";

export type LigneEdition = {
  libelle: string;
  quantite: number;
  prixUnitaireHt: number;
};

// Éditeur de lignes de facture (libellé, quantité, prix unitaire HT),
// partagé entre la création, l'édition de brouillon et l'émission d'un
// avoir partiel.
export default function FactureLignesEdition({
  lignes,
  onChange,
}: {
  lignes: LigneEdition[];
  onChange: (lignes: LigneEdition[]) => void;
}) {
  function majLigne(index: number, champ: keyof LigneEdition, valeur: string) {
    const copie = [...lignes];
    copie[index] = {
      ...copie[index],
      [champ]: champ === "libelle" ? valeur : Number(valeur) || 0,
    };
    onChange(copie);
  }

  function ajouterLigne() {
    onChange([...lignes, { libelle: "", quantite: 1, prixUnitaireHt: 0 }]);
  }

  function retirerLigne(index: number) {
    onChange(lignes.filter((_, i) => i !== index));
  }

  return (
    <fieldset>
      <legend>Lignes</legend>
      {lignes.map((ligne, index) => (
        <div key={index}>
          <input
            placeholder="Libellé"
            value={ligne.libelle}
            onChange={(e) => majLigne(index, "libelle", e.target.value)}
            required
          />
          <input
            type="number"
            min="0"
            step="1"
            placeholder="Quantité"
            value={ligne.quantite}
            onChange={(e) => majLigne(index, "quantite", e.target.value)}
            required
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Prix unitaire HT"
            value={ligne.prixUnitaireHt}
            onChange={(e) => majLigne(index, "prixUnitaireHt", e.target.value)}
            required
          />
          <button type="button" onClick={() => retirerLigne(index)}>
            Retirer
          </button>
        </div>
      ))}
      <button type="button" onClick={ajouterLigne}>
        Ajouter une ligne
      </button>
    </fieldset>
  );
}
