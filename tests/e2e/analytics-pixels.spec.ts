import { expect, test } from "@playwright/test";
import { db } from "@/server/db";

const facebookId = `${Date.now()}12`;
const editedFacebookId = `${Date.now()}34`;
const tiktokId = `C${Date.now()}TESTPIX`;

test.afterEach(async () => {
  await db.trackingPixel.deleteMany({
    where: { pixelId: { in: [facebookId, editedFacebookId, tiktokId] } },
  });
});

test("storefront pixels remain blocked until marketing consent", async ({
  page,
}) => {
  await page.route(/connect\.facebook\.net|analytics\.tiktok\.com/, (route) =>
    route.abort(),
  );
  await db.trackingPixel.createMany({
    data: [
      { platform: "FACEBOOK", pixelId: facebookId, isActive: true },
      { platform: "TIKTOK", pixelId: tiktokId, isActive: true },
    ],
  });

  await page.goto("/");
  await expect(
    page.getByRole("region", { name: "Préférences de confidentialité" }),
  ).toBeVisible();
  await expect(
    page.locator('script[src*="connect.facebook.net"]'),
  ).toHaveCount(0);
  await expect(
    page.locator('script[src*="analytics.tiktok.com"]'),
  ).toHaveCount(0);

  await page
    .getByRole("button", { name: "Refuser les cookies marketing" })
    .click();
  await expect(
    page.locator('script[src*="connect.facebook.net"]'),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Confidentialité" }).click();
  await page
    .getByRole("button", { name: "Accepter les cookies marketing" })
    .click();
  await expect(
    page.locator('script[src*="connect.facebook.net"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('script[src*="analytics.tiktok.com"]'),
  ).toHaveCount(1);

  await page.getByRole("button", { name: "Confidentialité" }).click();
  await page
    .getByRole("button", { name: "Refuser les cookies marketing" })
    .click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("glow-marketing-consent-v1")))
    .toBe("denied");
});

test("an administrator can create, edit, disable, and delete a pixel", async ({
  page,
}) => {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  test.skip(!email || !password, "Seed administrator credentials are required");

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
        callbackUrl: "http://localhost:3000/admin/settings/analytics-pixels",
      },
    },
  );
  expect(loginResponse.ok()).toBe(true);

  await page.goto("/admin/settings/analytics-pixels");
  await expect(
    page.getByRole("heading", { name: "Analytiques et Pixels" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Ajouter un identifiant de suivi" })
    .click();
  await page.getByLabel("Identifiant de suivi 1").fill(facebookId);
  await page.getByRole("button", { name: "Sauvegarder" }).click();
  await expect(page.getByRole("button", { name: "Sauvegarder" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText("Configuration enregistrée.")).toBeVisible();
  await expect(
    db.trackingPixel.findUnique({
      where: {
        platform_pixelId: { platform: "FACEBOOK", pixelId: facebookId },
      },
    }),
  ).resolves.toMatchObject({ isActive: true });

  await page.getByLabel("Identifiant de suivi 1").fill(editedFacebookId);
  await page.getByRole("switch").click();
  await page.getByRole("button", { name: "Sauvegarder" }).click();
  await expect(page.getByRole("button", { name: "Sauvegarder" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    db.trackingPixel.findUnique({
      where: {
        platform_pixelId: {
          platform: "FACEBOOK",
          pixelId: editedFacebookId,
        },
      },
    }),
  ).resolves.toMatchObject({ isActive: false });

  await page.getByRole("button", { name: "Supprimer le pixel 1" }).click();
  await page.getByRole("button", { name: "Sauvegarder" }).click();
  await expect(page.getByRole("button", { name: "Sauvegarder" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText("Aucun pixel configuré")).toBeVisible();
  await expect(
    db.trackingPixel.count({
      where: { pixelId: { in: [facebookId, editedFacebookId] } },
    }),
  ).resolves.toBe(0);
});
