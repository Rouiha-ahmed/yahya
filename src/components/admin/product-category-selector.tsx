"use client";

import { useMemo, useState } from "react";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export type ProductCategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  path: string;
  depth: number;
};

function ancestorChain(
  categoryId: string | null,
  byId: ReadonlyMap<string, ProductCategoryOption>,
) {
  const chain: ProductCategoryOption[] = [];
  const seen = new Set<string>();
  let current = categoryId ? byId.get(categoryId) : undefined;
  while (current && !seen.has(current.id)) {
    chain.unshift(current);
    seen.add(current.id);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return chain;
}

export function ProductCategorySelector({
  categories,
  initialCategoryIds,
  initialPrimaryId,
  validationError,
}: {
  categories: ProductCategoryOption[];
  initialCategoryIds: string[];
  initialPrimaryId?: string | null;
  validationError?: string;
}) {
  const byId = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );
  const byParent = useMemo(() => {
    const result = new Map<string | null, ProductCategoryOption[]>();
    for (const category of categories) {
      const siblings = result.get(category.parentId) ?? [];
      siblings.push(category);
      result.set(category.parentId, siblings);
    }
    return result;
  }, [categories]);
  const initialPrimary =
    initialPrimaryId && byId.has(initialPrimaryId)
      ? initialPrimaryId
      : (initialCategoryIds.find((id) => byId.has(id)) ?? null);
  const [primaryId, setPrimaryId] = useState<string | null>(initialPrimary);
  const [additionalIds, setAdditionalIds] = useState(
    () => new Set(initialCategoryIds.filter((id) => id !== initialPrimary)),
  );
  const chain = ancestorChain(primaryId, byId);
  const selectedIds = [
    ...(primaryId ? [primaryId] : []),
    ...[...additionalIds].filter((id) => id !== primaryId && byId.has(id)),
  ];

  const levels: Array<{
    parentId: string | null;
    options: ProductCategoryOption[];
    selected: string;
  }> = [];
  const roots = byParent.get(null) ?? [];
  levels.push({ parentId: null, options: roots, selected: chain[0]?.id ?? "" });
  for (let index = 0; index < chain.length; index += 1) {
    const parent = chain[index]!;
    const children = byParent.get(parent.id) ?? [];
    if (children.length)
      levels.push({
        parentId: parent.id,
        options: children,
        selected: chain[index + 1]?.id ?? "",
      });
  }

  return (
    <div className="space-y-4 sm:col-span-2">
      {selectedIds.map((id) => (
        <input key={id} type="hidden" name="categoryIds" value={id} />
      ))}
      <div>
        <Label>Catégorie principale</Label>
        <p className="text-muted-foreground mt-1 text-xs">
          Choisissez chaque niveau disponible. Le dernier niveau choisi devient
          la catégorie principale.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {levels.map((level, index) => (
          <div key={level.parentId ?? "root"} className="space-y-2">
            <Label htmlFor={`category-level-${index}`}>
              {index === 0
                ? "Catégorie racine"
                : `Sous-catégorie niveau ${index}`}
            </Label>
            <Select
              id={`category-level-${index}`}
              value={level.selected}
              required={index === 0}
              aria-invalid={Boolean(validationError)}
              aria-describedby={
                validationError ? "categoryIds-error" : undefined
              }
              onChange={(event) => {
                const next = event.target.value || level.parentId;
                setPrimaryId(next);
                if (next)
                  setAdditionalIds((current) => {
                    const copy = new Set(current);
                    copy.delete(next);
                    return copy;
                  });
              }}
            >
              <option value="">
                {index === 0 ? "Sans catégorie" : "Rester à ce niveau"}
              </option>
              {level.options.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </div>
        ))}
      </div>
      {primaryId && (
        <p className="text-primary text-xs font-medium">
          Chemin principal : /{byId.get(primaryId)?.path}
        </p>
      )}
      {validationError && (
        <p
          id="categoryIds-error"
          className="text-destructive text-sm"
          role="alert"
        >
          {validationError}
        </p>
      )}
      <details className="rounded-xl border p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          Catégories supplémentaires ({additionalIds.size})
        </summary>
        <div className="mt-4 grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
          {categories.map((category) => (
            <label
              key={category.id}
              className="hover:bg-muted flex items-center gap-3 rounded-lg px-3 py-2 text-sm"
            >
              <input
                type="checkbox"
                checked={additionalIds.has(category.id)}
                disabled={category.id === primaryId}
                onChange={(event) =>
                  setAdditionalIds((current) => {
                    const copy = new Set(current);
                    if (event.target.checked) copy.add(category.id);
                    else copy.delete(category.id);
                    return copy;
                  })
                }
                className="accent-primary size-4"
              />
              <span className="truncate">
                {"— ".repeat(category.depth)}
                {category.name}
              </span>
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}
