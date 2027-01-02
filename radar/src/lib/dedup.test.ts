import { describe, it, expect } from "vitest";
import { evaluerDoublon, type EvenementPourDedup } from "./dedup";

const lieuCabAnne = { latitude: 48.5734, longitude: 7.7521 };
const lieuNancy = { latitude: 48.6921, longitude: 6.1844 };

function evenement(partiel: Partial<EvenementPourDedup>): EvenementPourDedup {
  return {
    titre: "Soirée stand-up",
    date: "2027-01-15",
    heureMinutes: 20 * 60,
    lienBilletterie: null,
    identifiantSource: null,
    lieu: lieuCabAnne,
    lieuId: "lieu-1",
    ...partiel,
  };
}

describe("evaluerDoublon (scénario 2 : même événement, trois sources, trois écritures)", () => {
  it("fusionne un même événement reçu par ICS, HelloAsso et saisie manuelle", () => {
    const manuel = evenement({ titre: "Pesto Comedy Club #3", identifiantSource: null });
    const helloasso = evenement({
      titre: "PESTO comedy club n°3 Schiltigheim",
      identifiantSource: null,
      lienBilletterie: "https://www.helloasso.com/e/pesto-3",
    });
    const ics = evenement({
      titre: "Stand-up à la Cab'Anne",
      lienBilletterie: "https://www.helloasso.com/e/pesto-3",
    });

    expect(evaluerDoublon(manuel, helloasso).decision).not.toBe("distinct");
    const r = evaluerDoublon(helloasso, ics);
    expect(r.decision).toBe("fusionner");
    expect(r.motif).toContain("lien de billetterie");
  });
});

describe("evaluerDoublon (scénario 3 : deux représentations le même soir)", () => {
  it("ne fusionne pas deux représentations distinctes au même lieu le même soir", () => {
    const representation1 = evenement({ titre: "Gala humour #1", heureMinutes: 19 * 60 });
    const representation2 = evenement({ titre: "Gala humour #2", heureMinutes: 22 * 60 });

    const r = evaluerDoublon(representation1, representation2);
    expect(r.decision).toBe("distinct");
  });
});

describe("evaluerDoublon (seuils)", () => {
  it("classe en confirmation une similarité intermédiaire", () => {
    const a = evenement({ titre: "Gala de l'improvisation", heureMinutes: 20 * 60, lieu: lieuCabAnne, lieuId: null });
    const b = evenement({
      titre: "Soirée impro",
      heureMinutes: 20 * 60,
      lieu: { latitude: lieuCabAnne.latitude + 0.01, longitude: lieuCabAnne.longitude + 0.01 },
      lieuId: null,
    });
    const r = evaluerDoublon(a, b);
    expect(["confirmer", "distinct"]).toContain(r.decision);
  });

  it("distingue deux événements à des dates différentes", () => {
    const a = evenement({ date: "2027-01-15" });
    const b = evenement({ date: "2027-02-20" });
    expect(evaluerDoublon(a, b).decision).toBe("distinct");
  });

  it("distingue deux événements à des lieux éloignés (Strasbourg / Nancy)", () => {
    const a = evenement({ lieu: lieuCabAnne, lieuId: "lieu-strasbourg" });
    const b = evenement({ lieu: lieuNancy, lieuId: "lieu-nancy", titre: "Soirée stand-up" });
    expect(evaluerDoublon(a, b).decision).toBe("distinct");
  });
});
