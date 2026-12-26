import { describe, it, expect } from "vitest";
import { contenuVisibleMessage } from "./forum-communaute";

describe("contenuVisibleMessage", () => {
  it("affiche le contenu d'un message non masqué", () => {
    expect(
      contenuVisibleMessage({ contenu: "Bonjour", masque: false }, false),
    ).toBe("Bonjour");
  });

  it("masque le contenu pour un visiteur normal", () => {
    expect(
      contenuVisibleMessage({ contenu: "Bonjour", masque: true }, false),
    ).toBeNull();
  });

  it("laisse le contenu visible pour un modérateur", () => {
    expect(
      contenuVisibleMessage({ contenu: "Bonjour", masque: true }, true),
    ).toBe("Bonjour");
  });
});
