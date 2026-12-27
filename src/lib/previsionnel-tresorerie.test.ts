import { describe, it, expect } from "vitest";
import {
  projeterOccurrences,
  calculerPrevisionnel,
  calculerJaugeReserve,
  type LigneEcheance,
} from "./previsionnel-tresorerie";

const AUJOURDHUI = new Date("2026-12-27T00:00:00Z");

describe("projeterOccurrences", () => {
  it("ignore une échéance inactive", () => {
    const ligne: LigneEcheance = {
      dateEcheance: "2027-01-05",
      montant: 100,
      sens: "sortie",
      recurrence: null,
      actif: false,
    };
    expect(projeterOccurrences(ligne, AUJOURDHUI, 30)).toEqual([]);
  });

  it("une échéance ponctuelle dans la fenêtre donne une occurrence", () => {
    const ligne: LigneEcheance = {
      dateEcheance: "2027-01-05",
      montant: "250.5",
      sens: "sortie",
      recurrence: null,
      actif: true,
    };
    expect(projeterOccurrences(ligne, AUJOURDHUI, 30)).toEqual([
      { date: "2027-01-05", montant: 250.5, sens: "sortie" },
    ]);
  });

  it("une échéance ponctuelle hors fenêtre ne donne aucune occurrence", () => {
    const ligne: LigneEcheance = {
      dateEcheance: "2027-06-01",
      montant: 100,
      sens: "sortie",
      recurrence: null,
      actif: true,
    };
    expect(projeterOccurrences(ligne, AUJOURDHUI, 30)).toEqual([]);
  });

  it("une charge récurrente mensuelle ancienne produit ses occurrences futures", () => {
    const ligne: LigneEcheance = {
      dateEcheance: "2025-03-15",
      montant: 600,
      sens: "sortie",
      recurrence: "mensuelle",
      actif: true,
    };
    const occurrences = projeterOccurrences(ligne, AUJOURDHUI, 60);
    expect(occurrences).toEqual([
      { date: "2027-01-15", montant: 600, sens: "sortie" },
      { date: "2027-02-15", montant: 600, sens: "sortie" },
    ]);
  });

  it("une échéance sans montant (ou à 0) n'est jamais projetée", () => {
    const ligne: LigneEcheance = {
      dateEcheance: "2027-01-05",
      montant: null,
      sens: "sortie",
      recurrence: null,
      actif: true,
    };
    expect(projeterOccurrences(ligne, AUJOURDHUI, 30)).toEqual([]);
  });
});

describe("calculerPrevisionnel", () => {
  it("additionne entrées et sorties par horizon et projette le solde", () => {
    const occurrencesParHorizon = new Map([
      [30, [
        { date: "2027-01-05", montant: 200, sens: "entree" as const },
        { date: "2027-01-10", montant: 50, sens: "sortie" as const },
      ]],
      [60, [
        { date: "2027-01-05", montant: 200, sens: "entree" as const },
        { date: "2027-01-10", montant: 50, sens: "sortie" as const },
        { date: "2027-02-10", montant: 600, sens: "sortie" as const },
      ]],
    ]);

    const points = calculerPrevisionnel(1000, occurrencesParHorizon, AUJOURDHUI);

    expect(points).toEqual([
      {
        horizonJours: 30,
        dateLimite: "2027-01-26",
        entrees: 200,
        sorties: 50,
        variationNette: 150,
        soldeProjete: 1150,
      },
      {
        horizonJours: 60,
        dateLimite: "2027-02-25",
        entrees: 200,
        sorties: 650,
        variationNette: -450,
        soldeProjete: 550,
      },
    ]);
  });
});

describe("calculerJaugeReserve", () => {
  it("reste à 0 tant que les taux ne sont pas configurés", () => {
    expect(
      calculerJaugeReserve(5000, {
        profilOrganisation: "association",
        tauxReserveUrssaf: null,
        tauxReserveTva: null,
      }),
    ).toEqual({
      profilOrganisation: "association",
      tauxReserveUrssaf: null,
      tauxReserveTva: null,
      reserveUrssaf: 0,
      reserveTva: 0,
      reserveTotale: 0,
    });
  });

  it("calcule la réserve à partir des taux configurés", () => {
    const jauge = calculerJaugeReserve(5000, {
      profilOrganisation: "auto_entrepreneur",
      tauxReserveUrssaf: "0.22",
      tauxReserveTva: 0.2,
    });
    expect(jauge.reserveUrssaf).toBeCloseTo(1100);
    expect(jauge.reserveTva).toBeCloseTo(1000);
    expect(jauge.reserveTotale).toBeCloseTo(2100);
  });

  it("ne provisionne jamais sur un solde négatif (base plafonnée à 0)", () => {
    const jauge = calculerJaugeReserve(-500, {
      profilOrganisation: "pme",
      tauxReserveUrssaf: 0.2,
      tauxReserveTva: 0.2,
    });
    expect(jauge.reserveTotale).toBe(0);
  });
});
