import { expect, test } from "@playwright/test";
import { db } from "@/server/db";

test("catalog to checkout to shipment persists and deducts stock once", async ({
  page,
}) => {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  test.skip(!email || !password, "Seed administrator credentials are required");

  const suffix = Date.now().toString(36);
  const categoryName = `E2E ${suffix}`;
  const slug = `e2e-product-${suffix}`;
  const sku = `E2E-${suffix}`.toUpperCase();
  await db.loginAttempt.deleteMany({ where: { email: email!.toLowerCase() } });

  const csrfResponse = await page.request.get("/api/auth/csrf");
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
  const loginResponse = await page.request.post(
    "/api/auth/callback/credentials",
    {
      form: {
        csrfToken,
        email: email!,
        password: password!,
        json: "true",
        callbackUrl: "http://localhost:3000/admin",
      },
    },
  );
  expect(loginResponse.ok()).toBe(true);
  expect((await loginResponse.json()) as { url: string }).toMatchObject({
    url: "http://localhost:3000/admin",
  });
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Tableau de bord" }),
  ).toBeVisible({ timeout: 20_000 });

  await page.goto("/admin/categories");
  await page
    .getByRole("button", { name: "Nouvelle catégorie racine" })
    .click();
  const categoryDialog = page.getByRole("dialog", {
    name: "Créer une catégorie",
  });
  await categoryDialog.getByLabel("Nom", { exact: true }).fill(categoryName);
  await categoryDialog.getByRole("button", { name: "Créer" }).click();
  await expect(page.getByText("Catégorie créée.")).toBeVisible();

  await page.goto("/admin/products/new");
  await page.getByLabel("Nom du produit").fill(`Produit E2E ${suffix}`);
  await page.getByLabel("Slug").fill(slug);
  await page.getByLabel("SKU").fill(sku);
  await page
    .getByLabel("Catégorie racine")
    .selectOption({ label: categoryName });
  await page.getByLabel("Description", { exact: true }).fill("Court");
  await page.getByLabel("Prix normal (MAD)").fill("199.00");
  await page.getByLabel("Coût d’achat").fill("80.00");
  await page.getByLabel("Stock", { exact: true }).fill("5");
  await page.getByLabel("Statut").selectOption("ACTIVE");
  await page.getByRole("button", { name: "Créer le produit" }).click();
  await expect(
    page
      .getByText("La description doit contenir au moins 10 caractères.")
      .first(),
  ).toBeVisible();
  await expect(page.getByLabel("Nom du produit")).toHaveValue(
    `Produit E2E ${suffix}`,
  );
  await expect(page.getByLabel("Stock", { exact: true })).toHaveValue("5");
  await page
    .getByLabel("Description", { exact: true })
    .fill("Produit créé par le parcours E2E.");
  await page.getByRole("button", { name: "Créer le produit" }).click();
  await expect(page).toHaveURL(/\/admin\/products\/.+/);

  await page.goto(`/products/${slug}`);
  await expect(page.getByText("5 en stock")).toBeVisible();
  await page.getByRole("button", { name: /Ajouter au panier/ }).click();
  await page.goto("/cart");
  await page.getByLabel("Ville de livraison").selectOption("casablanca");
  await expect(
    page.getByRole("link", { name: "Passer la commande" }),
  ).toBeEnabled();
  await page.getByRole("link", { name: "Passer la commande" }).click();

  await page.getByLabel("Nom complet").fill("Client E2E Atlas");
  await page.getByLabel("Téléphone").fill("0612345678");
  await page.getByLabel("Adresse complète").fill("10 rue du parcours complet");
  await page.getByRole("button", { name: "Confirmer la commande" }).click();
  await expect(page).toHaveURL(/\/order-confirmation\//, { timeout: 30_000 });
  const reference = page.url().split("/").pop()!;
  await expect(page.getByText(reference)).toBeVisible();

  await page.goto(`/admin/orders?q=${encodeURIComponent(reference)}`);
  await expect(page.getByText(reference)).toBeVisible();
  await page.getByRole("link", { name: "Ouvrir" }).click();
  await expect(page).toHaveURL(
    (url) => /^\/admin\/orders\/[^/]+$/.test(url.pathname),
    { timeout: 20_000 },
  );
  for (const status of ["CONFIRMED", "PROCESSING", "SHIPPED"] as const) {
    await page.locator('select[name="status"]').selectOption(status);
    await page.getByRole("button", { name: "Mettre à jour" }).click();
    await expect(page.getByText(status, { exact: true }).first()).toBeVisible();
  }

  await page.goto(`/products/${slug}`);
  await expect(page.getByText("4 en stock")).toBeVisible();
  await page.reload();
  await expect(page.getByText("4 en stock")).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByText(reference)).toBeVisible();
});
