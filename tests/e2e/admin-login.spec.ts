import { expect, test } from "@playwright/test";

test("admin login page is accessible and validates credentials", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Espace administration" }),
  ).toBeVisible();
  await page.getByLabel("Adresse e-mail").fill("invalid-email");
  await page.getByLabel("Mot de passe").fill("short");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText("Adresse e-mail invalide")).toBeVisible();
});
