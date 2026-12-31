import { describe, expect, it } from "vitest";
import {
  construireJeuDemo,
  dateIsoDansJours,
  motDePasseDemoValide,
  PROFILS_DEMO,
  seedDemoRefuse,
} from "./donnees-demo";

describe("donnees de demonstration", () => {
  it("declare un profil par role applicatif hors editeur, avec des e-mails uniques", () => {
    const roles = PROFILS_DEMO.map((profil) => profil.role);
    expect(roles).toEqual(["administrateur", "gestionnaire", "mc", "artiste", "pilotage"]);
    const emails = new Set(PROFILS_DEMO.map((profil) => profil.email));
    expect(emails.size).toBe(PROFILS_DEMO.length);
  });

  it("calcule une date ISO decalee sans dependre du fuseau", () => {
    const reference = new Date("2026-12-27T12:00:00.000Z");
    expect(dateIsoDansJours(reference, 0)).toBe("2026-12-27");
    expect(dateIsoDansJours(reference, 30)).toBe("2027-01-26");
  });

  it("construit un jeu de donnees coherent a partir d'une date de reference", () => {
    const jeu = construireJeuDemo(new Date("2026-12-27T12:00:00.000Z"));
    expect(jeu.evenement.date).toBe("2027-01-26");
    expect(jeu.cotisation.annee).toBe(2026);
    expect(jeu.adherent.dateAdhesion).toBe("2026-12-27");
    expect(jeu.contact.accepteEmails).toBe(true);
    expect(jeu.mouvement.sens).toBe("entree");
  });

  it("exige un mot de passe de demonstration d'au moins 12 caracteres", () => {
    expect(motDePasseDemoValide("mot-de-passe-valide-123")).toBe(true);
    expect(motDePasseDemoValide("court")).toBe(false);
  });

  it("refuse le seed en production sauf autorisation explicite (DEMO_AUTORISER_PRODUCTION=true)", () => {
    expect(seedDemoRefuse({})).toBe(false);
    expect(seedDemoRefuse({ NODE_ENV: "development" })).toBe(false);
    expect(seedDemoRefuse({ NODE_ENV: "production" })).toBe(true);
    // Ancienne valeur "oui" n'est plus acceptée ; seule "true" autorise
    expect(seedDemoRefuse({ NODE_ENV: "production", DEMO_AUTORISER_PRODUCTION: "oui" })).toBe(
      true,
    );
    expect(seedDemoRefuse({ NODE_ENV: "production", DEMO_AUTORISER_PRODUCTION: "true" })).toBe(
      false,
    );
  });
});
