import { describe, expect, it } from "vitest";
import { formaterPrixCentimes, resoudrePrixCheckout, type TarifBillet } from "./tarifs-billets";

function tarif(overrides: Partial<TarifBillet> = {}): TarifBillet {
  return {
    id: "11111111-1111-1111-8111-111111111111",
    libelle: "Plein tarif",
    prixCentimes: 2500,
    quota: null,
    actif: true,
    placesVendues: 0,
    ...overrides,
  };
}

describe("resoudrePrixCheckout", () => {
  it("(a) tarifs actifs + tarifId valide => prix imposé par le tarif (prix client ignoré)", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [tarif({ prixCentimes: 2500 })],
      tarifId: "11111111-1111-1111-8111-111111111111",
      prixSaisiEuros: 0.01, // tentative de prix libre : doit être ignorée
    });

    expect(resultat).toEqual({
      ok: true,
      prixCentimes: 2500,
      source: "tarif",
      tarif: tarif({ prixCentimes: 2500 }),
    });
  });

  it("(a) tarifs actifs + tarifId introuvable => erreur 400", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [tarif()],
      tarifId: "33333333-3333-3333-8333-333333333333",
      prixSaisiEuros: 10,
    });

    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(resultat.statut).toBe(400);
      expect(resultat.erreur).toContain("introuvable");
    }
  });

  it("(a) tarifs actifs + tarifId inactif (non présent dans actifs) => erreur 400", () => {
    // L'événement a un tarif actif, mais le client demande un id qui n'est pas dans les actifs.
    const actif = tarif({ id: "11111111-1111-1111-8111-111111111111", actif: true });
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [actif],
      tarifId: "22222222-2222-2222-8222-222222222222", // id inconnu / pas actif
      prixSaisiEuros: 10,
    });

    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(resultat.statut).toBe(400);
      expect(resultat.erreur).toContain("introuvable");
    }
  });

  it("(a) tarifs actifs mais aucun tarifId fourni => erreur 400 (pas de contournement prix libre)", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [tarif()],
      prixSaisiEuros: 0.01,
    });

    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(resultat.statut).toBe(400);
      expect(resultat.erreur.toLowerCase()).toContain("tarif");
    }
  });

  it("(b) aucun tarif actif => legacy prix saisi client accepté (zéro régression)", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [],
      prixSaisiEuros: 25.5,
    });

    expect(resultat).toEqual({
      ok: true,
      prixCentimes: 2550,
      source: "legacy",
    });
  });

  it("(b) aucun tarif actif + prix invalide (0) => erreur 400", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [],
      prixSaisiEuros: 0,
    });

    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.statut).toBe(400);
  });

  it("(b) aucun tarif actif + prix négatif => erreur 400", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [],
      prixSaisiEuros: -5,
    });

    expect(resultat.ok).toBe(false);
  });

  it("(b) aucun tarif actif + prix manquant => erreur 400", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [],
    });

    expect(resultat.ok).toBe(false);
  });

  it("(c) quota épuisé => erreur 400 'Tarif épuisé'", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [tarif({ quota: 10, placesVendues: 10 })],
      tarifId: "11111111-1111-1111-8111-111111111111",
      quantite: 1,
    });

    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(resultat.statut).toBe(400);
      expect(resultat.erreur).toBe("Tarif épuisé");
    }
  });

  it("(c) quota insuffisant pour la quantité demandée => erreur 400", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [tarif({ quota: 10, placesVendues: 8 })],
      tarifId: "11111111-1111-1111-8111-111111111111",
      quantite: 3,
    });

    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreur).toBe("Tarif épuisé");
  });

  it("(c) quota suffisant => OK", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [tarif({ quota: 10, placesVendues: 8 })],
      tarifId: "11111111-1111-1111-8111-111111111111",
      quantite: 2,
    });

    expect(resultat.ok).toBe(true);
    if (resultat.ok) expect(resultat.prixCentimes).toBe(2500);
  });

  it("quota null (illimité) => pas de blocage quota", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [tarif({ quota: null, placesVendues: 9999 })],
      tarifId: "11111111-1111-1111-8111-111111111111",
      quantite: 5,
    });

    expect(resultat.ok).toBe(true);
  });

  it("multiple tarifs : sélectionne le bon tarif par id", () => {
    const tarifs = [
      tarif({ id: "11111111-1111-1111-8111-111111111111", libelle: "Plein", prixCentimes: 2500 }),
      tarif({ id: "22222222-2222-2222-8222-222222222222", libelle: "Réduit", prixCentimes: 1500 }),
    ];
    const resultat = resoudrePrixCheckout({
      tarifsActifs: tarifs,
      tarifId: "22222222-2222-2222-8222-222222222222",
      prixSaisiEuros: 999,
    });

    expect(resultat.ok).toBe(true);
    if (resultat.ok) {
      expect(resultat.prixCentimes).toBe(1500);
      expect(resultat.source).toBe("tarif");
      expect(resultat.tarif?.libelle).toBe("Réduit");
    }
  });

  it("mixte actif/inactif : seul un tarif actif est résoluble (inactif ignoré)", () => {
    const tarifs = [
      tarif({ id: "11111111-1111-1111-8111-111111111111", libelle: "Actif", prixCentimes: 2000, actif: true }),
      tarif({ id: "22222222-2222-2222-8222-222222222222", libelle: "Inactif", prixCentimes: 1000, actif: false }),
    ];
    // L'inactif n'est pas dans "tarifsActifs" côté appelant normalement, mais la fonction filtre aussi.
    const resultat = resoudrePrixCheckout({
      tarifsActifs: tarifs,
      tarifId: "22222222-2222-2222-8222-222222222222",
    });
    expect(resultat.ok).toBe(false);

    const ok = resoudrePrixCheckout({
      tarifsActifs: tarifs,
      tarifId: "11111111-1111-1111-8111-111111111111",
    });
    expect(ok.ok).toBe(true);
  });

  it("tarif avec prix 0 centimes est refusé (invalide)", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [tarif({ prixCentimes: 0 })],
      tarifId: "11111111-1111-1111-8111-111111111111",
    });
    expect(resultat.ok).toBe(false);
  });

  it("legacy : arrondi centimes (19.99€ -> 1999)", () => {
    const resultat = resoudrePrixCheckout({
      tarifsActifs: [],
      prixSaisiEuros: 19.99,
    });
    expect(resultat.ok).toBe(true);
    if (resultat.ok) expect(resultat.prixCentimes).toBe(1999);
  });
});

describe("formaterPrixCentimes", () => {
  it("formate en EUR fr-FR", () => {
    // Le format exact peut contenir un espace insécable selon l'impl ICU, on vérifie les éléments clés.
    const libelle = formaterPrixCentimes(2500);
    expect(libelle).toContain("25");
    expect(libelle).toContain("00");
    expect(libelle).toContain("€");
  });
});
