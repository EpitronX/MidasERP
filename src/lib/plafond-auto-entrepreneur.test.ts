import { describe, it, expect } from "vitest";
import { evaluerSeuilsAutoEntrepreneur } from "./plafond-auto-entrepreneur";

describe("evaluerSeuilsAutoEntrepreneur", () => {
  it("ne signale rien de dépassé loin des seuils", () => {
    const seuils = evaluerSeuilsAutoEntrepreneur(1000, "prestations_bic");
    expect(seuils.every((s) => !s.depasse)).toBe(true);
  });

  it("signale le dépassement du seuil de franchise de TVA (services)", () => {
    const seuils = evaluerSeuilsAutoEntrepreneur(40000, "prestations_bic");
    const franchiseBase = seuils.find((s) => s.type === "franchise_tva_base");
    expect(franchiseBase?.depasse).toBe(true);
    const franchiseMajoree = seuils.find((s) => s.type === "franchise_tva_majore");
    expect(franchiseMajoree?.depasse).toBe(false);
  });

  it("signale le dépassement du plafond micro-entreprise (vente)", () => {
    const seuils = evaluerSeuilsAutoEntrepreneur(200000, "vente_marchandises");
    const micro = seuils.find((s) => s.type === "micro_entreprise");
    expect(micro?.depasse).toBe(true);
    expect(micro?.seuil).toBe(188700);
  });
});
