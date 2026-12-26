import { afterEach, describe, expect, it, vi } from "vitest";

async function charger() {
  vi.resetModules();
  return import("./modules-client");
}

describe("listerModulesSouscritsDistant", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("renvoie non disponible si le registre n'est pas configuré", async () => {
    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "non_configure",
    });
  });

  it("renvoie la liste des modules souscrits", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    const modules = [{ slug: "a", nom: "A", description: "Un module", categorie: null }];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => modules }));

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({ disponible: true, modules });
  });

  it("renvoie non disponible si le registre répond en erreur", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  it("renvoie non disponible si l'appel échoue", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("réseau")));

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "registre_injoignable",
    });
  });
});
