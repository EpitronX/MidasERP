import { test, expect } from "@playwright/test";
import { ADMIN_EMAIL } from "./fixtures";
import { seConnecter } from "./connexion";

test.describe("Connexion", () => {
  test("refuse des identifiants invalides", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ADMIN_EMAIL);
    await page.getByLabel("Mot de passe").fill("mauvais-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(page.locator("p[role='alert']")).toHaveText("Identifiants invalides.");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("connecte un administrateur avec des identifiants valides", async ({ page }) => {
    await seConnecter(page);
    await expect(page.getByRole("heading", { name: "MIDAS ERP" })).toBeVisible();
  });
});
