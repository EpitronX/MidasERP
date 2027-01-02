import { createHmac } from "crypto";
import { describe, expect, it } from "vitest";
import {
  corpsLivraison,
  genererSecretWebhook,
  prochaineTentative,
  sansSecret,
  secretDispatchValide,
  signerCharge,
} from "./webhooks";

describe("webhooks sortants", () => {
  it("genere un secret de 64 caracteres hexadecimaux, different a chaque appel", () => {
    const premier = genererSecretWebhook();
    const second = genererSecretWebhook();
    expect(premier).toMatch(/^[0-9a-f]{64}$/);
    expect(second).toMatch(/^[0-9a-f]{64}$/);
    expect(premier).not.toBe(second);
  });

  it("signe le corps en HMAC-SHA256 hexadecimal", () => {
    const secret = "secret-de-test";
    const corps = '{"evenement":"evenements.cree","donnees":{"id":"1"}}';
    const attendu = createHmac("sha256", secret).update(corps).digest("hex");
    expect(signerCharge(secret, corps)).toBe(attendu);
  });

  it("enveloppe l'evenement et sa charge dans un JSON stable", () => {
    expect(corpsLivraison("billets.cree", { id: "42" })).toBe(
      '{"evenement":"billets.cree","donnees":{"id":"42"}}',
    );
  });

  it("calcule un backoff exponentiel plafonne", () => {
    const maintenant = new Date("2026-12-27T12:00:00.000Z");
    expect(prochaineTentative(1, maintenant).toISOString()).toBe("2026-12-27T12:01:00.000Z");
    expect(prochaineTentative(2, maintenant).toISOString()).toBe("2026-12-27T12:05:00.000Z");
    expect(prochaineTentative(7, maintenant).toISOString()).toBe("2026-12-28T12:00:00.000Z");
    expect(prochaineTentative(99, maintenant).toISOString()).toBe("2026-12-28T12:00:00.000Z");
  });

  it("retire le secret d'un abonnement sans modifier le reste", () => {
    const abonnement = {
      id: "a1",
      url: "https://exemple.fr/hook",
      evenements: ["evenements.cree"],
      secret: "top-secret",
      actif: true,
    };
    const resultat = sansSecret(abonnement);
    expect(resultat).toEqual({
      id: "a1",
      url: "https://exemple.fr/hook",
      evenements: ["evenements.cree"],
      actif: true,
    });
    expect("secret" in resultat).toBe(false);
  });

  it("compare le secret de dispatch a temps constant", () => {
    expect(secretDispatchValide("abc123", "abc123")).toBe(true);
    expect(secretDispatchValide("abc123", "abc124")).toBe(false);
    expect(secretDispatchValide("abc", "abc123")).toBe(false);
    expect(secretDispatchValide(null, "abc123")).toBe(false);
    expect(secretDispatchValide("abc123", undefined)).toBe(false);
    expect(secretDispatchValide("", "")).toBe(false);
  });
});
