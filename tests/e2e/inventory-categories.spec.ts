import { expect, test } from "@playwright/test";

test("inventory dashboard and controlled category tree render for administrators", async ({
  page,
}) => {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  test.skip(!email || !password, "Seed administrator credentials are required");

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

  await page.goto("/admin/inventory");
  await expect(page.getByRole("heading", { name: "Inventaire" })).toBeVisible();
  await expect(page.getByText("Unités en stock")).toBeVisible();
  await expect(page.getByText("Historique des mouvements")).toBeVisible();

  await page.goto("/admin/categories");
  await expect(page.getByRole("heading", { name: "Catégories" })).toBeVisible();
  await expect(page.locator("details")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Nouvelle catégorie racine" }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/inventory");
  await expect(page.getByRole("heading", { name: "Inventaire" })).toBeVisible();
});
