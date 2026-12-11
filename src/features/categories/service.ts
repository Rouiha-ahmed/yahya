import { db } from "@/server/db";

export type CategoryRecord = {
  id: string;
  name: string;
  nameAr: string | null;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  isActive: boolean;
  sortOrder: number;
  seoTitle: string | null;
  seoDescription: string | null;
};

export type CategoryTreeNode = CategoryRecord & {
  path: string;
  depth: number;
  productCount: number;
  totalProductCount: number;
  children: CategoryTreeNode[];
};

const categoryOrder = (a: CategoryRecord, b: CategoryRecord) =>
  a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "fr");

const RESERVED_ROOT_SLUGS = new Set([
  "about",
  "admin",
  "api",
  "cart",
  "category",
  "checkout",
  "contact",
  "faq",
  "login",
  "order-confirmation",
  "privacy",
  "products",
  "search",
  "shipping-returns",
  "terms",
  "track-order",
]);

export function isReservedCategoryRootSlug(slug: string) {
  return RESERVED_ROOT_SLUGS.has(slug);
}

/**
 * Builds the complete hierarchy in memory after one category query. When
 * publicOnly is true, inactive branches (including their descendants) vanish.
 */
export function buildCategoryTree(
  categories: CategoryRecord[],
  productIdsByCategory: ReadonlyMap<string, ReadonlySet<string>> = new Map(),
  publicOnly = false,
): CategoryTreeNode[] {
  const byParent = new Map<string | null, CategoryRecord[]>();
  for (const category of categories) {
    const siblings = byParent.get(category.parentId) ?? [];
    siblings.push(category);
    byParent.set(category.parentId, siblings);
  }
  for (const siblings of byParent.values()) siblings.sort(categoryOrder);

  const visit = (
    category: CategoryRecord,
    parentPath: string,
    depth: number,
    ancestorsVisible: boolean,
    lineage: ReadonlySet<string>,
  ): { node: CategoryTreeNode; productIds: Set<string> } | null => {
    if (lineage.has(category.id)) return null;
    const visible = ancestorsVisible && category.isActive;
    if (publicOnly && !visible) return null;
    const nextLineage = new Set(lineage).add(category.id);
    const path = parentPath ? `${parentPath}/${category.slug}` : category.slug;
    const directProductIds = new Set(
      productIdsByCategory.get(category.id) ?? [],
    );
    const childResults = (byParent.get(category.id) ?? [])
      .map((child) => visit(child, path, depth + 1, visible, nextLineage))
      .filter(
        (
          result,
        ): result is { node: CategoryTreeNode; productIds: Set<string> } =>
          result !== null,
      );
    const totalProductIds = new Set(directProductIds);
    for (const child of childResults)
      for (const productId of child.productIds) totalProductIds.add(productId);
    return {
      node: {
        ...category,
        path,
        depth,
        productCount: directProductIds.size,
        totalProductCount: totalProductIds.size,
        children: childResults.map(({ node }) => node),
      },
      productIds: totalProductIds,
    };
  };

  return (byParent.get(null) ?? [])
    .map((category) => visit(category, "", 0, true, new Set()))
    .filter(
      (result): result is { node: CategoryTreeNode; productIds: Set<string> } =>
        result !== null,
    )
    .map(({ node }) => node);
}

export function flattenCategoryTree(
  tree: readonly CategoryTreeNode[],
): CategoryTreeNode[] {
  return tree.flatMap((node) => [node, ...flattenCategoryTree(node.children)]);
}

export function findCategoryByPath(
  tree: readonly CategoryTreeNode[],
  path: readonly string[],
): CategoryTreeNode | null {
  let siblings = tree;
  let current: CategoryTreeNode | undefined;
  for (const slug of path) {
    current = siblings.find((category) => category.slug === slug);
    if (!current) return null;
    siblings = current.children;
  }
  return current ?? null;
}

export function getCategoryAncestors(
  tree: readonly CategoryTreeNode[],
  categoryId: string,
): CategoryTreeNode[] {
  const walk = (
    nodes: readonly CategoryTreeNode[],
    trail: CategoryTreeNode[],
  ): CategoryTreeNode[] | null => {
    for (const node of nodes) {
      const next = [...trail, node];
      if (node.id === categoryId) return next;
      const nested = walk(node.children, next);
      if (nested) return nested;
    }
    return null;
  };
  return walk(tree, []) ?? [];
}

export function getCategoryDescendantIds(category: CategoryTreeNode): string[] {
  return [category.id, ...category.children.flatMap(getCategoryDescendantIds)];
}

export function categoryNeedsReassignment(
  childCount: number,
  productCount: number,
) {
  return childCount > 0 || productCount > 0;
}

export function wouldCreateCategoryCycle(
  categories: readonly Pick<CategoryRecord, "id" | "parentId">[],
  categoryId: string,
  proposedParentId: string | null,
): boolean {
  if (!proposedParentId) return false;
  if (proposedParentId === categoryId) return true;
  const parents = new Map(categories.map((item) => [item.id, item.parentId]));
  const visited = new Set<string>();
  let current: string | null | undefined = proposedParentId;
  while (current) {
    if (current === categoryId || visited.has(current)) return true;
    visited.add(current);
    current = parents.get(current);
  }
  return false;
}

export async function getCategoryTree(options?: { publicOnly?: boolean }) {
  const publicOnly = options?.publicOnly ?? false;
  const categories = await db.category.findMany({
    select: {
      id: true,
      name: true,
      nameAr: true,
      slug: true,
      description: true,
      imageUrl: true,
      parentId: true,
      isActive: true,
      sortOrder: true,
      seoTitle: true,
      seoDescription: true,
    },
  });
  const assignments = await db.productCategory.findMany({
    where: publicOnly ? { product: { status: "ACTIVE" } } : undefined,
    select: { categoryId: true, productId: true },
  });
  const productIdsByCategory = new Map<string, Set<string>>();
  for (const assignment of assignments) {
    const ids = productIdsByCategory.get(assignment.categoryId) ?? new Set();
    ids.add(assignment.productId);
    productIdsByCategory.set(assignment.categoryId, ids);
  }
  return buildCategoryTree(categories, productIdsByCategory, publicOnly);
}

export async function getPublicCategoryByPath(path: readonly string[]) {
  const tree = await getCategoryTree({ publicOnly: true });
  const category = findCategoryByPath(tree, path);
  if (!category) return null;
  return {
    category,
    ancestors: getCategoryAncestors(tree, category.id),
    descendantIds: getCategoryDescendantIds(category),
    tree,
  };
}
