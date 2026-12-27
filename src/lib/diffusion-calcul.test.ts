import { describe, expect, it } from "vitest";
import { calculerAvancementDiffusion } from "./diffusion-calcul";

describe("calculerAvancementDiffusion", () => {
  it("etat a_commencer quand rien n'est fait", () => {
    const r = calculerAvancementDiffusion(
      [
        { obligatoire: true, statut: "a_faire" },
        { obligatoire: true, statut: "a_faire" },
      ],
      "2027-02-01",
      "2027-01-01",
    );
    expect(r.faites).toBe(0);
    expect(r.totales).toBe(2);
    expect(r.avancement).toBe("0/2");
    expect(r.etat).toBe("a_commencer");
    expect(r.enRetard).toBe(false);
  });

  it("ignore les plateformes optionnelles dans le total", () => {
    const r = calculerAvancementDiffusion(
      [
        { obligatoire: true, statut: "fait" },
        { obligatoire: false, statut: "a_faire" },
      ],
      "2027-02-01",
      "2027-01-01",
    );
    expect(r.totales).toBe(1);
    expect(r.restantes).toBe(0);
    expect(r.etat).toBe("complete");
  });

  it("etat en_retard quand l'echeance (J-14) est depassee et qu'il reste des plateformes", () => {
    // Événement le 2027-01-10 : échéance le 2026-12-27. Aujourd'hui le
    // 2026-12-29 : échéance dépassée de 2 jours.
    const r = calculerAvancementDiffusion(
      [{ obligatoire: true, statut: "a_faire" }],
      "2027-01-10",
      "2026-12-29",
    );
    expect(r.echeance).toBe("2026-12-27");
    expect(r.jRestants).toBe(-2);
    expect(r.enRetard).toBe(true);
    expect(r.etat).toBe("en_retard");
  });

  it("etat en_cours entre le debut et l'echeance", () => {
    const r = calculerAvancementDiffusion(
      [
        { obligatoire: true, statut: "fait" },
        { obligatoire: true, statut: "a_faire" },
      ],
      "2027-02-01",
      "2027-01-01",
    );
    expect(r.jRestants).toBeGreaterThan(0);
    expect(r.etat).toBe("en_cours");
    expect(r.pourcentage).toBe(50);
  });

  it("sans plateforme obligatoire, l'avancement est complet (0/0)", () => {
    const r = calculerAvancementDiffusion([], "2027-02-01", "2027-01-01");
    expect(r.avancement).toBe("0/0");
    expect(r.etat).toBe("complete");
    expect(r.pourcentage).toBe(0);
  });
});
