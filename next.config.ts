import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Badge de dev Next.js (bouton rond en bas à gauche) : jamais affiché en
  // production, mais il polluait les captures d'écran partagées ici.
  devIndicators: false,
  async headers() {
    return [
      {
        // Exclut /widget : page publique conçue pour être intégrée en
        // iframe dans le site existant d'un client, X-Frame-Options: DENY
        // l'en empêcherait sinon.
        source: "/:chemin((?!widget).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/widget",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
