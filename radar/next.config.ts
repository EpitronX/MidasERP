import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Application indépendante dans un dépôt qui contient un autre projet
  // Next.js à la racine : fixe explicitement la racine pour éviter que
  // Turbopack ne déduise par erreur la racine du monorepo parent.
  turbopack: {
    root: import.meta.dirname,
  },
  async headers() {
    return [
      {
        source: "/:chemin*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
