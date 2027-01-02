import { describe, expect, it } from "vitest";
import { verifierSante } from "./sante";

describe("sonde de sante", () => {
  it("renvoie ok quand la base repond", async () => {
    const resultat = await verifierSante(async () => {});
    expect(resultat).toEqual({ statut: "ok", verifications: { base: "ok" } });
  });

  it("renvoie degrade quand la base echoue", async () => {
    const resultat = await verifierSante(async () => {
      throw new Error("connexion refusee");
    });
    expect(resultat).toEqual({
      statut: "degrade",
      verifications: { base: "indisponible" },
    });
  });

  it("renvoie degrade quand la base depasse le delai", async () => {
    const resultat = await verifierSante(() => new Promise<void>(() => {}), 10);
    expect(resultat.statut).toBe("degrade");
    expect(resultat.verifications.base).toBe("indisponible");
  });
});
