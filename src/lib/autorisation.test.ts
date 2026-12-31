import { describe, it, expect } from "vitest";
import { estAutorise, estAutoriseParScope } from "./autorisation";

describe("droits par rôle", () => {
  it("l'administrateur peut tout faire sur évènements", () => {
    expect(estAutorise("administrateur", "evenements", "lecture")).toBe(true);
    expect(estAutorise("administrateur", "evenements", "ecriture")).toBe(true);
    expect(estAutorise("administrateur", "evenements", "suppression")).toBe(
      true,
    );
  });

  it("le gestionnaire peut lire et éditer, pas supprimer", () => {
    expect(estAutorise("gestionnaire", "evenements", "lecture")).toBe(true);
    expect(estAutorise("gestionnaire", "evenements", "ecriture")).toBe(true);
    expect(estAutorise("gestionnaire", "evenements", "suppression")).toBe(
      false,
    );
  });

  it("le MC ne peut que lire les évènements", () => {
    expect(estAutorise("mc", "evenements", "lecture")).toBe(true);
    expect(estAutorise("mc", "evenements", "ecriture")).toBe(false);
  });

  it("le MC n'a aucun droit sur artistes et contacts (données sensibles)", () => {
    expect(estAutorise("mc", "artistes", "lecture")).toBe(false);
    expect(estAutorise("mc", "contacts", "lecture")).toBe(false);
  });

  it("un rôle sans entrée pour une table n'a aucun droit", () => {
    expect(estAutorise("artiste", "evenements", "ecriture")).toBe(false);
  });

  it("une table inconnue ne donne aucun droit", () => {
    expect(estAutorise("administrateur", "table-inexistante", "lecture")).toBe(
      false,
    );
  });

  it("seul l'administrateur modère le store de modules", () => {
    expect(estAutorise("administrateur", "modules", "ecriture")).toBe(true);
    expect(estAutorise("gestionnaire", "modules", "lecture")).toBe(false);
  });

  it("diffusion : permissions calquées sur evenements", () => {
    // Administrateur : lecture, écriture, suppression
    expect(estAutorise("administrateur", "diffusion", "lecture")).toBe(true);
    expect(estAutorise("administrateur", "diffusion", "ecriture")).toBe(true);
    expect(estAutorise("administrateur", "diffusion", "suppression")).toBe(true);

    // Gestionnaire : lecture, écriture
    expect(estAutorise("gestionnaire", "diffusion", "lecture")).toBe(true);
    expect(estAutorise("gestionnaire", "diffusion", "ecriture")).toBe(true);
    expect(estAutorise("gestionnaire", "diffusion", "suppression")).toBe(false);

    // MC : lecture seule
    expect(estAutorise("mc", "diffusion", "lecture")).toBe(true);
    expect(estAutorise("mc", "diffusion", "ecriture")).toBe(false);
    expect(estAutorise("mc", "diffusion", "suppression")).toBe(false);

    // Pilotage : lecture seule
    expect(estAutorise("pilotage", "diffusion", "lecture")).toBe(true);
    expect(estAutorise("pilotage", "diffusion", "ecriture")).toBe(false);
    expect(estAutorise("pilotage", "diffusion", "suppression")).toBe(false);

    // Artiste et éditeur : aucun droit (deny-by-default)
    expect(estAutorise("artiste", "diffusion", "lecture")).toBe(false);
    expect(estAutorise("artiste", "diffusion", "ecriture")).toBe(false);
    expect(estAutorise("editeur", "diffusion", "lecture")).toBe(false);
    expect(estAutorise("editeur", "diffusion", "ecriture")).toBe(false);
  });

  it("tous les rôles internes peuvent écrire une demande d'amélioration", () => {
    expect(estAutorise("mc", "demandesAmelioration", "ecriture")).toBe(true);
    expect(estAutorise("artiste", "demandesAmelioration", "ecriture")).toBe(true);
  });

  it("seul l'éditeur lit les demandes d'amélioration", () => {
    expect(estAutorise("editeur", "demandesAmelioration", "lecture")).toBe(true);
    expect(estAutorise("administrateur", "demandesAmelioration", "lecture")).toBe(
      false,
    );
  });
});

describe("droits par scope (API publique)", () => {
  it("un scope présent dans le jeton autorise l'action correspondante", () => {
    expect(estAutoriseParScope(["evenements:lecture"], "evenements", "lecture")).toBe(
      true,
    );
  });

  it("un scope absent du jeton refuse l'action", () => {
    expect(estAutoriseParScope(["evenements:lecture"], "evenements", "ecriture")).toBe(
      false,
    );
  });

  it("un scope sur une autre table n'autorise rien ici", () => {
    expect(estAutoriseParScope(["billets:lecture"], "evenements", "lecture")).toBe(
      false,
    );
  });
});