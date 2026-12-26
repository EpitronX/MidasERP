import { describe, expect, it } from "vitest";
import { rendreTexteRiche, urlPhotoValide } from "./texte-riche";

describe("rendreTexteRiche", () => {
  it("échappe le HTML brut (pas d'injection possible)", () => {
    expect(rendreTexteRiche("<script>alert(1)</script>")).toBe(
      "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>",
    );
  });

  it("transforme le gras et l'italique", () => {
    expect(rendreTexteRiche("**gras** et *italique*")).toBe(
      "<p><strong>gras</strong> et <em>italique</em></p>",
    );
  });

  it("sépare les paragraphes sur ligne vide", () => {
    expect(rendreTexteRiche("Un\n\nDeux")).toBe("<p>Un</p>\n<p>Deux</p>");
  });

  it("transforme une liste à puces", () => {
    expect(rendreTexteRiche("- Un\n- Deux")).toBe("<ul><li>Un</li><li>Deux</li></ul>");
  });
});

describe("urlPhotoValide", () => {
  it("accepte http(s)", () => {
    expect(urlPhotoValide("https://exemple.fr/photo.jpg")).toBe(true);
  });

  it("accepte un fichier uploadé", () => {
    expect(urlPhotoValide("/uploads/abc-123.jpg")).toBe(true);
  });

  it("refuse une traversée de chemin sur /uploads", () => {
    expect(urlPhotoValide("/uploads/../../etc/passwd")).toBe(false);
  });

  it("refuse javascript: et les URLs invalides", () => {
    expect(urlPhotoValide("javascript:alert(1)")).toBe(false);
    expect(urlPhotoValide("pas une url")).toBe(false);
  });
});
