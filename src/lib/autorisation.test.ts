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

  it("le MC n'a aucun accès à la GED (GED-C, décidé)", () => {
    expect(estAutorise("mc", "documents", "lecture")).toBe(false);
    expect(estAutorise("mc", "documents", "ecriture")).toBe(false);
  });

  it("le gestionnaire peut lire et éditer la GED, pas la retirer", () => {
    expect(estAutorise("gestionnaire", "documents", "lecture")).toBe(true);
    expect(estAutorise("gestionnaire", "documents", "ecriture")).toBe(true);
    expect(estAutorise("gestionnaire", "documents", "suppression")).toBe(
      false,
    );
  });

  it("l'administrateur peut retirer un document (retrait logique)", () => {
    expect(estAutorise("administrateur", "documents", "suppression")).toBe(
      true,
    );
  });
});
