import { describe, it, expect, vi, beforeEach } from "vitest";

// Faux client Redis en mémoire, pour tester la logique du limiteur sans
// dépendre d'un vrai serveur Redis en CI. Même sémantique que ioredis pour
// les trois commandes utilisées (get/incr/expire/del).
const magasin = new Map<string, number>();

vi.mock("@/lib/redis", () => ({
  redis: () => ({
    get: async (cle: string) => magasin.get(cle)?.toString() ?? null,
    incr: async (cle: string) => {
      const valeur = (magasin.get(cle) ?? 0) + 1;
      magasin.set(cle, valeur);
      return valeur;
    },
    expire: async () => 1,
    del: async (cle: string) => {
      magasin.delete(cle);
    },
  }),
}));

const { estLimite, enregistrerEchec, reinitialiser } = await import(
  "./limiteur"
);

describe("limiteur de tentatives", () => {
  beforeEach(() => {
    magasin.clear();
  });

  it("n'est pas limité avant d'atteindre le seuil", async () => {
    const cle = "test:seuil@exemple.fr";
    for (let i = 0; i < 4; i += 1) {
      await enregistrerEchec(cle);
    }
    expect(await estLimite(cle)).toBe(false);
  });

  it("se limite au bout de 5 échecs", async () => {
    const cle = "test:limite@exemple.fr";
    for (let i = 0; i < 5; i += 1) {
      await enregistrerEchec(cle);
    }
    expect(await estLimite(cle)).toBe(true);
  });

  it("se réinitialise explicitement", async () => {
    const cle = "test:reset@exemple.fr";
    for (let i = 0; i < 5; i += 1) {
      await enregistrerEchec(cle);
    }
    expect(await estLimite(cle)).toBe(true);
    await reinitialiser(cle);
    expect(await estLimite(cle)).toBe(false);
  });

  it("ne confond pas deux clés différentes", async () => {
    await enregistrerEchec("test:a@exemple.fr");
    expect(await estLimite("test:b@exemple.fr")).toBe(false);
  });
});
