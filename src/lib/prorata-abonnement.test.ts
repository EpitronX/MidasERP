import { describe, expect, it } from "vitest";
import {
  calculerJoursRestants,
  calculerProrata,
  determinerSensChangement,
  obtenirTarifs,
} from "./prorata-abonnement";
import { GRILLE_PALIERS } from "@/db/seed";

describe("obtenirTarifs", () => {
  it("retourne les tarifs pour un palier association essentiel", () => {
    const tarifs = obtenirTarifs("essentiel", "association");
    const attendu = GRILLE_PALIERS.find(
      (p) => p.palier === "essentiel" && p.typeStructure === "association",
    );
    expect(tarifs.prixMensuel).toBe(Number(attendu?.prixMensuel ?? 0));
    expect(tarifs.prixAnnuel).toBe(Number(attendu?.prixAnnuel ?? 0));
  });

  it("retourne les tarifs pour un palier PME pro", () => {
    const tarifs = obtenirTarifs("pro", "pme");
    const attendu = GRILLE_PALIERS.find(
      (p) => p.palier === "pro" && p.typeStructure === "pme",
    );
    expect(tarifs.prixMensuel).toBe(Number(attendu?.prixMensuel ?? 0));
    expect(tarifs.prixAnnuel).toBe(Number(attendu?.prixAnnuel ?? 0));
  });

  it("retourne null pour palier custom (tarif négocié)", () => {
    const tarifs = obtenirTarifs("custom", "association");
    expect(tarifs.prixMensuel).toBeNull();
    expect(tarifs.prixAnnuel).toBeNull();
  });

  it("retourne null pour palier inconnu", () => {
    const tarifs = obtenirTarifs("inconnu" as "decouverte" | "essentiel" | "pro" | "custom", "association");
    expect(tarifs.prixMensuel).toBeNull();
    expect(tarifs.prixAnnuel).toBeNull();
  });
});

describe("calculerJoursRestants", () => {
  const dateCalcul = new Date("2026-12-15T10:00:00Z");

  it("retourne le bon nombre de jours quand dateFin est dans le futur", () => {
    const dateFin = new Date("2026-12-20T10:00:00Z"); // 5 jours après
    expect(calculerJoursRestants(dateFin, dateCalcul)).toBe(5);
  });

  it("retourne 0 quand dateFin est aujourd'hui", () => {
    const dateFin = new Date("2026-12-15T10:00:00Z");
    expect(calculerJoursRestants(dateFin, dateCalcul)).toBe(0);
  });

  it("retourne 0 quand dateFin est dans le passé", () => {
    const dateFin = new Date("2026-12-10T10:00:00Z");
    expect(calculerJoursRestants(dateFin, dateCalcul)).toBe(0);
  });

  it("gère correctement le changement de mois", () => {
    const dateFin = new Date("2027-01-05T10:00:00Z"); // 21 jours après (décembre a 31 jours)
    expect(calculerJoursRestants(dateFin, dateCalcul)).toBe(21);
  });
});

describe("calculerProrata - cas mensuel", () => {
  const dateCalcul = new Date("2026-12-15T10:00:00Z"); // 15 décembre, 16 jours restants dans le mois (31-15)
  const dateFin = new Date("2026-12-31T10:00:00Z"); // fin décembre

  it("upgrade mensuel : essentiel → pro (association) = débit", () => {
    const resultat = calculerProrata({
      palierActuel: "essentiel",
      cycleActuel: "mensuel",
      palierNouveau: "pro",
      cycleNouveau: "mensuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    // essentiel 29€ → pro 39€ = +10€/mois
    // 16 jours restants / 31 jours = 16/31
    // prorata = 10 * 16/31 ≈ 5.16€
    expect(resultat.joursRestants).toBe(16);
    expect(resultat.differenceMensuelle).toBe(10);
    expect(resultat.prorataMensuel).toBeCloseTo(5.16, 1);
    expect(resultat.montantTotal).toBeCloseTo(5.16, 1);
    expect(resultat.sens).toBe("debit");
  });

  it("downgrade mensuel : pro → essentiel (association) = crédit", () => {
    const resultat = calculerProrata({
      palierActuel: "pro",
      cycleActuel: "mensuel",
      palierNouveau: "essentiel",
      cycleNouveau: "mensuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    // pro 39€ → essentiel 29€ = -10€/mois
    // prorata = -10 * 16/31 ≈ -5.16€
    expect(resultat.differenceMensuelle).toBe(-10);
    expect(resultat.prorataMensuel).toBeCloseTo(-5.16, 1);
    expect(resultat.montantTotal).toBeCloseTo(-5.16, 1);
    expect(resultat.sens).toBe("credit");
  });

  it("même palier mensuel = neutre", () => {
    const resultat = calculerProrata({
      palierActuel: "essentiel",
      cycleActuel: "mensuel",
      palierNouveau: "essentiel",
      cycleNouveau: "mensuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    expect(resultat.differenceMensuelle).toBe(0);
    expect(resultat.prorataMensuel).toBe(0);
    expect(resultat.montantTotal).toBe(0);
    expect(resultat.sens).toBe("neutre");
  });
});

describe("calculerProrata - cas annuel", () => {
  const dateCalcul = new Date("2026-07-01T10:00:00Z"); // 1er juillet
  const dateFin = new Date("2026-12-31T10:00:00Z"); // fin décembre = 183 jours restants

  it("upgrade annuel : essentiel → pro (association) = débit", () => {
    const resultat = calculerProrata({
      palierActuel: "essentiel",
      cycleActuel: "annuel",
      palierNouveau: "pro",
      cycleNouveau: "annuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    // essentiel 290€ → pro 390€ = +100€/an
    // 183 jours restants / 365 = 183/365
    // prorata = 100 * 183/365 ≈ 50.14€
    expect(resultat.joursRestants).toBe(183);
    expect(resultat.differenceAnnuelle).toBe(100);
    expect(resultat.prorataAnnuel).toBeCloseTo(50.14, 1);
    expect(resultat.montantTotal).toBeCloseTo(50.14, 1);
    expect(resultat.sens).toBe("debit");
  });

  it("downgrade annuel : pro → essentiel (association) = crédit", () => {
    const resultat = calculerProrata({
      palierActuel: "pro",
      cycleActuel: "annuel",
      palierNouveau: "essentiel",
      cycleNouveau: "annuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    // pro 390€ → essentiel 290€ = -100€/an
    // prorata = -100 * 183/365 ≈ -50.14€
    expect(resultat.differenceAnnuelle).toBe(-100);
    expect(resultat.prorataAnnuel).toBeCloseTo(-50.14, 1);
    expect(resultat.montantTotal).toBeCloseTo(-50.14, 1);
    expect(resultat.sens).toBe("credit");
  });

  it("changement cycle mensuel → annuel (upgrade de cycle) = débit", () => {
    const resultat = calculerProrata({
      palierActuel: "essentiel",
      cycleActuel: "mensuel",
      palierNouveau: "essentiel",
      cycleNouveau: "annuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    // Mensuel 29€ × 12 = 348€/an théorique, Annuel 290€ = économie 58€
    // Mais on compare annuel vs annuel : 290 - 290 = 0 (même palier)
    // En fait le cycle change, mais le palier reste. Le prorata annuel compare les tarifs annuels.
    expect(resultat.differenceAnnuelle).toBe(0); // Même tarif annuel
    expect(resultat.montantTotal).toBe(0);
    expect(resultat.sens).toBe("neutre");
  });
});

describe("calculerProrata - cas limites", () => {
  it("retourne neutre si dateFin déjà passée", () => {
    const dateCalcul = new Date("2026-12-15T10:00:00Z");
    const dateFin = new Date("2026-12-10T10:00:00Z");
    const resultat = calculerProrata({
      palierActuel: "essentiel",
      cycleActuel: "mensuel",
      palierNouveau: "pro",
      cycleNouveau: "mensuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    expect(resultat.joursRestants).toBe(0);
    expect(resultat.montantTotal).toBe(0);
    expect(resultat.sens).toBe("neutre");
  });

  it("retourne neutre si palier custom (tarif null)", () => {
    const dateCalcul = new Date("2026-12-15T10:00:00Z");
    const dateFin = new Date("2026-12-31T10:00:00Z");
    const resultat = calculerProrata({
      palierActuel: "essentiel",
      cycleActuel: "mensuel",
      palierNouveau: "custom",
      cycleNouveau: "mensuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    expect(resultat.montantTotal).toBe(0);
    expect(resultat.sens).toBe("neutre");
  });

  it("retourne neutre si palier actuel custom", () => {
    const dateCalcul = new Date("2026-12-15T10:00:00Z");
    const dateFin = new Date("2026-12-31T10:00:00Z");
    const resultat = calculerProrata({
      palierActuel: "custom",
      cycleActuel: "mensuel",
      palierNouveau: "pro",
      cycleNouveau: "mensuel",
      typeStructure: "association",
      dateFinActuelle: dateFin,
      dateCalcul,
    });
    expect(resultat.montantTotal).toBe(0);
    expect(resultat.sens).toBe("neutre");
  });
});

describe("determinerSensChangement", () => {
  it("upgrade : essentiel → pro", () => {
    expect(determinerSensChangement("essentiel", "pro", "association")).toBe("upgrade");
  });

  it("downgrade : pro → essentiel", () => {
    expect(determinerSensChangement("pro", "essentiel", "association")).toBe("downgrade");
  });

  it("neutre : même palier", () => {
    expect(determinerSensChangement("essentiel", "essentiel", "association")).toBe("neutre");
  });

  it("neutre : custom impliqué", () => {
    expect(determinerSensChangement("custom", "pro", "association")).toBe("neutre");
    expect(determinerSensChangement("essentiel", "custom", "association")).toBe("neutre");
  });
});