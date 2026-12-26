import { describe, it, expect } from "vitest";
import { extraireJetonSession } from "./erreurs";

describe("extraireJetonSession", () => {
  it("extrait le jeton depuis un en-tête cookie avec plusieurs cookies", () => {
    expect(
      extraireJetonSession("autre=1; session=abc.def; encore=2"),
    ).toBe("abc.def");
  });

  it("décode les caractères encodés", () => {
    expect(extraireJetonSession("session=abc%2Edef")).toBe("abc.def");
  });

  it("retourne null si aucun cookie session", () => {
    expect(extraireJetonSession("autre=1")).toBeNull();
  });

  it("retourne null si l'en-tête est absent", () => {
    expect(extraireJetonSession(undefined)).toBeNull();
    expect(extraireJetonSession(null)).toBeNull();
  });

  it("prend le premier en-tête si un tableau est fourni", () => {
    expect(extraireJetonSession(["session=premier", "session=second"])).toBe(
      "premier",
    );
  });
});
