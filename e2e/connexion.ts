import { Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_MOT_DE_PASSE } from "./fixtures";

export async function seConnecter(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Mot de passe").fill(ADMIN_MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL("/");
}
