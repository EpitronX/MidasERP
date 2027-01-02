import { test, expect } from "@playwright/test";
import { seConnecter } from "./connexion";

// Parcours critique : créer un événement puis vendre un billet pour cet
// événement (le flux qui génère les recettes de l'association).
test.describe("Événement puis vente de billet", () => {
  test.beforeEach(async ({ page }) => {
    await seConnecter(page);
  });

  test("crée un événement puis un billet pour cet événement", async ({ page }) => {
    const nomEvenement = `Cabaret E2E ${Date.now()}`;

    await page.goto("/evenements/nouveau");
    await page.getByLabel("Nom").fill(nomEvenement);
    await page.getByLabel("Date").fill("2027-06-15");
    await page.getByRole("button", { name: "Créer" }).click();

    await page.waitForURL("/evenements");
    await expect(page.getByRole("link", { name: nomEvenement })).toBeVisible();

    await page.goto("/billets/nouveau");
    await page.getByLabel("Événement").selectOption({ label: nomEvenement });
    await page.getByLabel("Prix (€)").fill("25");
    await page.getByRole("button", { name: "Enregistrer" }).click();

    await page.waitForURL("/billets");
    const ligne = page.getByRole("row", { name: new RegExp(nomEvenement) });
    await expect(ligne).toBeVisible();
    await expect(ligne).toContainText("25");
  });
});
