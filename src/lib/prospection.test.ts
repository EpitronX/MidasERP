import { describe, it, expect } from "vitest";
import { calculerDateRelance, canalAutoriseRelanceAutomatique } from "./prospection";

describe("calculerDateRelance", () => {
  it("ajoute le nombre de jours donné à la date de départ", () => {
    const depart = new Date("2026-12-27T00:00:00.000Z");
    const resultat = calculerDateRelance(depart, 14);
    expect(resultat.toISOString()).toBe("2027-01-10T00:00:00.000Z");
  });
});

describe("canalAutoriseRelanceAutomatique", () => {
  it("autorise uniquement l'e-mail (D1 à D3, pas de fenêtre imposée par la plateforme)", () => {
    expect(canalAutoriseRelanceAutomatique("email")).toBe(true);
    expect(canalAutoriseRelanceAutomatique("instagram")).toBe(false);
    expect(canalAutoriseRelanceAutomatique("whatsapp")).toBe(false);
  });
});
