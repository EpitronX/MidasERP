import { afterEach, describe, expect, it, vi } from "vitest";

async function charger() {
  vi.resetModules();
  return import("./vitrine-portfolio");
}

describe("portfolioActif", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("interroge le registre et renvoie true si l'option est active", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ options: ["portfolio_vitrine"] }),
      }),
    );

    const { portfolioActif } = await charger();
    expect(await portfolioActif()).toBe(true);
  });

  it("renvoie false si l'option n'est pas dans la liste", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ options: [] }) }),
    );

    const { portfolioActif } = await charger();
    expect(await portfolioActif()).toBe(false);
  });

  it("retombe sur le réglage manuel si le registre n'est pas configuré", async () => {
    vi.stubEnv("VITRINE_PORTFOLIO_ACTIVE", "true");

    const { portfolioActif } = await charger();
    expect(await portfolioActif()).toBe(true);
  });

  it("retombe sur le réglage manuel si le registre répond en erreur", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv("VITRINE_PORTFOLIO_ACTIVE", "false");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    const { portfolioActif } = await charger();
    expect(await portfolioActif()).toBe(false);
  });

  it("retombe sur le réglage manuel si l'appel échoue", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv("VITRINE_PORTFOLIO_ACTIVE", "true");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("injoignable")),
    );

    const { portfolioActif } = await charger();
    expect(await portfolioActif()).toBe(true);
  });
});
