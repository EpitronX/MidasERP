import { describe, it, expect } from "vitest";
import { genererLivreRecettes, genererLivreRecettesCsv } from "./livre-recettes";

const mouvement = (
  id: string,
  date: string,
  sens: string,
  montant: string,
  poste = "Vente",
) => ({ id, date, poste, sens, montant, justificatif: null });

describe("genererLivreRecettes", () => {
  it("ne retient que les entrées, triées par date, avec un cumul courant", () => {
    const resultat = genererLivreRecettes(
      [
        mouvement("1", "2026-03-01", "entree", "100"),
        mouvement("2", "2026-01-15", "sortie", "50"),
        mouvement("3", "2026-02-01", "entree", "200"),
      ],
      2026,
    );
    expect(resultat.lignes).toHaveLength(2);
    expect(resultat.lignes[0].date).toBe("2026-02-01");
    expect(resultat.lignes[0].cumulAnnuel).toBe("200.00");
    expect(resultat.lignes[1].cumulAnnuel).toBe("300.00");
    expect(resultat.totalAnnuel).toBe("300.00");
  });

  it("exclut les mouvements d'une autre année civile", () => {
    const resultat = genererLivreRecettes(
      [mouvement("1", "2025-12-31", "entree", "100")],
      2026,
    );
    expect(resultat.lignes).toHaveLength(0);
    expect(resultat.totalAnnuel).toBe("0.00");
  });
});

describe("genererLivreRecettesCsv", () => {
  it("produit un en-tête et une ligne par recette", () => {
    const resultat = genererLivreRecettes(
      [mouvement("1", "2026-01-01", "entree", "100")],
      2026,
    );
    const csv = genererLivreRecettesCsv(resultat);
    expect(csv).toContain("Date;Origine;Montant;Justificatif;Cumul annuel");
    expect(csv).toContain("2026-01-01;Vente;100.00;;100.00");
  });
});
