import { describe, expect, it } from "vitest";
import { anonymiserContact, NOM_CONTACT_ANONYMISE } from "./anonymisation-contact";

describe("anonymiserContact", () => {
  it("efface les identifiants personnels et retire le consentement", () => {
    expect(anonymiserContact()).toEqual({
      nom: NOM_CONTACT_ANONYMISE,
      email: null,
      telephone: null,
      adresse: null,
      accepteEmails: false,
    });
  });
});
