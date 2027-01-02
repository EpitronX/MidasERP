import { describe, expect, it } from "vitest";
import {
  estDansLeDelaiDeLiberationEclair,
  DELAI_LIBERATION_ECLAIR_HEURES,
} from "./liste-attente";

describe("estDansLeDelaiDeLiberationEclair", () => {
  it("renvoie false si aucune heure de début n'est renseignée", () => {
    expect(
      estDansLeDelaiDeLiberationEclair("2027-06-15", null, new Date("2027-06-15T18:00:00")),
    ).toBe(false);
  });

  it("renvoie true si l'événement commence dans moins de 3 heures", () => {
    const maintenant = new Date("2027-06-15T18:00:00");
    expect(
      estDansLeDelaiDeLiberationEclair("2027-06-15", "20:30", maintenant),
    ).toBe(true);
  });

  it("renvoie false si l'événement commence dans plus de 3 heures", () => {
    const maintenant = new Date("2027-06-15T12:00:00");
    expect(
      estDansLeDelaiDeLiberationEclair("2027-06-15", "20:30", maintenant),
    ).toBe(false);
  });

  it("renvoie false si l'événement est déjà passé", () => {
    const maintenant = new Date("2027-06-15T21:00:00");
    expect(
      estDansLeDelaiDeLiberationEclair("2027-06-15", "20:30", maintenant),
    ).toBe(false);
  });

  it("utilise bien un seuil de 3 heures", () => {
    expect(DELAI_LIBERATION_ECLAIR_HEURES).toBe(3);
  });
});
