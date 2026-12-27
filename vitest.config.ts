import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    // e2e/ contient les tests Playwright (npm run test:e2e), pas des tests
    // unitaires vitest.
    exclude: ["**/node_modules/**", "e2e/**", ".next/**"],
  },
});
