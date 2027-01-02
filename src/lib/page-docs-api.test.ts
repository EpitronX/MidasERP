import { describe, expect, it } from "vitest";
import { pageDocumentationApi } from "./page-docs-api";

describe("page de documentation API", () => {
  it("pointe vers le document OpenAPI et charge Scalar depuis le CDN", () => {
    const html = pageDocumentationApi("/api/public/docs");
    expect(html).toContain('data-url="/api/public/docs"');
    expect(html).toContain("https://cdn.jsdelivr.net/npm/@scalar/api-reference");
    expect(html).toContain('<script id="api-reference"');
  });

  it("echappe l'URL injectee dans l'attribut", () => {
    const html = pageDocumentationApi('/docs?a="><script>alert(1)</script>');
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&quot;&gt;&lt;script&gt;");
  });
});
