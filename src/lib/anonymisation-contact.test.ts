import { describe, expect, it } from "vitest";
import {
  anonymiserContact,
  NOM_CONTACT_ANONYMISE,
} from "./anonymisation-contact";

describe("anonymiserContact", () => {
  it("remplace les données personnelles et révoque le consentement email", () => {
    expect(anonymiserContact()).toEqual({
      nom: NOM_CONTACT_ANONYMISE,
      email: null,
      telephone: null,
      adresse: null,
      siret: null,
      tvaIntracommunautaire: null,
      accepteEmails: false,
    });
  });

  it("ne conserve aucun champ identifiant au-delà du nom générique", () => {
    const champs = anonymiserContact();
    const valeurs = Object.values(champs);
    expect(valeurs.filter((v) => v !== null && v !== false)).toEqual([
      NOM_CONTACT_ANONYMISE,
    ]);
  });
});
