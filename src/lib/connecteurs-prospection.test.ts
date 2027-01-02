import { describe, it, expect, afterEach } from "vitest";
import { chiffrerSecret, dechiffrerSecret } from "./connecteurs-prospection";

describe("chiffrerSecret / dechiffrerSecret", () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it("refuse de chiffrer sans CONNECTEURS_PROSPECTION_CLE définie", () => {
    delete process.env.CONNECTEURS_PROSPECTION_CLE;
    expect(() => chiffrerSecret("jeton-secret")).toThrow();
  });

  it("retrouve la valeur en clair après un aller-retour", () => {
    process.env.CONNECTEURS_PROSPECTION_CLE = "cle-de-test-suffisamment-longue";
    const chiffre = chiffrerSecret("jeton-secret");
    expect(chiffre).not.toContain("jeton-secret");
    expect(dechiffrerSecret(chiffre)).toBe("jeton-secret");
  });

  it("produit un résultat différent à chaque chiffrement (IV aléatoire)", () => {
    process.env.CONNECTEURS_PROSPECTION_CLE = "cle-de-test-suffisamment-longue";
    expect(chiffrerSecret("jeton-secret")).not.toBe(chiffrerSecret("jeton-secret"));
  });
});
