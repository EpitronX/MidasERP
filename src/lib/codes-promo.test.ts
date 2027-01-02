import { describe, expect, it } from "vitest";
import { normaliserCodePromo, resoudreRemise, type CodePromoApplique } from "./codes-promo";

function promo(overrides: Partial<CodePromoApplique> = {}): CodePromoApplique {
  return {
    type: "pourcentage",
    valeur: 20,
    evenementId: null,
    dateExpiration: null,
    maxUtilisations: null,
    utilisations: 0,
    actif: true,
    ...overrides,
  };
}

const EVENEMENT_ID = "11111111-1111-1111-8111-111111111111";
const AUTRE_EVENEMENT_ID = "22222222-2222-4222-8222-222222222222";

describe("normaliserCodePromo", () => {
  it("normalise en MAJUSCULES et trim", () => {
    expect(normaliserCodePromo("  noel20  ")).toBe("NOEL20");
  });

  it("retourne null pour vide/espaces/undefined", () => {
    expect(normaliserCodePromo("")).toBeNull();
    expect(normaliserCodePromo("   ")).toBeNull();
    expect(normaliserCodePromo(undefined)).toBeNull();
    expect(normaliserCodePromo(null)).toBeNull();
  });
});

describe("resoudreRemise", () => {
  it("sans code : comportement inchange (total = prix unitaire x quantite)", () => {
    const r = resoudreRemise({
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2500,
      quantite: 2,
    });
    expect(r).toEqual({
      ok: true,
      prixFinalTotalCentimes: 5000,
      prixUnitaireRemiseCentimes: 2500,
      remiseCentimes: 0,
      codeApplique: null,
    });
  });

  it("code vide/espaces : traite comme sans code (inchange)", () => {
    const r = resoudreRemise({
      code: "   ",
      codePromo: null,
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.codeApplique).toBeNull();
      expect(r.prixFinalTotalCentimes).toBe(1000);
    }
  });

  it("code inconnu (codePromo null) => 400 explicite", () => {
    const r = resoudreRemise({
      code: "NOEL20",
      codePromo: null,
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2500,
      quantite: 1,
    });
    expect(r).toEqual({ ok: false, erreur: "Code promo invalide ou inconnu", statut: 400 });
  });

  it("code inactif => 400", () => {
    const r = resoudreRemise({
      code: "NOEL20",
      codePromo: promo({ actif: false }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2500,
      quantite: 1,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur).toContain("plus actif");
  });

  it("code expire => 400", () => {
    const r = resoudreRemise({
      code: "NOEL20",
      codePromo: promo({ dateExpiration: new Date("2026-01-01T00:00:00Z") }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2500,
      quantite: 1,
      maintenant: new Date("2026-06-01T00:00:00Z"),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur).toContain("expire");
  });

  it("code non expire (date future) => applique", () => {
    const r = resoudreRemise({
      code: "NOEL20",
      codePromo: promo({ dateExpiration: new Date("2027-12-31T23:59:59Z") }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
      maintenant: new Date("2027-01-01T00:00:00Z"),
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.prixFinalTotalCentimes).toBe(800);
  });

  it("quota atteint (utilisations >= maxUtilisations) => 400", () => {
    const r = resoudreRemise({
      code: "LIMITE",
      codePromo: promo({ maxUtilisations: 5, utilisations: 5 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2500,
      quantite: 1,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur).toContain("maximum");
  });

  it("quota pas atteint => applique", () => {
    const r = resoudreRemise({
      code: "LIMITE",
      codePromo: promo({ maxUtilisations: 5, utilisations: 4 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    expect(r.ok).toBe(true);
  });

  it("evenement non couvert => 400", () => {
    const r = resoudreRemise({
      code: "EVT",
      codePromo: promo({ evenementId: AUTRE_EVENEMENT_ID }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2500,
      quantite: 1,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur).toContain("cet evenement");
  });

  it("evenement couvert (meme id) => applique", () => {
    const r = resoudreRemise({
      code: "EVT",
      codePromo: promo({ evenementId: EVENEMENT_ID }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    expect(r.ok).toBe(true);
  });

  it("code global (evenementId null) => applicable a tout evenement", () => {
    const r = resoudreRemise({
      code: "GLOBAL",
      codePromo: promo({ evenementId: null }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    expect(r.ok).toBe(true);
  });

  it("Q2: pourcentage -20% sur tarif 25 EUR (2500c) x2 => total remisé 4000c, remise 1000c", () => {
    // Priorite tarif: le prix unitaire 2500c est deja celui du tarif serveur.
    const r = resoudreRemise({
      code: "promo20",
      codePromo: promo({ type: "pourcentage", valeur: 20 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2500, // prix tarif impose serveur (T2-a)
      quantite: 2,
    });
    expect(r).toEqual({
      ok: true,
      prixFinalTotalCentimes: 4000,
      prixUnitaireRemiseCentimes: 2000,
      remiseCentimes: 1000,
      codeApplique: "PROMO20",
    });
  });

  it("pourcentage arrondi au centime sur le prix unitaire", () => {
    // 333c * (1 - 10/100) = 299.7 => 300c
    const r = resoudreRemise({
      code: "DIX",
      codePromo: promo({ type: "pourcentage", valeur: 10 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 333,
      quantite: 1,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.prixUnitaireRemiseCentimes).toBe(300);
      expect(r.prixFinalTotalCentimes).toBe(300);
    }
  });

  it("montant fixe en centimes : retranche du total", () => {
    const r = resoudreRemise({
      code: "MOINS500",
      codePromo: promo({ type: "montant", valeur: 500 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2500,
      quantite: 2,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.prixFinalTotalCentimes).toBe(4500); // 5000 - 500
      expect(r.remiseCentimes).toBe(500);
    }
  });

  it("montant fixe superieur au total => erreur explicite", () => {
    const r = resoudreRemise({
      code: "TROP",
      codePromo: promo({ type: "montant", valeur: 5000 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2000,
      quantite: 2,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.statut).toBe(400);
      expect(r.erreur).toContain("superieure au montant total");
    }
  });

  it("montant fixe egal au total => erreur (pas de total nul)", () => {
    const r = resoudreRemise({
      code: "PILE",
      codePromo: promo({ type: "montant", valeur: 2000 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 2000,
      quantite: 1,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur).toContain("superieure au montant total");
  });

  it("total remisé < 50 centimes => erreur 400 (contrainte Stripe)", () => {
    const r = resoudreRemise({
      code: "QUASI",
      codePromo: promo({ type: "montant", valeur: 960 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    // 1000 - 960 = 40c < 50c
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.statut).toBe(400);
      expect(r.erreur).toContain("0,50 EUR");
    }
  });

  it("total remisé == 50 centimes => accepte (borne incluse)", () => {
    const r = resoudreRemise({
      code: "JUSTE",
      codePromo: promo({ type: "montant", valeur: 950 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.prixFinalTotalCentimes).toBe(50);
  });

  it("legacy prix libre : remise s'applique sur le prix saisi resolu", () => {
    // Simule le cas legacy: le resolver tarifs a renvoyé 1500c (prix libre saisi).
    const r = resoudreRemise({
      code: "PROMO10",
      codePromo: promo({ type: "pourcentage", valeur: 10 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1500, // prix legacy resolu côté serveur
      quantite: 1,
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.prixFinalTotalCentimes).toBe(1350);
  });

  it("pourcentage invalide (0 ou 101) => 400", () => {
    const r0 = resoudreRemise({
      code: "X",
      codePromo: promo({ type: "pourcentage", valeur: 0 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    expect(r0.ok).toBe(false);
    const r101 = resoudreRemise({
      code: "X",
      codePromo: promo({ type: "pourcentage", valeur: 101 }),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    expect(r101.ok).toBe(false);
  });

  it("type invalide => 400", () => {
    const r = resoudreRemise({
      code: "X",
      codePromo: { ...promo(), type: "gratuit" as unknown as "pourcentage" },
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 1000,
      quantite: 1,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur).toContain("type");
  });

  it("prix unitaire invalide => 400", () => {
    const r = resoudreRemise({
      code: "X",
      codePromo: promo(),
      evenementIdCommande: EVENEMENT_ID,
      prixUnitaireCentimes: 0,
      quantite: 1,
    });
    expect(r.ok).toBe(false);
  });
});
