import { describe, it, expect } from "vitest";
import { accesAutorise, filtrageActif } from "./rls";

describe("RLS par enregistrement (portefeuille assigné)", () => {
  it("filtre les rôles gestionnaire et mc, pas les autres", () => {
    expect(filtrageActif("gestionnaire")).toBe(true);
    expect(filtrageActif("mc")).toBe(true);
    expect(filtrageActif("administrateur")).toBe(false);
    expect(filtrageActif("pilotage")).toBe(false);
    expect(filtrageActif("editeur")).toBe(false);
  });

  it("un rôle non filtré accède à tout, assigné ou non", () => {
    const admin = { userId: "u1", role: "administrateur" };
    expect(accesAutorise(admin, null)).toBe(true);
    expect(accesAutorise(admin, "autre-utilisateur")).toBe(true);
  });

  it("un rôle filtré accède à un enregistrement non assigné", () => {
    const gestionnaire = { userId: "u1", role: "gestionnaire" };
    expect(accesAutorise(gestionnaire, null)).toBe(true);
  });

  it("un rôle filtré accède à son propre enregistrement assigné", () => {
    const gestionnaire = { userId: "u1", role: "gestionnaire" };
    expect(accesAutorise(gestionnaire, "u1")).toBe(true);
  });

  it("un rôle filtré n'accède pas à l'enregistrement d'un autre", () => {
    const gestionnaire = { userId: "u1", role: "gestionnaire" };
    expect(accesAutorise(gestionnaire, "u2")).toBe(false);
  });

  it("sans session, aucun accès", () => {
    expect(accesAutorise(null, null)).toBe(false);
  });
});
