import { describe, it, expect } from "vitest";
import { evaluerQuota } from "./brevo-quota";

describe("evaluerQuota", () => {
  it("refuse par défaut quand le plafond client n'est pas configuré", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 0, plafond: 300 },
      { nombreEnvoye: 0, plafond: null },
    );
    expect(decision).toEqual({ autorise: false, raison: "non_configure" });
  });

  it("refuse quand le client a atteint son propre plafond", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 10, plafond: 300 },
      { nombreEnvoye: 20, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: false, raison: "client" });
  });

  it("refuse quand le compte mutualisé a atteint son plafond, même si le client est sous le sien", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 300, plafond: 300 },
      { nombreEnvoye: 5, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: false, raison: "compte" });
  });

  it("autorise quand les deux sont sous leur plafond", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 100, plafond: 300 },
      { nombreEnvoye: 5, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: true });
  });

  it("priorise le refus client sur le refus compte quand les deux sont atteints", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 300, plafond: 300 },
      { nombreEnvoye: 20, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: false, raison: "client" });
  });
});
