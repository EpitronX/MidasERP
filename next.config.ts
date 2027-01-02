import type { NextConfig } from "next";

const hsts = {
  key: "Strict-Transport-Security",
  value: "max-age=31536000; includeSubDomains; preload",
};

const cspDefaut = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'self'",
].join("; ");

const cspWidget = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors *",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'self'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [
      {
        // Exclut /widget (iframe cliente) et /billets/scan (caméra pour le
        // scan QR de contrôle d'entrée, accès mobile) des en-têtes communs
        // ci-dessous, chacun ayant sa propre Permissions-Policy.
        source: "/:chemin((?!widget|billets/scan).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          hsts,
          { key: "Content-Security-Policy", value: cspDefaut },
        ],
      },
      {
        // Widget embarqué en iframe sur le site client : frame-ancestors assoupli.
        source: "/widget",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          hsts,
          { key: "Content-Security-Policy", value: cspWidget },
        ],
      },
      {
        // Seule page nécessitant la caméra : scan des billets à l'entrée.
        source: "/billets/scan",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          hsts,
          { key: "Content-Security-Policy", value: cspDefaut },
        ],
      },
    ];
  },
};

export default nextConfig;
