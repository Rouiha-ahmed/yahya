import { describe, expect, it } from "vitest";
import {
  buildCategoryTree,
  categoryNeedsReassignment,
  findCategoryByPath,
  flattenCategoryTree,
  getCategoryDescendantIds,
  isReservedCategoryRootSlug,
  wouldCreateCategoryCycle,
  type CategoryRecord,
} from "@/features/categories/service";
import { categoryFormSchema } from "@/validators/product";

const categories: CategoryRecord[] = [
  {
    id: "men",
    name: "Men",
    nameAr: null,
    slug: "men",
    description: null,
    imageUrl: null,
    parentId: null,
    isActive: true,
    sortOrder: 1,
    seoTitle: null,
    seoDescription: null,
  },
  {
    id: "clothing",
    name: "Clothing",
    nameAr: null,
    slug: "clothing",
    description: null,
    imageUrl: null,
    parentId: "men",
    isActive: true,
    sortOrder: 1,
    seoTitle: null,
    seoDescription: null,
  },
  {
    id: "shirts",
    name: "T-shirts",
    nameAr: null,
    slug: "t-shirts",
    description: null,
    imageUrl: null,
    parentId: "clothing",
    isActive: true,
    sortOrder: 1,
    seoTitle: null,
    seoDescription: null,
  },
  {
    id: "hidden",
    name: "Hidden",
    nameAr: null,
    slug: "hidden",
    description: null,
    imageUrl: null,
    parentId: "men",
    isActive: false,
    sortOrder: 2,
    seoTitle: null,
    seoDescription: null,
  },
  {
    id: "hidden-child",
    name: "Hidden child",
    nameAr: null,
    slug: "child",
    description: null,
    imageUrl: null,
    parentId: "hidden",
    isActive: true,
    sortOrder: 1,
    seoTitle: null,
    seoDescription: null,
  },
];

describe("category hierarchy", () => {
  it("builds nested paths, retrieves full paths, and aggregates unique products", () => {
    const assignments = new Map([
      ["men", new Set(["root-product"])],
      ["clothing", new Set(["shared-product"])],
      ["shirts", new Set(["shared-product", "shirt-product"])],
    ]);
    const tree = buildCategoryTree(categories, assignments);
    const shirts = findCategoryByPath(tree, ["men", "clothing", "t-shirts"]);

    expect(shirts?.path).toBe("men/clothing/t-shirts");
    expect(shirts?.productCount).toBe(2);
    expect(tree[0]?.totalProductCount).toBe(3);
    expect(getCategoryDescendantIds(tree[0]!)).toEqual([
      "men",
      "clothing",
      "shirts",
      "hidden",
      "hidden-child",
    ]);
  });

  it("removes inactive categories and every descendant from the public tree", () => {
    const publicTree = buildCategoryTree(categories, new Map(), true);
    expect(
      flattenCategoryTree(publicTree).map((category) => category.id),
    ).toEqual(["men", "clothing", "shirts"]);
  });

  it("prevents self-parenting and descendant-parent cycles", () => {
    expect(wouldCreateCategoryCycle(categories, "men", "shirts")).toBe(true);
    expect(wouldCreateCategoryCycle(categories, "clothing", "clothing")).toBe(
      true,
    );
    expect(wouldCreateCategoryCycle(categories, "shirts", "men")).toBe(false);
  });

  it("requires reassignment before deleting populated categories", () => {
    expect(categoryNeedsReassignment(1, 0)).toBe(true);
    expect(categoryNeedsReassignment(0, 2)).toBe(true);
    expect(categoryNeedsReassignment(0, 0)).toBe(false);
  });

  it("protects fixed application routes from root category collisions", () => {
    expect(isReservedCategoryRootSlug("products")).toBe(true);
    expect(isReservedCategoryRootSlug("admin")).toBe(true);
    expect(isReservedCategoryRootSlug("men")).toBe(false);
  });
});

describe("category input validation", () => {
  it("accepts complete category creation and editing data", () => {
    const result = categoryFormSchema.safeParse({
      name: "T-shirts",
      slug: "t-shirts",
      description: "Everyday essentials",
      imageUrl: "https://images.example.com/catalog/t-shirts.jpg",
      parentId: "clothing",
      isActive: true,
      sortOrder: 3,
      seoTitle: "Men's T-shirts",
      seoDescription: "Shop the collection",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid image URLs and sort positions", () => {
    const result = categoryFormSchema.safeParse({
      name: "Shoes",
      imageUrl: "javascript:alert(1)",
      isActive: true,
      sortOrder: -1,
    });
    expect(result.success).toBe(false);
  });
});
