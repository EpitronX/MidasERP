import { describe, it, expect } from "vitest";
import { estAutorise } from "./autorisation";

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

  it("l'éditeur (équipe MIDAS) peut lire, écrire et supprimer les erreurs", () => {
    expect(estAutorise("editeur", "erreursApplication", "lecture")).toBe(true);
    expect(estAutorise("editeur", "erreursApplication", "ecriture")).toBe(true);
    expect(estAutorise("editeur", "erreursApplication", "suppression")).toBe(
      true,
    );
  });

  it("tous les rôles clients peuvent signaler une erreur, aucun ne peut les consulter", () => {
    for (const role of [
      "administrateur",
      "gestionnaire",
      "mc",
      "artiste",
    ] as const) {
      expect(estAutorise(role, "erreursApplication", "ecriture")).toBe(true);
      expect(estAutorise(role, "erreursApplication", "lecture")).toBe(false);
    }
  });
});
