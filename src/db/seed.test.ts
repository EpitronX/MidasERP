import { describe, it, expect } from "vitest";
import {
  GRILLE_PALIERS,
  COMPTE_BREVO_ESSENTIEL_NOM,
  COMPTE_BREVO_ESSENTIEL_PLAFOND,
  PLAFOND_ENVOIS_ESSENTIEL,
  PLAFOND_CONTACTS_ESSENTIEL,
  construirePayloadCompteBrevoEssentiel,
  construirePayloadMiseAJourEssentiel,
  filtrerPaliersManquants,
} from "./seed";

describe("seed — fonctions pures", () => {
  describe("GRILLE_PALIERS", () => {
    it("contient 20 paliers (4 paliers × 5 types de structure)", () => {
      expect(GRILLE_PALIERS).toHaveLength(20);
    });

    it("couvre tous les paliers : decouverte, essentiel, pro, custom", () => {
      const paliers = [...new Set(GRILLE_PALIERS.map((p) => p.palier))].sort();
      expect(paliers).toEqual(["custom", "decouverte", "essentiel", "pro"]);
    });

    it("couvre les cinq types de structure : association, pme, tiers_lieu, auto_entrepreneur, comedy_clubs", () => {
      const types = [...new Set(GRILLE_PALIERS.map((p) => p.typeStructure))].sort();
      expect(types).toEqual(["association", "auto_entrepreneur", "comedy_clubs", "pme", "tiers_lieu"]);
    });

    it("a des prix cohérents : annuel = mensuel × 10 (sauf custom ; decouverte = 0)", () => {
      for (const p of GRILLE_PALIERS) {
        if (p.palier === "custom") {
          expect(p.prixMensuel).toBeNull();
          expect(p.prixAnnuel).toBeNull();
        } else if (p.palier === "decouverte") {
          expect(p.prixMensuel).toBe("0");
          expect(p.prixAnnuel).toBe("0");
        } else {
          expect(Number(p.prixAnnuel!)).toBe(Number(p.prixMensuel!) * 10);
        }
      }
    });

    it("a des plafonds SAV cohérents (croissants decouverte < essentiel < pro ; custom = null)", () => {
      for (const p of GRILLE_PALIERS) {
        if (p.palier === "custom") {
          expect(p.plafondTicketsSavParMois).toBeNull();
        } else if (p.palier === "decouverte") {
          expect(p.plafondTicketsSavParMois).toBeGreaterThan(0);
        } else if (p.palier === "essentiel") {
          expect(p.plafondTicketsSavParMois).toBeGreaterThan(0);
        } else if (p.palier === "pro") {
          expect(p.plafondTicketsSavParMois).toBeGreaterThan(0);
        }
      }
      // Vérifie l'ordre croissant pour chaque segment
      const segments = [...new Set(GRILLE_PALIERS.map((p) => p.typeStructure))];
      for (const segment of segments) {
        const decouverte = GRILLE_PALIERS.find((p) => p.palier === "decouverte" && p.typeStructure === segment)!.plafondTicketsSavParMois!;
        const essentiel = GRILLE_PALIERS.find((p) => p.palier === "essentiel" && p.typeStructure === segment)!.plafondTicketsSavParMois!;
        const pro = GRILLE_PALIERS.find((p) => p.palier === "pro" && p.typeStructure === segment)!.plafondTicketsSavParMois!;
        expect(decouverte).toBeLessThan(essentiel);
        expect(essentiel).toBeLessThan(pro);
      }
    });

    it("n'a pas de doublons sur la clé naturelle (palier, typeStructure)", () => {
      const cles = GRILLE_PALIERS.map((p) => `${p.palier}|${p.typeStructure}`);
      const uniques = [...new Set(cles)];
      expect(uniques).toHaveLength(cles.length);
    });

    it("marque les valeurs provisoires pour les 3 nouveaux segments (tiers_lieu, auto_entrepreneur, comedy_clubs)", () => {
      // Les 3 nouveaux segments reprennent la grille "association" — à valider opérateur
      const nouveauxSegments = ["tiers_lieu", "auto_entrepreneur", "comedy_clubs"] as const;
      for (const segment of nouveauxSegments) {
        const associationEssentiel = GRILLE_PALIERS.find((p) => p.palier === "essentiel" && p.typeStructure === "association")!;
        const segmentEssentiel = GRILLE_PALIERS.find((p) => p.palier === "essentiel" && p.typeStructure === segment)!;
        expect(segmentEssentiel.prixMensuel).toBe(associationEssentiel.prixMensuel);
        expect(segmentEssentiel.prixAnnuel).toBe(associationEssentiel.prixAnnuel);
        expect(segmentEssentiel.plafondTicketsSavParMois).toBe(associationEssentiel.plafondTicketsSavParMois);
      }
    });
  });

  describe("construirePayloadCompteBrevoEssentiel", () => {
    it("retourne le payload attendu avec nom et plafond constants", () => {
      const payload = construirePayloadCompteBrevoEssentiel();
      expect(payload).toEqual({
        nom: COMPTE_BREVO_ESSENTIEL_NOM,
        plafondEnvoisParJour: COMPTE_BREVO_ESSENTIEL_PLAFOND,
      });
    });

    it("est idempotent : plusieurs appels retournent le même objet", () => {
      const a = construirePayloadCompteBrevoEssentiel();
      const b = construirePayloadCompteBrevoEssentiel();
      expect(a).toEqual(b);
      expect(a).not.toBe(b); // nouvelle instance à chaque appel
    });
  });

  describe("construirePayloadMiseAJourEssentiel", () => {
    it("retourne le payload de mise à jour avec les constantes attendues", () => {
      const compteBrevoId = "550e8400-e29b-41d4-a716-446655440000";
      const payload = construirePayloadMiseAJourEssentiel(compteBrevoId);
      expect(payload).toEqual({
        compteBrevoId,
        plafondEnvoisEmailParJour: PLAFOND_ENVOIS_ESSENTIEL,
        plafondContactsEmail: PLAFOND_CONTACTS_ESSENTIEL,
      });
    });

    it("utilise le compteBrevoId passé en paramètre", () => {
      const id1 = "11111111-1111-1111-1111-111111111111";
      const id2 = "22222222-2222-2222-2222-222222222222";
      expect(construirePayloadMiseAJourEssentiel(id1).compteBrevoId).toBe(id1);
      expect(construirePayloadMiseAJourEssentiel(id2).compteBrevoId).toBe(id2);
    });
  });

  describe("filtrerPaliersManquants", () => {
    const paliersExistantsVides: Array<{ palier: string; typeStructure: string }> = [];

    it("retourne toute la grille si aucun palier n'existe", () => {
      const resultat = filtrerPaliersManquants(paliersExistantsVides, GRILLE_PALIERS);
      expect(resultat).toHaveLength(GRILLE_PALIERS.length);
      expect(resultat).toEqual(GRILLE_PALIERS);
    });

    it("retourne un tableau vide si tous les paliers existent déjà", () => {
      const existants = GRILLE_PALIERS.map((p) => ({
        palier: p.palier,
        typeStructure: p.typeStructure,
      }));
      const resultat = filtrerPaliersManquants(existants, GRILLE_PALIERS);
      expect(resultat).toHaveLength(0);
    });

    it("filtre correctement les paliers déjà présents", () => {
      const existants = [
        { palier: "essentiel", typeStructure: "association" },
        { palier: "pro", typeStructure: "pme" },
      ];
      const resultat = filtrerPaliersManquants(existants, GRILLE_PALIERS);
      expect(resultat).toHaveLength(GRILLE_PALIERS.length - 2);
      const clesResultat = resultat.map((p) => `${p.palier}|${p.typeStructure}`);
      expect(clesResultat).not.toContain("essentiel|association");
      expect(clesResultat).not.toContain("pro|pme");
    });

    it("ignore les paliers existants qui ne sont pas dans la grille", () => {
      const existants = [
        { palier: "essentiel", typeStructure: "association" },
        { palier: "inexistant", typeStructure: "autre" }, // pas dans la grille
      ];
      const resultat = filtrerPaliersManquants(existants, GRILLE_PALIERS);
      expect(resultat).toHaveLength(GRILLE_PALIERS.length - 1);
    });

    it("gère un tableau existants vide", () => {
      const resultat = filtrerPaliersManquants([], GRILLE_PALIERS);
      expect(resultat).toHaveLength(GRILLE_PALIERS.length);
    });

    it("ne modifie pas le tableau grille d'origine", () => {
      const existants = [{ palier: "essentiel", typeStructure: "association" }];
      const grilleOriginale = [...GRILLE_PALIERS];
      filtrerPaliersManquants(existants, GRILLE_PALIERS);
      expect(GRILLE_PALIERS).toEqual(grilleOriginale);
    });
  });

  describe("Constantes exportées", () => {
    it("COMPTE_BREVO_ESSENTIEL_NOM a la valeur attendue", () => {
      expect(COMPTE_BREVO_ESSENTIEL_NOM).toBe("Mutualisé Essentiel (Brevo gratuit)");
    });

    it("COMPTE_BREVO_ESSENTIEL_PLAFOND est 300 (offre gratuite Brevo)", () => {
      expect(COMPTE_BREVO_ESSENTIEL_PLAFOND).toBe(300);
    });

    it("PLAFOND_ENVOIS_ESSENTIEL est 20 (plafond par client Essentiel)", () => {
      expect(PLAFOND_ENVOIS_ESSENTIEL).toBe(20);
    });

    it("PLAFOND_CONTACTS_ESSENTIEL est 150 (contacts max par client Essentiel)", () => {
      expect(PLAFOND_CONTACTS_ESSENTIEL).toBe(150);
    });
  });
});