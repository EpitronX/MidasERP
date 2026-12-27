import { describe, it, expect } from "vitest";
import {
  determinerStatutReservation,
  doitAlerterRemplissage,
  SEUIL_ALERTE_REMPLISSAGE,
} from "./billetterie-anti-surreservation";

describe("determinerStatutReservation", () => {
  it("reste confirmé quand aucune capacité n'est configurée", () => {
    expect(determinerStatutReservation(null, 1000)).toBe("confirme");
  });

  it("confirme tant que la capacité n'est pas atteinte", () => {
    expect(determinerStatutReservation(100, 99)).toBe("confirme");
  });

  it("passe en liste d'attente dès que la capacité est atteinte", () => {
    expect(determinerStatutReservation(100, 100)).toBe("liste_attente");
  });

  it("passe en liste d'attente au-delà de la capacité (affluence simultanée)", () => {
    expect(determinerStatutReservation(100, 150)).toBe("liste_attente");
  });

  it("capacité à 0 : tout nouveau billet part directement en liste d'attente", () => {
    expect(determinerStatutReservation(0, 0)).toBe("liste_attente");
  });
});

describe("doitAlerterRemplissage", () => {
  it("n'alerte jamais sans capacité configurée", () => {
    expect(
      doitAlerterRemplissage({
        capacite: null,
        nombreConfirmesAvant: 1000,
        nombreConfirmesApres: 1001,
        misEnListeAttente: false,
        rangListeAttente: null,
      }),
    ).toBe(false);
  });

  it("alerte au franchissement du seuil de 85 %", () => {
    // 84/100 -> 85/100 : franchit le seuil exactement à cette vente.
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 84,
        nombreConfirmesApres: 85,
        misEnListeAttente: false,
        rangListeAttente: null,
      }),
    ).toBe(true);
    expect(SEUIL_ALERTE_REMPLISSAGE).toBe(0.85);
  });

  it("n'alerte pas une deuxième fois une fois le seuil déjà dépassé", () => {
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 90,
        nombreConfirmesApres: 91,
        misEnListeAttente: false,
        rangListeAttente: null,
      }),
    ).toBe(false);
  });

  it("n'alerte pas avant le seuil", () => {
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 50,
        nombreConfirmesApres: 60,
        misEnListeAttente: false,
        rangListeAttente: null,
      }),
    ).toBe(false);
  });

  it("alerte dès la toute première mise en liste d'attente", () => {
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 100,
        nombreConfirmesApres: 100,
        misEnListeAttente: true,
        rangListeAttente: 1,
      }),
    ).toBe(true);
  });

  it("n'alerte pas pour les suivants de la liste d'attente", () => {
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 100,
        nombreConfirmesApres: 100,
        misEnListeAttente: true,
        rangListeAttente: 2,
      }),
    ).toBe(false);
  });
});
