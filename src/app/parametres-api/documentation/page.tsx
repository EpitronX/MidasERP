"use client";

import Script from "next/script";
import { useEffect } from "react";

// Documentation interactive de l'API publique (OpenAPI 3.1, voir
// /api/public/docs). Swagger UI chargé depuis son CDN officiel plutôt
// qu'ajouté comme dépendance npm : c'est un outil autonome (JS + CSS),
// jamais mêlé au bundle applicatif.
const VERSION_SWAGGER_UI = "5.17.14";

declare global {
  interface Window {
    SwaggerUIBundle?: (options: Record<string, unknown>) => void;
  }
}

export default function DocumentationApiPage() {
  useEffect(() => {
    const essayerInitialiser = () => {
      if (window.SwaggerUIBundle) {
        window.SwaggerUIBundle({
          url: "/api/public/docs",
          dom_id: "#swagger-ui",
        });
        return true;
      }
      return false;
    };

    if (essayerInitialiser()) return;
    const intervalle = setInterval(() => {
      if (essayerInitialiser()) clearInterval(intervalle);
    }, 100);
    return () => clearInterval(intervalle);
  }, []);

  return (
    <main>
      <h1>Documentation de l&apos;API publique</h1>
      <p>
        Document OpenAPI brut : <a href="/api/public/docs">/api/public/docs</a>.
      </p>
      <link
        rel="stylesheet"
        href={`https://unpkg.com/swagger-ui-dist@${VERSION_SWAGGER_UI}/swagger-ui.css`}
      />
      <Script
        src={`https://unpkg.com/swagger-ui-dist@${VERSION_SWAGGER_UI}/swagger-ui-bundle.js`}
        strategy="afterInteractive"
      />
      <div id="swagger-ui" />
    </main>
  );
}
