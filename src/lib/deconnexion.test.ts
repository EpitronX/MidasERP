import { describe, it, expect, vi } from "vitest";
import { executerDeconnexion } from "./deconnexion";

describe("executerDeconnexion", () => {
  it("ordonne logout → réinitialisation d'identité → navigation", async () => {
    const appels: string[] = [];

    await executerDeconnexion({
      envoyerLogout: () => {
        appels.push("logout");
        return Promise.resolve();
      },
      reinitialiserIdentite: () => {
        appels.push("reinitialiserIdentite");
      },
      naviguer: () => {
        appels.push("naviguer");
      },
    });

    // P1-C09 : la purge de l'identité doit suivre le logout et précéder
    // la navigation client (sinon le tracker conserve l'identité ancienne).
    expect(appels).toEqual(["logout", "reinitialiserIdentite", "naviguer"]);
  });

  it("réinitialise l'identité et navigue même si le logout échoue", async () => {
    const reinitialiserIdentite = vi.fn();
    const naviguer = vi.fn();

    await executerDeconnexion({
      envoyerLogout: () => Promise.reject(new Error("réseau indisponible")),
      reinitialiserIdentite,
      naviguer,
    });

    expect(reinitialiserIdentite).toHaveBeenCalledTimes(1);
    expect(naviguer).toHaveBeenCalledTimes(1);
  });

  it("navigue quand la réinitialisation d'identité lève", async () => {
    const naviguer = vi.fn();

    await executerDeconnexion({
      envoyerLogout: () => Promise.resolve(),
      reinitialiserIdentite: () => {
        throw new Error("tracker indisponible");
      },
      naviguer,
    });

    expect(naviguer).toHaveBeenCalledTimes(1);
  });

  it("navigue quand logout et réinitialisation échouent tous les deux", async () => {
    const naviguer = vi.fn();

    await executerDeconnexion({
      envoyerLogout: () => Promise.reject(new Error("réseau indisponible")),
      reinitialiserIdentite: () => {
        throw new Error("tracker indisponible");
      },
      naviguer,
    });

    expect(naviguer).toHaveBeenCalledTimes(1);
  });
});
