import { describe, it, expect } from "vitest";
import {
  validerChampsPersonnalises,
  type DefinitionChampPersonnalise,
} from "./champs-personnalises";

function definition(
  partiel: Partial<DefinitionChampPersonnalise> & { cle: string },
): DefinitionChampPersonnalise {
  return {
    libelle: partiel.cle,
    type: "texte",
    options: null,
    obligatoire: false,
    ordre: 0,
    ...partiel,
  };
}

describe("validerChampsPersonnalises", () => {
  it("accepte des valeurs conformes aux définitions actives", () => {
    const definitions = [
      definition({ cle: "taille_tshirt", type: "texte" }),
      definition({ cle: "nombre_invites", type: "nombre" }),
    ];
    const resultat = validerChampsPersonnalises(definitions, {
      taille_tshirt: "L",
      nombre_invites: 4,
    });
    expect(resultat.succes).toBe(true);
    if (resultat.succes) {
      expect(resultat.donnees).toEqual({
        taille_tshirt: "L",
        nombre_invites: 4,
      });
    }
  });

  it("rejette un champ obligatoire manquant", () => {
    const definitions = [
      definition({ cle: "regime_alimentaire", obligatoire: true }),
    ];
    const resultat = validerChampsPersonnalises(definitions, {});
    expect(resultat.succes).toBe(false);
  });

  it("rejette une valeur hors des options d'une liste", () => {
    const definitions = [
      definition({
        cle: "taille_tshirt",
        type: "liste",
        options: ["S", "M", "L"],
      }),
    ];
    const resultat = validerChampsPersonnalises(definitions, {
      taille_tshirt: "XL",
    });
    expect(resultat.succes).toBe(false);
  });

  it("accepte une valeur conforme d'une liste", () => {
    const definitions = [
      definition({
        cle: "taille_tshirt",
        type: "liste",
        options: ["S", "M", "L"],
      }),
    ];
    const resultat = validerChampsPersonnalises(definitions, {
      taille_tshirt: "M",
    });
    expect(resultat.succes).toBe(true);
  });

  it("ignore une clé qui ne correspond à aucune définition active", () => {
    const definitions = [definition({ cle: "connu" })];
    const resultat = validerChampsPersonnalises(definitions, {
      connu: "a",
      inconnu: "b",
    });
    expect(resultat.succes).toBe(true);
    if (resultat.succes) {
      expect(resultat.donnees).toEqual({ connu: "a" });
    }
  });

  it("accepte un objet vide quand aucun champ n'est obligatoire", () => {
    const definitions = [definition({ cle: "optionnel" })];
    const resultat = validerChampsPersonnalises(definitions, {});
    expect(resultat.succes).toBe(true);
  });
});
