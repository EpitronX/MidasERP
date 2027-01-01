import { describe, it, expect, vi } from "vitest";
import { estQuotaDepasse, evaluerQuotaSav } from "./sav-quota";

describe("evaluerQuotaSav", () => {
  it("n'est jamais hors forfait quand le plafond n'est pas configuré (Custom non négocié)", () => {
    expect(evaluerQuotaSav(50, null)).toEqual({
      ticketsCeMois: 50,
      plafond: null,
      horsForfait: false,
    });
  });

  it("reste dans le forfait tant que le plafond n'est pas dépassé", () => {
    expect(evaluerQuotaSav(2, 2)).toEqual({
      ticketsCeMois: 2,
      plafond: 2,
      horsForfait: false,
    });
  });

  it("signale hors forfait au-delà du plafond, sans jamais bloquer", () => {
    expect(evaluerQuotaSav(3, 2)).toEqual({
      ticketsCeMois: 3,
      plafond: 2,
      horsForfait: true,
    });
  });

  it("palier Découverte (plafond 0) : le premier ticket est déjà hors forfait", () => {
    expect(evaluerQuotaSav(1, 0)).toEqual({
      ticketsCeMois: 1,
      plafond: 0,
      horsForfait: true,
    });
  });
});

describe("estQuotaDepasse", () => {
  it("retourne true quand le quota est dépassé", async () => {
    const lireQuota = vi.fn().mockResolvedValue({
      ticketsCeMois: 5,
      plafond: 2,
      horsForfait: true,
    });

    await expect(estQuotaDepasse("client-1", lireQuota)).resolves.toBe(true);
    expect(lireQuota).toHaveBeenCalledWith("client-1");
  });

  it("retourne false quand le client reste dans le forfait", async () => {
    const lireQuota = vi.fn().mockResolvedValue({
      ticketsCeMois: 1,
      plafond: 2,
      horsForfait: false,
    });

    await expect(estQuotaDepasse("client-1", lireQuota)).resolves.toBe(false);
  });

  it("retourne false quand le plafond est inconnu (Custom non négocié)", async () => {
    const lireQuota = vi.fn().mockResolvedValue({
      ticketsCeMois: 99,
      plafond: null,
      horsForfait: false,
    });

    await expect(estQuotaDepasse("client-1", lireQuota)).resolves.toBe(false);
  });

  it("fail-open : retourne false si la lecture du quota échoue (erreur DB)", async () => {
    const lireQuota = vi.fn().mockRejectedValue(new Error("DB indisponible"));

    await expect(estQuotaDepasse("client-1", lireQuota)).resolves.toBe(false);
  });
});
