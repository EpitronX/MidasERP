import { describe, expect, it, vi } from "vitest";
import {
  convertirVersEUR,
  convertirVersEURSync,
  estDeviseSupportee,
  listerDevisesSupportees,
} from "./conversion-devises";

describe("conversion-devises", () => {
  it("liste les devises supportées et détecte une devise valide", () => {
    expect(listerDevisesSupportees()).toEqual(["EUR", "CHF", "GBP", "USD"]);
    expect(estDeviseSupportee("CHF")).toBe(true);
    expect(estDeviseSupportee("JPY")).toBe(false);
  });

  it("EUR vers EUR est une identité (sync et async)", async () => {
    const sync = convertirVersEURSync(123.45, "EUR", "2024-06-15");
    expect(sync).toMatchObject({
      montantSource: 123.45,
      montantCible: 123.45,
      taux: 1,
      deviseCible: "EUR",
      source: "fixture",
    });

    const asyncRes = await convertirVersEUR(10, "EUR", "2024-06-15");
    expect(asyncRes.montantCible).toBe(10);
    expect(asyncRes.taux).toBe(1);
  });

  it("convertit un montant connu (fixture) avec arrondi à 2 décimales", () => {
    const res = convertirVersEURSync(100, "CHF", "2024-01-15");
    expect(res.taux).toBe(1.0685);
    expect(res.montantCible).toBe(106.85);
    expect(res.source).toBe("fixture");
    expect(res.avertissement).toBeUndefined();
  });

  it("utilise le dernier jour ouvré BCE pour un week-end", () => {
    // 2024-06-15 est un samedi -> fixture définie sur 2024-06-14
    const res = convertirVersEURSync(100, "USD", "2024-06-15");
    expect(res.taux).toBe(0.9234);
    expect(res.montantCible).toBe(92.34);
    expect(res.source).toBe("fixture");
  });

  it("utilise le dernier jour ouvré BCE pour un jour férié", () => {
    // 2024-12-25 est férié -> 2024-12-24
    const res = convertirVersEURSync(200, "GBP", "2024-12-25");
    expect(res.taux).toBe(1.2045);
    expect(res.montantCible).toBe(240.9);
  });

  it("tombe en fallback (dernier taux connu) quand la date n'est pas en fixture", () => {
    const res = convertirVersEURSync(50, "CHF", "2030-01-10");
    expect(res.source).toBe("fallback");
    expect(res.taux).toBe(1.0389); // dernier taux CHF connu (2025-06-13)
    expect(res.montantCible).toBe(51.94); // 50 * 1.0389 arrondi 2 décimales
    expect(res.avertissement).toContain("Taux fallback");
  });

  it("convertirVersEUR utilise le hook BCE quand la fixture manque", async () => {
    const hook = vi.fn().mockResolvedValue(1.1);
    const res = await convertirVersEUR(100, "GBP", "2030-05-01", hook);
    expect(hook).toHaveBeenCalledWith("GBP", "2030-05-01");
    expect(res).toMatchObject({
      montantCible: 110,
      taux: 1.1,
      source: "bce",
    });
  });

  it("convertirVersEUR ignore un hook BCE en erreur et retombe sur fallback", async () => {
    const hook = vi.fn().mockRejectedValue(new Error("BCE down"));
    const res = await convertirVersEUR(100, "USD", "2030-05-01", hook);
    expect(res.source).toBe("fallback");
    expect(res.taux).toBe(0.9312); // dernier USD connu (2025-06-13)
    expect(res.avertissement).toContain("Taux fallback");
  });

  it("convertirVersEUR ignore un hook BCE qui retourne null/0", async () => {
    const hook = vi.fn().mockResolvedValue(0);
    const res = await convertirVersEUR(100, "CHF", "2030-05-01", hook);
    expect(res.source).toBe("fallback");
    expect(res.taux).toBe(1.0389); // dernier CHF connu (2025-06-13)
    expect(res.montantCible).toBe(103.89);
  });

  it("gère les montants nuls et négatifs sans casser le calcul", () => {
    expect(convertirVersEURSync(0, "CHF", "2024-01-15").montantCible).toBe(0);
    expect(convertirVersEURSync(-10, "GBP", "2024-01-15").montantCible).toBe(-11.82);
  });
});
