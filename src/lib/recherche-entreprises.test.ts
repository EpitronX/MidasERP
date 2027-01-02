import { afterEach, describe, expect, it, vi } from "vitest";
import { rechercherEntreprises } from "./recherche-entreprises";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("rechercherEntreprises", () => {
  it("renvoie une liste vide sans appel réseau si le nom est vide", async () => {
    const fetchSimule = vi.fn();
    vi.stubGlobal("fetch", fetchSimule);

    const resultats = await rechercherEntreprises("   ");

    expect(resultats).toEqual([]);
    expect(fetchSimule).not.toHaveBeenCalled();
  });

  it("transforme les résultats de l'API en candidats simplifiés", async () => {
    const fetchSimule = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            siren: "493608970",
            nom_complet: "MIDAS",
            siege: {
              siret: "49360897000031",
              adresse: "1 ALLEE DE LA CHAPELLE 57530 ARS LAQUENEXY",
            },
            tva: ["FR90493608970"],
          },
          {
            siren: "111222333",
            nom_complet: "SANS SIEGE CONNU",
            siege: null,
            tva: null,
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchSimule);

    const resultats = await rechercherEntreprises("MIDAS");

    expect(fetchSimule).toHaveBeenCalledWith(
      expect.stringContaining("q=MIDAS"),
    );
    expect(resultats).toEqual([
      {
        siren: "493608970",
        nom: "MIDAS",
        siret: "49360897000031",
        adresse: "1 ALLEE DE LA CHAPELLE 57530 ARS LAQUENEXY",
        tvaIntracommunautaire: "FR90493608970",
      },
      {
        siren: "111222333",
        nom: "SANS SIEGE CONNU",
        siret: null,
        adresse: null,
        tvaIntracommunautaire: null,
      },
    ]);
  });

  it("lève une erreur explicite si l'API répond en erreur", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );

    await expect(rechercherEntreprises("MIDAS")).rejects.toThrow("503");
  });
});
