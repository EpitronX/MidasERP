import { describe, expect, it } from "vitest";
import { calculerPremierPas } from "./premier-pas";

describe("calculerPremierPas", () => {
  it("retourne 0% et aucune étape complète quand tout est vide", () => {
    const r = calculerPremierPas({
      nombreEvenementsActifs: 0,
      nombreBillets: 0,
      nombrePagesPubliquesPubliees: 0,
      nombreVentesBillets: 0,
    });

    expect(r.progression).toBe(0);
    expect(r.termine).toBe(false);
    expect(r.etapes).toHaveLength(4);
    expect(r.etapes.every((e) => e.complete === false)).toBe(true);
  });

  it("calcule une progression partielle (1/4 = 25%)", () => {
    const r = calculerPremierPas({
      nombreEvenementsActifs: 2,
      nombreBillets: 0,
      nombrePagesPubliquesPubliees: 0,
      nombreVentesBillets: 0,
    });

    expect(r.etapes.find((e) => e.id === "evenement")?.complete).toBe(true);
    expect(r.etapes.find((e) => e.id === "billet")?.complete).toBe(false);
    expect(r.progression).toBe(25);
    expect(r.termine).toBe(false);
  });

  it("calcule une progression partielle (3/4 = 75%)", () => {
    const r = calculerPremierPas({
      nombreEvenementsActifs: 1,
      nombreBillets: 5,
      nombrePagesPubliquesPubliees: 1,
      nombreVentesBillets: 0,
    });

    expect(r.progression).toBe(75);
    expect(r.termine).toBe(false);
    expect(r.etapes.find((e) => e.id === "vente")?.complete).toBe(false);
  });

  it("retourne 100% et termine quand toutes les étapes sont complètes", () => {
    const r = calculerPremierPas({
      nombreEvenementsActifs: 1,
      nombreBillets: 1,
      nombrePagesPubliquesPubliees: 1,
      nombreVentesBillets: 1,
    });

    expect(r.progression).toBe(100);
    expect(r.termine).toBe(true);
    expect(r.etapes.every((e) => e.complete === true)).toBe(true);
  });

  it("ne marque jamais « Première vente » complète sans signal fiable (conditionnelle)", () => {
    const r = calculerPremierPas({
      nombreEvenementsActifs: 1,
      nombreBillets: 1,
      nombrePagesPubliquesPubliees: 1,
      // nombreVentesBillets absent volontairement
    });

    const vente = r.etapes.find((e) => e.id === "vente");
    expect(vente?.conditionnelle).toBe(true);
    expect(vente?.complete).toBe(false);
    // Les 3 autres sont complètes => 100% des étapes comptables
    expect(r.progression).toBe(100);
    expect(r.termine).toBe(true);
  });

  it("marque la vente complète uniquement quand un signal vente fiable est fourni >= 1", () => {
    const sansVente = calculerPremierPas({
      nombreEvenementsActifs: 1,
      nombreBillets: 3,
      nombrePagesPubliquesPubliees: 1,
      nombreVentesBillets: 0,
    });
    expect(sansVente.etapes.find((e) => e.id === "vente")?.complete).toBe(false);
    expect(sansVente.etapes.find((e) => e.id === "vente")?.conditionnelle).toBe(false);

    const avecVente = calculerPremierPas({
      nombreEvenementsActifs: 1,
      nombreBillets: 3,
      nombrePagesPubliquesPubliees: 1,
      nombreVentesBillets: 2,
    });
    expect(avecVente.etapes.find((e) => e.id === "vente")?.complete).toBe(true);
  });

  it("borne et normalise les valeurs invalides (négatif, NaN, Infinity, décimal)", () => {
    const r = calculerPremierPas({
      nombreEvenementsActifs: -5,
      nombreBillets: Number.NaN,
      nombrePagesPubliquesPubliees: Number.POSITIVE_INFINITY,
      nombreVentesBillets: 1.9,
    });

    expect(r.etapes.find((e) => e.id === "evenement")?.complete).toBe(false);
    expect(r.etapes.find((e) => e.id === "billet")?.complete).toBe(false);
    expect(r.etapes.find((e) => e.id === "vitrine")?.complete).toBe(false);
    // 1.9 est normalisé en 1 (floor) => vente complète
    expect(r.etapes.find((e) => e.id === "vente")?.complete).toBe(true);
    expect(r.progression).toBe(25);
  });

  it("expose des href réels et des ids stables", () => {
    const r = calculerPremierPas({
      nombreEvenementsActifs: 0,
      nombreBillets: 0,
      nombrePagesPubliquesPubliees: 0,
      nombreVentesBillets: 0,
    });

    expect(r.etapes.map((e) => e.id)).toEqual(["evenement", "billet", "vitrine", "vente"]);
    expect(r.etapes.find((e) => e.id === "evenement")?.href).toBe("/evenements/nouveau");
    expect(r.etapes.find((e) => e.id === "billet")?.href).toBe("/billets");
    expect(r.etapes.find((e) => e.id === "vitrine")?.href).toBe("/pages-publiques");
    expect(r.etapes.find((e) => e.id === "vente")?.href).toBe("/billets");
  });

  it("est déterministe (même entrée => même sortie)", () => {
    const entree = {
      nombreEvenementsActifs: 1,
      nombreBillets: 0,
      nombrePagesPubliquesPubliees: 2,
      nombreVentesBillets: 0,
    };
    expect(calculerPremierPas(entree)).toEqual(calculerPremierPas(entree));
  });
});
