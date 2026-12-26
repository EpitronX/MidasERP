import { describe, expect, it } from "vitest";
import { calculerStatistiques } from "./questionnaire-stats";

describe("calculerStatistiques", () => {
  it("regroupe les réponses texte sans les agréger", () => {
    const resultat = calculerStatistiques(
      [{ id: "q1", type: "texte_long", libelle: "Avis" }],
      [
        { questionId: "q1", valeur: "Super" },
        { questionId: "q1", valeur: "Correct" },
      ],
    );
    expect(resultat).toEqual([
      { type: "texte", questionId: "q1", libelle: "Avis", reponses: ["Super", "Correct"] },
    ]);
  });

  it("décompte les choix uniques", () => {
    const resultat = calculerStatistiques(
      [{ id: "q1", type: "choix_unique", libelle: "Recommandez-vous ?" }],
      [
        { questionId: "q1", valeur: "Oui" },
        { questionId: "q1", valeur: "Oui" },
        { questionId: "q1", valeur: "Non" },
      ],
    );
    expect(resultat[0]).toEqual({
      type: "choix",
      questionId: "q1",
      libelle: "Recommandez-vous ?",
      decompte: [
        { valeur: "Oui", nombre: 2 },
        { valeur: "Non", nombre: 1 },
      ],
    });
  });

  it("éclate les choix multiples joints par un saut de ligne", () => {
    const resultat = calculerStatistiques(
      [{ id: "q1", type: "choix_multiple", libelle: "Options" }],
      [{ questionId: "q1", valeur: "A\nB" }],
    );
    expect(resultat[0]).toEqual({
      type: "choix",
      questionId: "q1",
      libelle: "Options",
      decompte: [
        { valeur: "A", nombre: 1 },
        { valeur: "B", nombre: 1 },
      ],
    });
  });

  it("calcule la moyenne d'une échelle", () => {
    const resultat = calculerStatistiques(
      [{ id: "q1", type: "echelle", libelle: "Note" }],
      [
        { questionId: "q1", valeur: "4" },
        { questionId: "q1", valeur: "5" },
      ],
    );
    expect(resultat[0]).toMatchObject({ type: "echelle", moyenne: 4.5 });
  });

  it("renvoie une moyenne nulle sans réponse à l'échelle", () => {
    const resultat = calculerStatistiques(
      [{ id: "q1", type: "echelle", libelle: "Note" }],
      [],
    );
    expect(resultat[0]).toMatchObject({ type: "echelle", moyenne: null, decompte: [] });
  });
});
