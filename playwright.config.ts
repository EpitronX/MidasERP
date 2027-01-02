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
  retries: process.env.CI ? 2 : 0,
  timeout: process.env.CI ? 90_000 : 30_000,
  expect: {
    timeout: process.env.CI ? 20_000 : 5_000,
  },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    actionTimeout: process.env.CI ? 20_000 : 10_000,
    navigationTimeout: process.env.CI ? 40_000 : 15_000,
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
    // Utilise /api/health (qui ping la DB) au lieu de / pour vérifier que
    // l'application ET la base sont prêtes avant de lancer les tests.
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? "",
      SESSION_SECRET: process.env.SESSION_SECRET ?? "",
      PORT: PORT,
    },
  },
});
