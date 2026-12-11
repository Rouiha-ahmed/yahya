import { NextResponse } from "next/server";
import {
  findCategoryByPath,
  flattenCategoryTree,
  getCategoryAncestors,
  getCategoryDescendantIds,
  getCategoryTree,
} from "@/features/categories/service";
import { authorizeApi } from "@/server/auth/api-guard";
import { PERMISSIONS } from "@/server/auth/permissions";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const adminScope = url.searchParams.get("scope") === "admin";
  if (adminScope && !(await authorizeApi(PERMISSIONS.PRODUCTS_READ)))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tree = await getCategoryTree({ publicOnly: !adminScope });
  const path = url.searchParams
    .get("path")
    ?.split("/")
    .map((part) => part.trim())
    .filter(Boolean);
  if (path?.length) {
    const category = findCategoryByPath(tree, path);
    if (!category)
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 },
      );
    return NextResponse.json({
      category,
      ancestors: getCategoryAncestors(tree, category.id),
      descendantIds: getCategoryDescendantIds(category),
    });
  }

  const parentId = url.searchParams.get("parentId");
  if (parentId)
    return NextResponse.json({
      categories: flattenCategoryTree(tree).filter(
        (category) => category.parentId === parentId,
      ),
    });

  if (url.searchParams.get("view") === "flat")
    return NextResponse.json({ categories: flattenCategoryTree(tree) });

  return NextResponse.json({ categories: tree });
}
