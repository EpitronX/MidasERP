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
    const modules = [
      { slug: "a", nom: "A", description: "Un module", categorie: null },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => modules }),
    );

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: true,
      modules,
    });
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

  // T-031 : la réponse du registre est validée (schéma zod strict) avant
  // usage, pour qu'une structure inattendue ne soit jamais propagée à l'UI.
  it("rejette un corps qui n'est pas un tableau", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue({ ok: true, json: async () => ({ modules: [] }) }),
    );

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  it("rejette un module dont les champs sont du mauvais type", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { slug: "a", nom: 42, description: "Un module", categorie: null },
        ],
      }),
    );

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  it("rejette un module porteur d'une clé inattendue", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            slug: "a",
            nom: "A",
            description: "Un module",
            categorie: null,
            injection: true,
          },
        ],
      }),
    );

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  // T-035 (audit P1 #4) : un slug arbitraire renvoyé par le registre est
  // rejeté — il serait sinon concaténé sans encodage dans
  // /api/modules-actifs/[slug]/executer côté UI.
  it("rejette un module dont le slug ne respecte pas le motif du store", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            slug: "../admin",
            nom: "A",
            description: "Un module",
            categorie: null,
          },
        ],
      }),
    );

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  // T-035 : réponse valide = module au slug conforme au motif du store →
  // la garde anti-poisonnement ne bloque pas un corps légitime.
  it("accepte une réponse valide dont le slug respecte le motif du store", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    const modules = [
      {
        slug: "facturation-advanced",
        nom: "Facturation",
        description: "Un module",
        categorie: "comptabilite",
      },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => modules }),
    );

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: true,
      modules,
    });
  });

  it("rejette un corps JSON illisible", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => {
          throw new Error("JSON invalide");
        },
      }),
    );

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  // T-035 (C1) : une REGISTRE_URL en clair est refusée avant tout appel
  // réseau — aucune requête n'est émise.
  it("refuse une URL de registre non https sans appeler fetch", async () => {
    vi.stubEnv("REGISTRE_URL", "http://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: false,
      raison: "url_non_https",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // T-035 : test positif anti-régression — la garde https ne bloque pas
  // une URL sécurisée, l'appel réseau a bien lieu.
  it("appelle le registre quand l'URL est en https", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => [] });
    vi.stubGlobal("fetch", fetchMock);

    const { listerModulesSouscritsDistant } = await charger();
    expect(await listerModulesSouscritsDistant()).toEqual({
      disponible: true,
      modules: [],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("executerModuleDistant", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function stuberRegistre() {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv("REGISTRE_SECRET", "secret-1");
  }

  it("renvoie non disponible si le registre n'est pas configuré", async () => {
    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: false,
      raison: "non_configure",
    });
  });

  it("renvoie la sortie validée du registre", async () => {
    stuberRegistre();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ sortie: { total: 3 } }),
      }),
    );

    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: true,
      sortie: { total: 3 },
    });
  });

  // T-031 : le corps de succès doit être exactement { sortie } ; toute
  // autre structure est rejetée sans crash ni donnée non validée.
  it("rejette un corps de succès sans clé sortie", async () => {
    stuberRegistre();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ resultat: { total: 3 } }),
      }),
    );

    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  it("rejette un corps de succès porteur d'une clé inattendue", async () => {
    stuberRegistre();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ sortie: 1, injection: "x" }),
      }),
    );

    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  it("renvoie l'erreur du registre si elle est une chaîne", async () => {
    stuberRegistre();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: "Non autorisé" }),
      }),
    );

    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: false,
      raison: "Non autorisé",
    });
  });

  // T-031 : une erreur non textuelle (objet injecté) ne doit jamais être
  // propagée telle quelle dans le champ `raison: string`.
  it("rejette une erreur de registre non textuelle", async () => {
    stuberRegistre();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: { code: 500 } }),
      }),
    );

    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });

  it("renvoie non disponible si l'appel échoue", async () => {
    stuberRegistre();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("réseau")));

    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: false,
      raison: "registre_injoignable",
    });
  });

  // T-035 (C1) : ici le secret X-REGISTRE-SECRET serait envoyé dans les
  // en-têtes — une URL en clair doit donc être refusée avant tout fetch.
  it("refuse une URL de registre non https sans appeler fetch", async () => {
    vi.stubEnv("REGISTRE_URL", "http://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv("REGISTRE_SECRET", "secret-1");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: false,
      raison: "url_non_https",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // T-035 (C2) : la raison propagée est bornée (max 1000) — une chaîne
  // d'erreur démesurée est rejetée par le schéma → repli documenté.
  it("rejette une erreur de registre plus longue que la borne", async () => {
    stuberRegistre();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: "x".repeat(1001) }),
      }),
    );

    const { executerModuleDistant } = await charger();
    expect(await executerModuleDistant("a", "executer")).toEqual({
      disponible: false,
      raison: "erreur_inconnue",
    });
  });
});
