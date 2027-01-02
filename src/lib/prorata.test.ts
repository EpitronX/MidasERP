import { describe, expect, it } from "vitest";
import {
  calculerProrataAnnuelle,
  calculerProrataJournalier,
  calculerProrataMensuel,
  calculerProrataMulti,
  repartirMontant,
} from "./prorata";
import type { EvenementProrata, PeriodeProrata } from "./prorata";

function sommeCentimes(periode: PeriodeProrata[]): number {
  return periode.reduce((total, p) => total + Math.round(p.montant * 100), 0);
}

function sommePourcent(periode: PeriodeProrata[]): number {
  return periode.reduce((total, p) => total + Math.round(p.pourcent * 100), 0);
}

describe("validation des dates (format AAAA-MM-JJ)", () => {
  it("rejette un format de date invalide", () => {
    expect(() => calculerProrataJournalier(100, "2024-1-1", "2024-01-05")).toThrow();
  });

  it("rejette une date impossible (2024-02-30)", () => {
    expect(() => calculerProrataJournalier(100, "2024-02-30", "2024-03-05")).toThrow();
  });

  it("rejette une date impossible (2023-02-29, année non bissextile)", () => {
    expect(() => calculerProrataJournalier(100, "2023-02-29", "2023-03-05")).toThrow();
  });

  it("rejette une période vide (dateFin = dateDebut)", () => {
    expect(() => calculerProrataJournalier(100, "2024-01-05", "2024-01-05")).toThrow();
  });
});

describe("calculerProrataJournalier", () => {
  it("répartit le total sur les jours (somme des montants = total, pourcent = 100)", () => {
    const resultat = calculerProrataJournalier(100, "2024-01-01", "2024-01-04");
    // 3 jours : 1er, 2e et 3e janvier
    expect(resultat).toHaveLength(3);
    expect(resultat.map((p) => p.montant)).toEqual([33.34, 33.33, 33.33]);
    expect(resultat.map((p) => p.pourcent)).toEqual([33.34, 33.33, 33.33]);
    expect(sommeCentimes(resultat)).toBe(10000);
    expect(sommePourcent(resultat)).toBe(10000);
    expect(resultat[0]).toMatchObject({ periodeDebut: "2024-01-01", periodeFin: "2024-01-02" });
    expect(resultat[2]).toMatchObject({ periodeDebut: "2024-01-03", periodeFin: "2024-01-04" });
  });

  it("gère l'année bissextile (2024-02-28 → 2024-03-01 : 2 jours)", () => {
    const resultat = calculerProrataJournalier(10, "2024-02-28", "2024-03-01");
    expect(resultat).toHaveLength(2);
    expect(resultat.map((p) => p.montant)).toEqual([5, 5]);
    expect(sommeCentimes(resultat)).toBe(1000);
  });

  it("gère un mois court (2023-02-28 → 2023-03-01 : 1 jour)", () => {
    const resultat = calculerProrataJournalier(10, "2023-02-28", "2023-03-01");
    expect(resultat).toHaveLength(1);
    expect(resultat[0].montant).toBe(10);
    expect(resultat[0].pourcent).toBe(100);
  });

  it("montant nul : les parts sont nulles mais les pourcentages somment à 100", () => {
    const resultat = calculerProrataJournalier(0, "2024-01-01", "2024-01-04");
    expect(resultat).toHaveLength(3);
    expect(resultat.every((p) => p.montant === 0)).toBe(true);
    expect(sommePourcent(resultat)).toBe(10000);
  });

  it("les dates de référence remplacent les bornes de la période", () => {
    const resultat = calculerProrataJournalier(
      365,
      "2024-01-01",
      "2024-12-31",
      "2024-02-01",
      "2024-03-01",
    );
    // Période effective [2024-02-01, 2024-03-01) : 29 jours (2024 bissextile)
    expect(resultat).toHaveLength(29);
    expect(resultat[0].periodeDebut).toBe("2024-02-01");
    expect(resultat[resultat.length - 1].periodeFin).toBe("2024-03-01");
    expect(sommeCentimes(resultat)).toBe(36500);
  });
});

describe("calculerProrataMensuel", () => {
  it("répartit sur les mois avec extrémités partielles", () => {
    const resultat = calculerProrataMensuel(300, "2024-01-20", "2024-02-10");
    // Janvier partiel [20/01, 01/02) : 12 jours ; février partiel [01/02, 10/02) : 9 jours
    expect(resultat).toHaveLength(2);
    expect(resultat.map((p) => p.montant)).toEqual([171.43, 128.57]);
    expect(resultat.map((p) => p.pourcent)).toEqual([57.14, 42.86]);
    expect(sommeCentimes(resultat)).toBe(30000);
    expect(sommePourcent(resultat)).toBe(10000);
    // Périodes identifiées par l'unité naturelle (mois) : janvier [01/01, 01/02), février [01/02, 01/03)
    expect(resultat[0]).toMatchObject({ periodeDebut: "2024-01-01", periodeFin: "2024-02-01" });
    expect(resultat[1]).toMatchObject({ periodeDebut: "2024-02-01", periodeFin: "2024-03-01" });
  });

  it("jourFacturation remplace la date de début de la période", () => {
    const resultat = calculerProrataMensuel(100, "2024-01-01", "2024-01-31", "2024-01-15");
    expect(resultat).toHaveLength(1);
    // La période effective [2024-01-15, 2024-01-31) tombe dans l'unité naturelle janvier
    expect(resultat[0]).toMatchObject({
      periodeDebut: "2024-01-01",
      periodeFin: "2024-02-01",
      montant: 100,
      pourcent: 100,
    });
  });
});

describe("calculerProrataAnnuelle", () => {
  it("groupe par année (une année = 366 jours en 2024)", () => {
    const resultat = calculerProrataAnnuelle(731, "2024-01-01", "2025-01-01");
    expect(resultat).toHaveLength(1);
    expect(resultat[0].montant).toBe(731);
    expect(resultat[0].pourcent).toBe(100);
    expect(sommeCentimes(resultat)).toBe(73100);
  });

  it("groupe par année sur plusieurs années", () => {
    const resultat = calculerProrataAnnuelle(731, "2024-01-01", "2026-01-01");
    expect(resultat).toHaveLength(2);
    expect(resultat.map((p) => p.montant)).toEqual([366, 365]);
    expect(sommeCentimes(resultat)).toBe(73100);
    expect(sommePourcent(resultat)).toBe(10000);
  });
});

describe("calculerProrataMulti (multi-ventes)", () => {
  const evenements: EvenementProrata[] = [
    { id: "e1", montantTotal: 100, dateDebut: "2024-01-01", dateFin: "2024-01-05" },
    { id: "e2", montantTotal: 200, dateDebut: "2024-01-03", dateFin: "2024-01-08" },
  ];

  it("agrège plusieurs événements en mode journalier", () => {
    const resultat = calculerProrataMulti(evenements, "journalier");
    // Jours 1 à 7 ; e1 = 100 sur 4 jours (25/jour), e2 = 200 sur 5 jours (40/jour)
    expect(resultat).toHaveLength(7);
    expect(resultat.map((p) => p.montant)).toEqual([25, 25, 65, 65, 40, 40, 40]);
    // Pondérés par le nombre de jours (jours partagés par 2 événements => poids 2)
    expect(resultat.map((p) => p.pourcent)).toEqual([11.11, 11.11, 22.23, 22.22, 11.11, 11.11, 11.11]);
    expect(sommeCentimes(resultat)).toBe(30000);
    expect(sommePourcent(resultat)).toBe(10000);
  });

  it("agrège plusieurs événements en mode mensuel", () => {
    const resultat = calculerProrataMulti(
      [
        { id: "e1", montantTotal: 310, dateDebut: "2024-01-01", dateFin: "2024-02-01" },
        { id: "e2", montantTotal: 90, dateDebut: "2024-01-15", dateFin: "2024-02-15" },
      ],
      "mensuel",
    );
    // Janvier : e1 (31 jours) + e2 [15/01, 01/02) (17 jours) ; février : e2 [01/02, 15/02) (14 jours)
    expect(resultat).toHaveLength(2);
    expect(resultat.map((p) => p.montant)).toEqual([359.35, 40.65]);
    expect(resultat.map((p) => p.pourcent)).toEqual([77.42, 22.58]);
    expect(sommeCentimes(resultat)).toBe(40000);
    expect(sommePourcent(resultat)).toBe(10000);
    expect(resultat[0]).toMatchObject({ periodeDebut: "2024-01-01", periodeFin: "2024-02-01" });
    expect(resultat[1]).toMatchObject({ periodeDebut: "2024-02-01", periodeFin: "2024-03-01" });
  });

  it("rejette un événement avec une période vide", () => {
    expect(() =>
      calculerProrataMulti(
        [{ id: "x", montantTotal: 10, dateDebut: "2024-01-05", dateFin: "2024-01-05" }],
        "journalier",
      ),
    ).toThrow();
  });
});

describe("repartirMontant", () => {
  it("somme des parts = total (ratios qui totalisent 100)", () => {
    const parts = repartirMontant(1000, [50, 30, 20]);
    expect(parts).toEqual([500, 300, 200]);
    expect(parts.reduce((s, p) => s + p, 0)).toBe(1000);
  });

  it("renormalize quand la somme des ratios != 100", () => {
    const parts = repartirMontant(1000, [1, 1, 1]);
    expect(parts.reduce((s, p) => s + p, 0)).toBe(1000);
    expect(parts).toEqual([334, 333, 333]);
  });

  it("montant nul : toutes les parts sont nulles", () => {
    expect(repartirMontant(0, [10, 20])).toEqual([0, 0]);
  });

  it("rejette un total non entier", () => {
    expect(() => repartirMontant(10.5, [1])).toThrow();
  });

  it("rejette une liste de ratios vide", () => {
    expect(() => repartirMontant(100, [])).toThrow();
  });

  it("rejette une somme de ratios nulle", () => {
    expect(() => repartirMontant(100, [0, 0])).toThrow();
  });
});
