import { describe, it, expect } from "vitest";
import { calculerStatistiques } from "./questionnaire-stats";

describe("calculerStatistiques", () => {
  it("répartit les réponses à choix unique par option", () => {
    const questions = [
      {
        id: "q1",
        type: "choix_unique",
        libelle: "Recommanderiez-vous ?",
        options: JSON.stringify(["Oui", "Non", "Peut-être"]),
      },
    ];
    const valeurs = [
      { questionId: "q1", valeur: "Oui" },
      { questionId: "q1", valeur: "Oui" },
      { questionId: "q1", valeur: "Non" },
    ];

    const [stat] = calculerStatistiques(questions, valeurs, 3);

    expect(stat).toEqual({
      type: "choix",
      questionId: "q1",
      libelle: "Recommanderiez-vous ?",
      repartition: [
        { option: "Oui", nombre: 2 },
        { option: "Non", nombre: 1 },
        { option: "Peut-être", nombre: 0 },
      ],
      sansReponse: 0,
    });
  });

  it("cumule les choix multiples par option", () => {
    const questions = [
      {
        id: "q1",
        type: "choix_multiple",
        libelle: "Missions",
        options: JSON.stringify(["Accueil", "Bar"]),
      },
    ];
    const valeurs = [
      { questionId: "q1", valeur: JSON.stringify(["Accueil", "Bar"]) },
      { questionId: "q1", valeur: JSON.stringify(["Accueil"]) },
    ];

    const [stat] = calculerStatistiques(questions, valeurs, 2);

    expect(stat.type).toBe("choix");
    if (stat.type === "choix") {
      expect(stat.repartition).toEqual([
        { option: "Accueil", nombre: 2 },
        { option: "Bar", nombre: 1 },
      ]);
    }
  });

  it("calcule la moyenne d'une échelle", () => {
    const questions = [
      { id: "q1", type: "echelle", libelle: "Note", options: null },
    ];
    const valeurs = [
      { questionId: "q1", valeur: "4" },
      { questionId: "q1", valeur: "2" },
    ];

    const [stat] = calculerStatistiques(questions, valeurs, 2);

    expect(stat).toEqual({
      type: "echelle",
      questionId: "q1",
      libelle: "Note",
      moyenne: 3,
      nombre: 2,
    });
  });

  it("une échelle sans réponse donne une moyenne nulle", () => {
    const questions = [
      { id: "q1", type: "echelle", libelle: "Note", options: null },
    ];

    const [stat] = calculerStatistiques(questions, [], 0);

    expect(stat).toEqual({
      type: "echelle",
      questionId: "q1",
      libelle: "Note",
      moyenne: null,
      nombre: 0,
    });
  });

  it("compte oui/non et les non-réponses", () => {
    const questions = [
      { id: "q1", type: "oui_non", libelle: "Respecté ?", options: null },
    ];
    const valeurs = [
      { questionId: "q1", valeur: "oui" },
      { questionId: "q1", valeur: "non" },
      { questionId: "q1", valeur: "oui" },
    ];

    const [stat] = calculerStatistiques(questions, valeurs, 4);

    expect(stat).toEqual({
      type: "oui_non",
      questionId: "q1",
      libelle: "Respecté ?",
      oui: 2,
      non: 1,
      sansReponse: 1,
    });
  });

  it("liste les réponses texte libre telles quelles", () => {
    const questions = [
      { id: "q1", type: "texte_long", libelle: "Remarques", options: null },
    ];
    const valeurs = [
      { questionId: "q1", valeur: "Très bien" },
      { questionId: "q1", valeur: "" },
      { questionId: "q1", valeur: "À améliorer" },
    ];

    const [stat] = calculerStatistiques(questions, valeurs, 3);

    expect(stat).toEqual({
      type: "texte",
      questionId: "q1",
      libelle: "Remarques",
      reponses: ["Très bien", "À améliorer"],
    });
  });
});
