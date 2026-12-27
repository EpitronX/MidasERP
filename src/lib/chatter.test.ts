import { describe, expect, it } from "vitest";
import {
  estEntiteChatterValide,
  extraireIdsMentionnes,
  jetonMention,
  segmenterCorpsMessage,
} from "./chatter";

describe("estEntiteChatterValide", () => {
  it("accepte les 5 fiches métier couvertes", () => {
    expect(estEntiteChatterValide("contact")).toBe(true);
    expect(estEntiteChatterValide("paiement")).toBe(true);
  });

  it("refuse une fiche non couverte", () => {
    expect(estEntiteChatterValide("lieu")).toBe(false);
  });
});

describe("extraireIdsMentionnes", () => {
  const id1 = "11111111-1111-1111-1111-111111111111";
  const id2 = "22222222-2222-2222-2222-222222222222";

  it("extrait les ids des jetons de mention", () => {
    const corps = `Bonjour ${jetonMention(id1, "Dana")}, peux-tu vérifier avec ${jetonMention(id2, "Sacha")} ?`;
    expect(extraireIdsMentionnes(corps)).toEqual([id1, id2]);
  });

  it("ne garde chaque id qu'une fois", () => {
    const corps = `${jetonMention(id1, "Dana")} puis ${jetonMention(id1, "Dana")}`;
    expect(extraireIdsMentionnes(corps)).toEqual([id1]);
  });

  it("renvoie une liste vide sans mention", () => {
    expect(extraireIdsMentionnes("Un message sans mention.")).toEqual([]);
  });
});

describe("segmenterCorpsMessage", () => {
  it("découpe texte et mention", () => {
    const id = "11111111-1111-1111-1111-111111111111";
    const corps = `Salut ${jetonMention(id, "Dana")}, ça va ?`;

    expect(segmenterCorpsMessage(corps)).toEqual([
      { type: "texte", valeur: "Salut " },
      { type: "mention", utilisateurId: id, nomAffiche: "Dana" },
      { type: "texte", valeur: ", ça va ?" },
    ]);
  });
});
