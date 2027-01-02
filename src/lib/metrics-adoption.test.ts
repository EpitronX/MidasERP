import { describe, expect, it } from "vitest";
import {
  calculerActivationEvenement,
  calculerAdoptionModules,
  calculerMetriquesAdoption,
  calculerTtvJours,
  calculerWauMau,
  compterDepuis,
  joursEntre,
  mediane,
} from "./metrics-adoption";

describe("mediane", () => {
  it("retourne null sur liste vide", () => {
    expect(mediane([])).toBeNull();
  });

  it("retourne la valeur centrale (impair)", () => {
    expect(mediane([5, 1, 3])).toBe(3);
  });

  it("retourne la moyenne des deux centres (pair)", () => {
    expect(mediane([1, 2, 3, 4])).toBe(2.5);
  });
});

describe("joursEntre", () => {
  it("calcule un delta positif en jours", () => {
    expect(joursEntre(new Date("2027-01-01T10:00:00Z"), new Date("2027-01-11T08:00:00Z"))).toBe(10);
  });

  it("borne un delta négatif via calculerTtvJours (artefact)", () => {
    const ttv = calculerTtvJours(
      [{ createdAt: new Date("2027-01-01T00:00:00Z"), statut: "prevu", archive: false }],
      [{ createdAt: new Date("2027-01-10T00:00:00Z"), role: "administrateur" }],
    );
    expect(ttv).toBe(0);
  });
});

describe("calculerActivationEvenement", () => {
  it("retourne non activé quand aucun événement", () => {
    expect(calculerActivationEvenement([])).toEqual({
      activationEvenement: false,
      nombreEvenementsActifs: 0,
    });
  });

  it("n'active pas sur événements archivés/annulés uniquement", () => {
    const res = calculerActivationEvenement([
      { createdAt: new Date("2027-01-01"), statut: "annule", archive: false },
      { createdAt: new Date("2027-01-02"), statut: "prevu", archive: true },
    ]);
    expect(res).toEqual({ activationEvenement: false, nombreEvenementsActifs: 0 });
  });

  it("active quand au moins 1 événement non archivé et non annulé (bornes 0/1)", () => {
    const res = calculerActivationEvenement([
      { createdAt: new Date("2027-01-01"), statut: "annule", archive: false },
      { createdAt: new Date("2027-01-02"), statut: "prevu", archive: false },
    ]);
    expect(res.activationEvenement).toBe(true);
    expect(res.nombreEvenementsActifs).toBe(1);
  });
});

describe("calculerTtvJours", () => {
  it("retourne null sans admin", () => {
    expect(
      calculerTtvJours(
        [{ createdAt: new Date("2027-01-01"), statut: "prevu", archive: false }],
        [{ createdAt: new Date("2027-01-01"), role: "gestionnaire" }],
      ),
    ).toBeNull();
  });

  it("retourne null sans événement", () => {
    expect(calculerTtvJours([], [{ createdAt: new Date("2027-01-01"), role: "administrateur" }])).toBeNull();
  });

  it("calcule le delta premier événement - premier admin", () => {
    const ttv = calculerTtvJours(
      [
        { createdAt: new Date("2027-01-10T00:00:00Z"), statut: "prevu", archive: false },
        { createdAt: new Date("2027-01-15T00:00:00Z"), statut: "prevu", archive: false },
      ],
      [
        { createdAt: new Date("2027-01-05T00:00:00Z"), role: "gestionnaire" },
        { createdAt: new Date("2027-01-02T00:00:00Z"), role: "administrateur" },
      ],
    );
    expect(ttv).toBe(8);
  });
});

describe("calculerWauMau", () => {
  const maintenant = new Date("2027-01-31T12:00:00Z");

  it("retourne des zéros sur activité vide", () => {
    expect(calculerWauMau([], maintenant)).toEqual({
      wau: 0,
      mau: 0,
      stickinessPct: null,
      utilisateursActifs30j: 0,
    });
  });

  it("compte les utilisateurs distincts sur 7j/30j (pas les lignes)", () => {
    const activite = [
      { utilisateurId: "u1", table: "evenements", horodatage: new Date("2027-01-30T00:00:00Z") },
      { utilisateurId: "u1", table: "billets", horodatage: new Date("2027-01-29T00:00:00Z") },
      { utilisateurId: "u2", table: "evenements", horodatage: new Date("2027-01-30T00:00:00Z") },
      { utilisateurId: "u3", table: "evenements", horodatage: new Date("2027-01-10T00:00:00Z") }, // >7j mais <=30j
      { utilisateurId: null, table: "evenements", horodatage: new Date("2027-01-30T00:00:00Z") }, // système
      { utilisateurId: "u4", table: "evenements", horodatage: new Date("2026-12-01T00:00:00Z") }, // hors 30j
    ];
    const res = calculerWauMau(activite, maintenant);
    expect(res.wau).toBe(2); // u1, u2
    expect(res.mau).toBe(3); // u1, u2, u3
    expect(res.utilisateursActifs30j).toBe(3);
    expect(res.stickinessPct).toBe(67); // 2/3 arrondi
  });
});

describe("calculerAdoptionModules", () => {
  it("retourne 0/null quand aucun actif 30j", () => {
    const res = calculerAdoptionModules([]);
    expect(res).toHaveLength(4);
    expect(res.every((m) => m.utilisateursActifs === 0 && m.tauxPct === null)).toBe(true);
  });

  it("calcule le % d'utilisateurs actifs ayant utilisé le module", () => {
    const activite30j = [
      { utilisateurId: "u1", table: "evenements", horodatage: new Date("2027-01-30T00:00:00Z") },
      { utilisateurId: "u1", table: "billets", horodatage: new Date("2027-01-30T00:00:00Z") },
      { utilisateurId: "u2", table: "evenements", horodatage: new Date("2027-01-30T00:00:00Z") },
      { utilisateurId: "u3", table: "questionnaires", horodatage: new Date("2027-01-30T00:00:00Z") },
    ];
    const res = calculerAdoptionModules(activite30j);
    const parTable = Object.fromEntries(res.map((r) => [r.table, r]));
    expect(parTable.evenements.utilisateursActifs).toBe(2);
    expect(parTable.evenements.tauxPct).toBe(67); // 2/3
    expect(parTable.billets.utilisateursActifs).toBe(1);
    expect(parTable.billets.tauxPct).toBe(33);
    expect(parTable.pages_publiques.tauxPct).toBe(0);
    expect(parTable.questionnaires.tauxPct).toBe(33);
  });
});

describe("compterDepuis", () => {
  it("compte les éléments >= seuil", () => {
    const seuil = new Date("2027-01-01T00:00:00Z");
    const lignes = [
      { createdAt: new Date("2026-12-31T23:59:59Z") },
      { createdAt: new Date("2027-01-01T00:00:00Z") },
      { createdAt: new Date("2027-01-15T00:00:00Z") },
    ];
    expect(compterDepuis(lignes, (l) => l.createdAt, seuil)).toBe(2);
  });
});

describe("calculerMetriquesAdoption (agrégation)", () => {
  it("produit un résultat complet sur données vides (cas vide explicite)", () => {
    const res = calculerMetriquesAdoption({
      evenements: [],
      utilisateurs: [],
      activiteAudit: [],
      billets: [],
      questionnaires: [],
      reponsesQuestionnaires: [],
      maintenant: new Date("2027-01-31T00:00:00Z"),
    });
    expect(res.activationEvenement).toBe(false);
    expect(res.ttvJours).toBeNull();
    expect(res.wau).toBe(0);
    expect(res.mau).toBe(0);
    expect(res.stickinessPct).toBeNull();
    expect(res.evenementsCrees30j).toBe(0);
    expect(res.billetsEmis30j).toBe(0);
    expect(res.questionnairesCrees30j).toBe(0);
    expect(res.reponsesQuestionnaires30j).toBe(0);
    expect(res.utilisateursActifs30j).toBe(0);
    expect(res.adoptionModules).toHaveLength(4);
    expect(res.metriquesNonCalculables.length).toBeGreaterThan(0);
  });
});
