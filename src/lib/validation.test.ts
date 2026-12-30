import { describe, it, expect } from "vitest";
import {
  evenementSchema,
  lieuSchema,
  artisteSchema,
  contactSchema,
  billetSchema,
  soumissionModuleSchema,
  commandeModuleSchema,
  executionModuleClientSchema,
  echeanceSchema,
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

  it("accepte une soumission de module valide", () => {
    const resultat = validerCorps(soumissionModuleSchema, {
      nomAuteur: "Auteur simulé",
      emailAuteur: "auteur@exemple.test",
      nom: "Module simulé",
      slug: "module-simule",
      description: "Un module de démonstration.",
      numeroVersion: "1.0.0",
      versionGuidelineAcceptee: "1",
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette un slug avec des majuscules ou des espaces", () => {
    const resultat = validerCorps(soumissionModuleSchema, {
      nomAuteur: "Auteur simulé",
      emailAuteur: "auteur@exemple.test",
      nom: "Module simulé",
      slug: "Module Simulé",
      description: "Un module de démonstration.",
      numeroVersion: "1.0.0",
      versionGuidelineAcceptee: "1",
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un panier vide", () => {
    const resultat = validerCorps(commandeModuleSchema, {
      sousDomaine: "moncollectif",
      moduleIds: [],
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un appel d'exécution sans clientId valide", () => {
    const resultat = validerCorps(executionModuleClientSchema, {
      clientId: "pas-un-uuid",
      fonctionExportee: "transformer",
    });
    expect(resultat.succes).toBe(false);
  });

  it("accepte un appel d'exécution valide sans entrée", () => {
    const resultat = validerCorps(executionModuleClientSchema, {
      clientId: "00000000-0000-0000-0000-000000000000",
      fonctionExportee: "transformer",
    });
    expect(resultat.succes).toBe(true);
  });
});

// T-041 : les champs du prévisionnel de trésorerie envoyés par le
// formulaire /echeances ne doivent pas être stripés à la validation,
// sinon les routes ne les persistent jamais.
describe("echeanceSchema (T-041, champs du prévisionnel)", () => {
  it("conserve sens, recurrence et actif (non stripés)", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Cotisation trimestrielle",
      dateEcheance: "2027-03-15",
      montant: 120,
      alerte: true,
      sens: "entree",
      recurrence: "trimestrielle",
      actif: false,
    });
    expect(resultat.succes).toBe(true);
    if (!resultat.succes) return;
    expect(resultat.donnees.sens).toBe("entree");
    expect(resultat.donnees.recurrence).toBe("trimestrielle");
    expect(resultat.donnees.actif).toBe(false);
  });

  it("accepte un corps historique sans ces champs (compatibilité API)", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Loyer",
      dateEcheance: "2027-01-05",
      montant: 800,
    });
    expect(resultat.succes).toBe(true);
    if (!resultat.succes) return;
    expect(resultat.donnees.sens).toBeUndefined();
    expect(resultat.donnees.recurrence).toBeUndefined();
    expect(resultat.donnees.actif).toBeUndefined();
  });

  it("accepte recurrence null explicite (échéance ponctuelle)", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Loyer",
      dateEcheance: "2027-01-05",
      recurrence: null,
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette un sens inconnu", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Loyer",
      dateEcheance: "2027-01-05",
      sens: "contrepied",
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette une récurrence inconnue", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Loyer",
      dateEcheance: "2027-01-05",
      recurrence: "hebdomadaire",
    });
    expect(resultat.succes).toBe(false);
  });
});
