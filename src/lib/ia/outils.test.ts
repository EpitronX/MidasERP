import { describe, it, expect } from "vitest";
import {
  calculerRunwayTresorerie,
  simulerUrssaf,
  analyserRemplissageEvenement,
  detecterImpayes,
} from "./outils";

describe("calculerRunwayTresorerie", () => {
  it("calcule un nombre de mois de trésorerie restants", () => {
    const resultat = calculerRunwayTresorerie({
      soldeActuel: 10000,
      sortiesMensuellesMoyennes: 2000,
      echeancesAVenir: [],
      aujourdhui: "2026-01-01",
    });
    expect(resultat.runwayMois).toBe(5);
    expect(resultat.alerteCritique).toBe(false);
  });

  it("déclenche l'alerte critique sous le seuil", () => {
    const resultat = calculerRunwayTresorerie({
      soldeActuel: 1500,
      sortiesMensuellesMoyennes: 1000,
      echeancesAVenir: [],
      aujourdhui: "2026-01-01",
    });
    expect(resultat.runwayMois).toBe(1.5);
    expect(resultat.alerteCritique).toBe(true);
  });

  it("renvoie un runway null si les sorties moyennes sont nulles", () => {
    const resultat = calculerRunwayTresorerie({
      soldeActuel: 5000,
      sortiesMensuellesMoyennes: 0,
      echeancesAVenir: [],
    });
    expect(resultat.runwayMois).toBeNull();
    expect(resultat.alerteCritique).toBe(false);
  });

  it("ne retient que les échéances comprises dans l'horizon du runway", () => {
    const resultat = calculerRunwayTresorerie({
      soldeActuel: 4000,
      sortiesMensuellesMoyennes: 2000,
      aujourdhui: "2026-01-01",
      echeancesAVenir: [
        { libelle: "Loyer", montant: 500, dateEcheance: "2026-02-01" },
        { libelle: "Assurance", montant: 300, dateEcheance: "2026-12-01" },
      ],
    });
    expect(resultat.echeancesDansRunway.map((e) => e.libelle)).toEqual([
      "Loyer",
    ]);
  });
});

describe("simulerUrssaf", () => {
  it("applique les taux par défaut documentés", () => {
    const resultat = simulerUrssaf({ montantBrut: 1000 });
    expect(resultat.montantChargesPatronales).toBe(550);
    expect(resultat.montantChargesSalariales).toBe(220);
    expect(resultat.coutTotalEmployeur).toBe(1550);
    expect(resultat.montantNetSalarie).toBe(780);
    expect(resultat.simulationIndicative).toBe(true);
  });

  it("accepte des taux personnalisés", () => {
    const resultat = simulerUrssaf({
      montantBrut: 1000,
      tauxChargesPatronales: 0.4,
      tauxChargesSalariales: 0.2,
    });
    expect(resultat.montantChargesPatronales).toBe(400);
    expect(resultat.montantChargesSalariales).toBe(200);
  });
});

describe("analyserRemplissageEvenement", () => {
  it("calcule un taux de remplissage arrondi", () => {
    const resultat = analyserRemplissageEvenement({
      evenementId: "evt-1",
      nom: "Cabaret de printemps",
      capaciteLieu: 200,
      billetsVendus: 150,
      dateEvenement: "2026-03-01",
      aujourdhui: "2026-02-01",
    });
    expect(resultat.tauxRemplissage).toBe(75);
    expect(resultat.anomalieRemplissage).toBe(false);
  });

  it("signale une anomalie si le remplissage est faible et l'événement proche", () => {
    const resultat = analyserRemplissageEvenement({
      evenementId: "evt-2",
      nom: "Cabaret surprise",
      capaciteLieu: 200,
      billetsVendus: 40,
      dateEvenement: "2026-02-05",
      aujourdhui: "2026-02-01",
    });
    expect(resultat.tauxRemplissage).toBe(20);
    expect(resultat.anomalieRemplissage).toBe(true);
  });

  it("renvoie un taux null sans capacité de lieu connue", () => {
    const resultat = analyserRemplissageEvenement({
      evenementId: "evt-3",
      nom: "Cabaret hors les murs",
      capaciteLieu: null,
      billetsVendus: 40,
      dateEvenement: "2026-02-05",
      aujourdhui: "2026-02-01",
    });
    expect(resultat.tauxRemplissage).toBeNull();
    expect(resultat.anomalieRemplissage).toBe(false);
  });
});

describe("detecterImpayes", () => {
  it("ne retient que les échéances dépassées, triées par retard décroissant", () => {
    const resultat = detecterImpayes(
      [
        { id: "1", libelle: "Facture A", montant: 100, dateEcheance: "2026-01-10" },
        { id: "2", libelle: "Facture B", montant: 200, dateEcheance: "2025-12-01" },
        { id: "3", libelle: "Facture C", montant: 50, dateEcheance: "2026-02-01" },
      ],
      "2026-01-15",
    );
    expect(resultat.impayes.map((e) => e.id)).toEqual(["2", "1"]);
    expect(resultat.montantTotalEnRetard).toBe(300);
  });

  it("renvoie une liste vide si aucune échéance n'est dépassée", () => {
    const resultat = detecterImpayes(
      [{ id: "1", libelle: "Facture A", montant: 100, dateEcheance: "2026-06-01" }],
      "2026-01-15",
    );
    expect(resultat.impayes).toEqual([]);
    expect(resultat.montantTotalEnRetard).toBe(0);
  });
});
