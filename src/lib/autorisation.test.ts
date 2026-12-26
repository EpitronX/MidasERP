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

  it("le gestionnaire peut piloter les questionnaires (voir réponses/stats)", () => {
    expect(estAutorise("gestionnaire", "questionnaires", "pilotage")).toBe(true);
  });

  it("le MC peut construire des questionnaires mais pas les piloter", () => {
    expect(estAutorise("mc", "questionnaires", "ecriture")).toBe(true);
    expect(estAutorise("mc", "questionnaires", "pilotage")).toBe(false);
  });

  it("seul l'administrateur peut supprimer un questionnaire", () => {
    expect(estAutorise("administrateur", "questionnaires", "suppression")).toBe(
      true,
    );
    expect(estAutorise("gestionnaire", "questionnaires", "suppression")).toBe(
      false,
    );
  });
});
