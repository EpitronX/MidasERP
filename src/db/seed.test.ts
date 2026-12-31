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
    it("contient 8 paliers (4 paliers × 2 types de structure)", () => {
      expect(GRILLE_PALIERS).toHaveLength(8);
    });

    it("couvre tous les paliers : decouverte, essentiel, pro, custom", () => {
      const paliers = [...new Set(GRILLE_PALIERS.map((p) => p.palier))].sort();
      expect(paliers).toEqual(["custom", "decouverte", "essentiel", "pro"]);
    });

    it("couvre les deux types de structure : association, pme", () => {
      const types = [...new Set(GRILLE_PALIERS.map((p) => p.typeStructure))].sort();
      expect(types).toEqual(["association", "pme"]);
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

    it("n'a pas de doublons sur la clé naturelle (palier, typeStructure)", () => {
      const cles = GRILLE_PALIERS.map((p) => `${p.palier}|${p.typeStructure}`);
      const uniques = [...new Set(cles)];
      expect(uniques).toHaveLength(cles.length);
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