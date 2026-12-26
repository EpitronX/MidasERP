import { describe, expect, it } from "vitest";
import { fautIlEnregistrerConsentement } from "./consentement-email";

describe("fautIlEnregistrerConsentement", () => {
  it("enregistre la première valeur connue (aucun historique)", () => {
    expect(fautIlEnregistrerConsentement(null, false)).toBe(true);
    expect(fautIlEnregistrerConsentement(null, true)).toBe(true);
  });

  it("n'enregistre rien si la valeur n'a pas changé", () => {
    expect(fautIlEnregistrerConsentement(true, true)).toBe(false);
    expect(fautIlEnregistrerConsentement(false, false)).toBe(false);
  });

  it("enregistre un changement réel", () => {
    expect(fautIlEnregistrerConsentement(true, false)).toBe(true);
    expect(fautIlEnregistrerConsentement(false, true)).toBe(true);
  });
});
