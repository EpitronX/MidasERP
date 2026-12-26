import { describe, it, expect } from "vitest";
import {
  evenementSchema,
  lieuSchema,
  artisteSchema,
  contactSchema,
  billetSchema,
  questionnaireSchema,
  questionnaireQuestionSchema,
  validerCorps,
} from "./validation";

describe("validerCorps", () => {
  it("accepte un événement valide", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée stand-up simulée",
      date: "2027-01-15",
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette un événement sans date", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée stand-up simulée",
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette une date mal formée", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée",
      date: "15/01/2027",
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un lieu sans nom", () => {
    const resultat = validerCorps(lieuSchema, { ville: "Strasbourg" });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un email invalide pour un artiste", () => {
    const resultat = validerCorps(artisteSchema, {
      nom: "Artiste simulé",
      email: "pas-un-email",
    });
    expect(resultat.succes).toBe(false);
  });

  it("accepte un contact sans email", () => {
    const resultat = validerCorps(contactSchema, { nom: "Contact simulé" });
    expect(resultat.succes).toBe(true);
  });

  it("rejette un billet avec un prix négatif", () => {
    const resultat = validerCorps(billetSchema, {
      evenementId: "00000000-0000-0000-0000-000000000000",
      prix: -5,
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un questionnaire sans titre", () => {
    const resultat = validerCorps(questionnaireSchema, { description: "x" });
    expect(resultat.succes).toBe(false);
  });

  it("accepte un questionnaire valide", () => {
    const resultat = validerCorps(questionnaireSchema, {
      titre: "Satisfaction simulée",
      statut: "publie",
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette une question à choix unique avec une seule option", () => {
    const resultat = validerCorps(questionnaireQuestionSchema, {
      type: "choix_unique",
      libelle: "Oui ou non ?",
      options: ["Oui"],
    });
    expect(resultat.succes).toBe(false);
  });

  it("accepte une question à choix unique avec deux options", () => {
    const resultat = validerCorps(questionnaireQuestionSchema, {
      type: "choix_unique",
      libelle: "Oui ou non ?",
      options: ["Oui", "Non"],
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette une échelle dont le maximum n'est pas supérieur au minimum", () => {
    const resultat = validerCorps(questionnaireQuestionSchema, {
      type: "echelle",
      libelle: "Note",
      echelleMin: 5,
      echelleMax: 5,
    });
    expect(resultat.succes).toBe(false);
  });

  it("accepte une échelle valide", () => {
    const resultat = validerCorps(questionnaireQuestionSchema, {
      type: "echelle",
      libelle: "Note",
      echelleMin: 1,
      echelleMax: 5,
    });
    expect(resultat.succes).toBe(true);
  });

  it("accepte une question texte libre sans options", () => {
    const resultat = validerCorps(questionnaireQuestionSchema, {
      type: "texte_court",
      libelle: "Votre nom ?",
    });
    expect(resultat.succes).toBe(true);
  });
});
