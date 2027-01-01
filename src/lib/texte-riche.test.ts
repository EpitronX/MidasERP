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

  it("échappe aussi les guillemets, apostrophes et ampersands", () => {
    expect(rendreTexteRiche(`"O'Hara" & <co>`)).toBe(
      "<p>&quot;O&#39;Hara&quot; &amp; &lt;co&gt;</p>",
    );
  });

  it("gère les retours ligne simples en <br /> dans un même paragraphe", () => {
    expect(rendreTexteRiche("ligne 1\nligne 2")).toBe("<p>ligne 1<br />ligne 2</p>");
  });

  it("applique le formatage inline à l'intérieur des items de liste", () => {
    expect(rendreTexteRiche("- **gras**\n- *italique*")).toBe(
      "<ul><li><strong>gras</strong></li><li><em>italique</em></li></ul>",
    );
  });

  it("ne transforme pas en liste un paragraphe mixte (une ligne sans tiret)", () => {
    expect(rendreTexteRiche("- Un\nDeux")).toBe("<p>- Un<br />Deux</p>");
  });

  it("retourne un paragraphe vide pour une entrée vide/blanche", () => {
    expect(rendreTexteRiche("")).toBe("<p></p>");
    expect(rendreTexteRiche("   \n\n  ")).toBe("<p></p>");
  });
});

describe("urlPhotoValide", () => {
  it("accepte http(s)", () => {
    expect(urlPhotoValide("https://exemple.fr/photo.jpg")).toBe(true);
    expect(urlPhotoValide("http://exemple.fr/photo.jpg")).toBe(true);
  });

  it("accepte un fichier uploadé (extensions autorisées)", () => {
    expect(urlPhotoValide("/uploads/abc-123.jpg")).toBe(true);
    expect(urlPhotoValide("/uploads/abc-123.png")).toBe(true);
    expect(urlPhotoValide("/uploads/abc-123.webp")).toBe(true);
    expect(urlPhotoValide("/uploads/abc-123.gif")).toBe(true);
  });

  it("refuse une traversée de chemin sur /uploads", () => {
    expect(urlPhotoValide("/uploads/../../etc/passwd")).toBe(false);
    expect(urlPhotoValide("/uploads/../secret.jpg")).toBe(false);
  });

  it("refuse les extensions/chemins upload non conformes", () => {
    expect(urlPhotoValide("/uploads/abc-123.svg")).toBe(false);
    expect(urlPhotoValide("/uploads/abc 123.jpg")).toBe(false);
    expect(urlPhotoValide("/uploads/.jpg")).toBe(false);
  });

  it("refuse javascript:, data: et les URLs invalides/vides", () => {
    expect(urlPhotoValide("javascript:alert(1)")).toBe(false);
    expect(urlPhotoValide("data:text/html,<h1>x</h1>")).toBe(false);
    expect(urlPhotoValide("ftp://exemple.fr/photo.jpg")).toBe(false);
    expect(urlPhotoValide("pas une url")).toBe(false);
    expect(urlPhotoValide("")).toBe(false);
  });
});
