import { describe, expect, it } from "vitest";
import { fermerDb } from "./index";

describe("fermeture de la base", () => {
  it("ne fait rien si aucune connexion n'a ete ouverte", async () => {
    await expect(fermerDb()).resolves.toBeUndefined();
  });
});
