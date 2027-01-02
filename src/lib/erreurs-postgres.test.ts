import { describe, expect, it } from "vitest";
import { estViolationContrainteFk, estViolationUniciteEmail } from "./erreurs-postgres";

describe("erreurs Postgres", () => {
  it("reconnait une violation de cle etrangere (23503)", () => {
    expect(estViolationContrainteFk({ code: "23503" })).toBe(true);
    expect(estViolationUniciteEmail({ code: "23503" })).toBe(false);
  });

  it("reconnait une violation d'unicite (23505)", () => {
    expect(estViolationUniciteEmail({ code: "23505" })).toBe(true);
    expect(estViolationContrainteFk({ code: "23505" })).toBe(false);
  });

  it("ignore un autre code, un objet sans code ou une valeur primitive", () => {
    expect(estViolationContrainteFk({ code: "23502" })).toBe(false);
    expect(estViolationContrainteFk({})).toBe(false);
    expect(estViolationContrainteFk(null)).toBe(false);
    expect(estViolationUniciteEmail(undefined)).toBe(false);
    expect(estViolationUniciteEmail("23505")).toBe(false);
  });
});
