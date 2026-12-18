import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { RoleName } from "../src/generated/prisma/enums";
import { hashPassword } from "../src/server/auth/password";
import { PERMISSIONS, ROLE_PERMISSIONS } from "../src/server/auth/permissions";
import { env } from "../src/server/env";
import { readAdminCredentials } from "../src/server/env-schema";
import { createPrismaPgAdapter } from "../src/server/prisma-pg";

const db = new PrismaClient({
  adapter: createPrismaPgAdapter(env.DATABASE_URL),
});

async function seedAuthorization() {
  const permissionIds = new Map<string, string>();
  for (const key of Object.values(PERMISSIONS)) {
    const permission = await db.permission.upsert({
      where: { key },
      update: {},
      create: { key, description: `Permission ${key}` },
    });
    permissionIds.set(key, permission.id);
  }

  const roleIds = new Map<RoleName, string>();
  for (const name of Object.values(RoleName)) {
    const role = await db.role.upsert({
      where: { name },
      update: {},
      create: { name, description: name.replaceAll("_", " ") },
    });
    roleIds.set(name, role.id);
    await db.rolePermission.createMany({
      data: ROLE_PERMISSIONS[name].map((key) => ({
        roleId: role.id,
        permissionId: permissionIds.get(key)!,
      })),
      skipDuplicates: true,
    });
  }

  return roleIds;
}

async function seedDevelopmentAdmin(roleIds: Map<RoleName, string>) {
  if (process.env.NODE_ENV === "production") {
    console.info("Skipping development administrator in production.");
    return;
  }

  const credentials = readAdminCredentials();
  const email = credentials.SEED_ADMIN_EMAIL;
  const password = credentials.SEED_ADMIN_PASSWORD;
  const name = credentials.SEED_ADMIN_NAME;

  const user = await db.user.upsert({
    where: { email },
    update: { name, isActive: true },
    create: {
      email,
      name,
      isActive: true,
      passwordHash: await hashPassword(password),
    },
  });
  const superAdminRoleId = roleIds.get(RoleName.SUPER_ADMIN)!;
  await db.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: superAdminRoleId } },
    update: {},
    create: { userId: user.id, roleId: superAdminRoleId },
  });
  console.info(`Development administrator ready: ${email}`);
}

async function seedStore() {
  await db.storeSettings.upsert({
    where: { key: "default" },
    update: {},
    create: {
      key: "default",
      storeName: "Glow",
      logoUrl: "/iglow-logo.jpeg",
      announcementFr: "Livraison partout au Maroc · Paiement à la livraison",
      announcementAr: "التوصيل في جميع أنحاء المغرب · الدفع عند الاستلام",
      contactEmail: "contact@example.ma",
      whatsappNumber: "+212600000000",
      socialLinks: {},
      footerContent: {},
      policies: {},
      seoMetadata: {
        title: "Glow",
        description: "Sélection premium livrée au Maroc",
      },
    },
  });

  async function ensureCategory(input: {
    name: string;
    slug: string;
    sortOrder: number;
    parentId?: string;
    nameAr?: string;
  }) {
    const existing = await db.category.findFirst({
      where: { slug: input.slug, parentId: input.parentId ?? null },
    });
    if (existing)
      return db.category.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          nameAr: input.nameAr,
          sortOrder: input.sortOrder,
        },
      });
    return db.category.create({
      data: {
        ...input,
        parentId: input.parentId ?? null,
        isActive: true,
      },
    });
  }

  const men = await ensureCategory({ name: "Men", slug: "men", sortOrder: 1 });
  const menClothing = await ensureCategory({
    name: "Clothing",
    slug: "clothing",
    sortOrder: 1,
    parentId: men.id,
  });
  for (const [name, slug, sortOrder] of [
    ["T-shirts", "t-shirts", 1],
    ["Pants", "pants", 2],
    ["Jackets", "jackets", 3],
  ] as const)
    await ensureCategory({ name, slug, sortOrder, parentId: menClothing.id });
  const menShoes = await ensureCategory({
    name: "Shoes",
    slug: "shoes",
    sortOrder: 2,
    parentId: men.id,
  });
  for (const [name, slug, sortOrder] of [
    ["Sneakers", "sneakers", 1],
    ["Boots", "boots", 2],
  ] as const)
    await ensureCategory({ name, slug, sortOrder, parentId: menShoes.id });
  await ensureCategory({
    name: "Accessories",
    slug: "accessories",
    sortOrder: 3,
    parentId: men.id,
  });

  const women = await ensureCategory({
    name: "Women",
    slug: "women",
    sortOrder: 2,
  });
  const womenClothing = await ensureCategory({
    name: "Clothing",
    slug: "clothing",
    sortOrder: 1,
    parentId: women.id,
  });
  for (const [name, slug, sortOrder] of [
    ["Dresses", "dresses", 1],
    ["Tops", "tops", 2],
    ["Pants", "pants", 3],
  ] as const)
    await ensureCategory({ name, slug, sortOrder, parentId: womenClothing.id });
  await ensureCategory({
    name: "Shoes",
    slug: "shoes",
    sortOrder: 2,
    parentId: women.id,
  });
  await ensureCategory({
    name: "Accessories",
    slug: "accessories",
    sortOrder: 3,
    parentId: women.id,
  });

  const maison = await ensureCategory({
    name: "Maison",
    nameAr: "المنزل",
    slug: "maison",
    sortOrder: 3,
  });
  const bienEtre = await ensureCategory({
    name: "Bien-être",
    nameAr: "العناية",
    slug: "bien-etre",
    sortOrder: 4,
  });
  const brand = await db.brand.upsert({
    where: { slug: "atlas-essentials" },
    update: { name: "Glow Essentials" },
    create: {
      name: "Glow Essentials",
      slug: "atlas-essentials",
      description: "Essentiels pensés pour le quotidien.",
    },
  });

  const products = [
    {
      name: "Diffuseur Cèdre",
      slug: "diffuseur-cedre",
      sku: "ATL-MSN-001",
      description: "Un parfum boisé et élégant pour la maison.",
      regularPrice: 24900,
      salePrice: 21900,
      purchaseCost: 9800,
      stockQuantity: 24,
      categoryId: maison.id,
    },
    {
      name: "Plaid Tissé",
      slug: "plaid-tisse",
      sku: "ATL-MSN-002",
      description: "Plaid doux aux finitions sobres, idéal toute l’année.",
      regularPrice: 39900,
      salePrice: null,
      purchaseCost: 17000,
      stockQuantity: 12,
      categoryId: maison.id,
    },
    {
      name: "Coffret Rituel",
      slug: "coffret-rituel",
      sku: "ATL-BET-001",
      description: "Un rituel simple pour prendre soin de soi au quotidien.",
      regularPrice: 32900,
      salePrice: 28900,
      purchaseCost: 12500,
      stockQuantity: 18,
      categoryId: bienEtre.id,
    },
  ];

  let nextProductSortOrder =
    ((await db.product.aggregate({ _max: { sortOrder: true } }))._max
      .sortOrder ?? -1) + 1;
  for (const product of products) {
    const savedProduct = await db.product.upsert({
      where: { sku: product.sku },
      update: {},
      create: {
        ...product,
        brandId: brand.id,
        shortDescription: product.description,
        lowStockThreshold: 5,
        sortOrder: nextProductSortOrder,
        isFeatured: true,
        status: "ACTIVE",
        seoTitle: product.name,
        seoDescription: product.description,
      },
    });
    nextProductSortOrder += 1;
    await db.productCategory.upsert({
      where: {
        productId_categoryId: {
          productId: savedProduct.id,
          categoryId: product.categoryId,
        },
      },
      update: {},
      create: {
        productId: savedProduct.id,
        categoryId: product.categoryId,
      },
    });
  }

  const zones = [
    ["casablanca", "Casablanca", "الدار البيضاء", 3000, 1, 2],
    ["rabat", "Rabat", "الرباط", 3500, 1, 2],
    ["marrakech", "Marrakech", "مراكش", 4000, 2, 3],
    ["tanger", "Tanger", "طنجة", 4000, 2, 3],
    ["fes", "Fès", "فاس", 4000, 2, 3],
    ["agadir", "Agadir", "أكادير", 4500, 2, 4],
  ] as const;
  for (const [code, city, cityAr, fee, min, max] of zones) {
    await db.shippingZone.upsert({
      where: { code },
      update: {},
      create: {
        code,
        city,
        cityAr,
        deliveryFeeAmount: fee,
        freeShippingThreshold: 70000,
        estimatedMinDays: min,
        estimatedMaxDays: max,
      },
    });
  }

  await db.shippingProvider.upsert({
    where: { code: "manual" },
    update: {},
    create: { name: "Livraison interne", code: "manual", isActive: true },
  });
}

async function main() {
  const roles = await seedAuthorization();
  await seedDevelopmentAdmin(roles);
  await seedStore();
}

main()
  .then(() => console.info("Seed completed."))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => db.$disconnect());
