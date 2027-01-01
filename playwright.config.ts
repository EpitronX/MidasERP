import { defineConfig, devices } from "@playwright/test";

// Tests de non-régression sur les parcours métiers critiques (connexion,
// création d'un événement, vente d'un billet). Démarre l'application buildée
// contre une base Postgres dédiée aux tests (voir e2e/global-setup.ts pour
// les migrations et le compte administrateur de test).
const PORT = process.env.PORT_E2E ?? "3100";
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // output: "standalone" nécessite d'utiliser le serveur standalone directement
    command: `node .next/standalone/server.js`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? "",
      SESSION_SECRET: process.env.SESSION_SECRET ?? "",
      PORT: PORT,
    },
  },
});
