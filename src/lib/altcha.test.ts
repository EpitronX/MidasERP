import { describe, it, expect, beforeAll } from "vitest";
import { solveChallenge } from "altcha-lib/v1";
import { creerDefiAltcha, verifierSolutionAltcha } from "./altcha";

beforeAll(() => {
  process.env.ALTCHA_HMAC_KEY = "cle-de-test-pas-pour-la-production";
});

describe("altcha", () => {
  it("accepte une solution valide calculée pour le défi émis", async () => {
    const defi = await creerDefiAltcha();
    const { promise } = solveChallenge(defi.challenge, defi.salt);
    const solution = await promise;
    expect(solution).not.toBeNull();

    const payload = Buffer.from(
      JSON.stringify({
        algorithm: defi.algorithm,
        challenge: defi.challenge,
        number: solution!.number,
        salt: defi.salt,
        signature: defi.signature,
      }),
    ).toString("base64");

    expect(await verifierSolutionAltcha(payload)).toBe(true);
  });

  it("refuse une charge invalide", async () => {
    expect(await verifierSolutionAltcha("pas-du-tout-un-payload-valide")).toBe(false);
  });

  it("refuse une entrée vide ou mal typée", async () => {
    expect(await verifierSolutionAltcha("")).toBe(false);
    expect(await verifierSolutionAltcha(undefined)).toBe(false);
  });
});
