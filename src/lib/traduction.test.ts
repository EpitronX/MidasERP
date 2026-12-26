import { afterEach, describe, expect, it, vi } from "vitest";
import { languesCibles, traductionConfiguree, traduireTexte } from "./traduction";

describe("traductionConfiguree", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("false sans clé", () => {
    vi.stubEnv("DEEPL_API_KEY", "");
    expect(traductionConfiguree()).toBe(false);
  });

  it("true avec une clé", () => {
    vi.stubEnv("DEEPL_API_KEY", "abc123");
    expect(traductionConfiguree()).toBe(true);
  });
});

describe("languesCibles", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("vide sans configuration", () => {
    vi.stubEnv("VITRINE_LANGUES_CIBLES", "");
    expect(languesCibles()).toEqual([]);
  });

  it("parse et met en majuscules une liste séparée par des virgules", () => {
    vi.stubEnv("VITRINE_LANGUES_CIBLES", "en, de ,it");
    expect(languesCibles()).toEqual(["EN", "DE", "IT"]);
  });
});

describe("traduireTexte", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("ne fait pas d'appel réseau pour un texte vide", async () => {
    vi.stubEnv("DEEPL_API_KEY", "abc123");
    const fetchSimule = vi.fn();
    vi.stubGlobal("fetch", fetchSimule);

    expect(await traduireTexte("   ", "EN")).toBe("   ");
    expect(fetchSimule).not.toHaveBeenCalled();
  });

  it("appelle l'hôte gratuit pour une clé se terminant par :fx", async () => {
    vi.stubEnv("DEEPL_API_KEY", "abc123:fx");
    const fetchSimule = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ translations: [{ text: "Hello" }] }),
    });
    vi.stubGlobal("fetch", fetchSimule);

    expect(await traduireTexte("Bonjour", "EN")).toBe("Hello");
    expect(fetchSimule.mock.calls[0][0]).toContain("api-free.deepl.com");
  });

  it("échoue sans clé configurée", async () => {
    vi.stubEnv("DEEPL_API_KEY", "");
    await expect(traduireTexte("Bonjour", "EN")).rejects.toThrow();
  });
});
