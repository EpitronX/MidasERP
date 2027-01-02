import { describe, expect, it } from "vitest";
import { lirePagination, LIMITE_PAGINATION_MAX } from "./pagination";

describe("lirePagination", () => {
  it("retourne le mode tout quand limit est absent (rétro-compat)", () => {
    const resultat = lirePagination(new URLSearchParams());
    expect(resultat).toEqual({ ok: true, pagination: { mode: "tout" } });
  });

  it("ignore page quand limit est absent (rétro-compat)", () => {
    const resultat = lirePagination(new URLSearchParams("page=2"));
    expect(resultat).toEqual({ ok: true, pagination: { mode: "tout" } });
  });

  it("active la pagination quand limit est fourni avec page par défaut 1", () => {
    const resultat = lirePagination(new URLSearchParams("limit=20"));
    expect(resultat).toEqual({
      ok: true,
      pagination: { mode: "page", page: 1, limit: 20, offset: 0 },
    });
  });

  it("calcule l'offset à partir de page et limit", () => {
    const resultat = lirePagination(new URLSearchParams("page=3&limit=10"));
    expect(resultat).toEqual({
      ok: true,
      pagination: { mode: "page", page: 3, limit: 10, offset: 20 },
    });
  });

  it("accepte les bornes limit=1 et limit=200", () => {
    expect(lirePagination(new URLSearchParams("limit=1"))).toMatchObject({
      ok: true,
      pagination: { mode: "page", limit: 1 },
    });
    expect(
      lirePagination(new URLSearchParams(`limit=${LIMITE_PAGINATION_MAX}`)),
    ).toMatchObject({
      ok: true,
      pagination: { mode: "page", limit: 200 },
    });
  });

  it("refuse limit < 1", () => {
    const resultat = lirePagination(new URLSearchParams("limit=0"));
    expect(resultat.ok).toBe(false);
  });

  it("refuse limit > 200", () => {
    const resultat = lirePagination(new URLSearchParams("limit=201"));
    expect(resultat.ok).toBe(false);
  });

  it("refuse page < 1", () => {
    const resultat = lirePagination(new URLSearchParams("page=0&limit=10"));
    expect(resultat.ok).toBe(false);
  });

  it("refuse une limit non entière", () => {
    const resultat = lirePagination(new URLSearchParams("limit=1.5"));
    expect(resultat.ok).toBe(false);
  });

  it("refuse une limit non numérique", () => {
    const resultat = lirePagination(new URLSearchParams("limit=abc"));
    expect(resultat.ok).toBe(false);
  });

  it("refuse une page non numérique", () => {
    const resultat = lirePagination(new URLSearchParams("page=abc&limit=10"));
    expect(resultat.ok).toBe(false);
  });
});
