"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Edit3,
  FolderPlus,
  LoaderCircle,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { CategoryTreeNode } from "@/features/categories/service";
import {
  createCategoryAction,
  deleteCategoryAction,
  moveCategoryAction,
  toggleCategoryAction,
  updateCategoryAction,
} from "@/features/categories/actions";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type EditorState =
  | { mode: "create"; parentId: string | null }
  | { mode: "edit"; category: CategoryTreeNode };

function flatten(nodes: readonly CategoryTreeNode[]): CategoryTreeNode[] {
  return nodes.flatMap((node) => [node, ...flatten(node.children)]);
}

function descendantIds(category: CategoryTreeNode) {
  return new Set(flatten([category]).map((item) => item.id));
}

function filterTree(
  nodes: readonly CategoryTreeNode[],
  query: string,
  status: string,
): CategoryTreeNode[] {
  return nodes.flatMap((node) => {
    const children = filterTree(node.children, query, status);
    const matchesQuery =
      !query ||
      node.name.toLocaleLowerCase("fr").includes(query) ||
      node.slug.toLocaleLowerCase("fr").includes(query) ||
      node.path.toLocaleLowerCase("fr").includes(query);
    const matchesStatus =
      status === "all" ||
      (status === "active" ? node.isActive : !node.isActive);
    return (matchesQuery && matchesStatus) || children.length
      ? [{ ...node, children }]
      : [];
  });
}

export function CategoryManager({ tree }: { tree: CategoryTreeNode[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleting, setDeleting] = useState<CategoryTreeNode | null>(null);
  const [pending, startTransition] = useTransition();
  const categories = useMemo(() => flatten(tree), [tree]);
  const filteredTree = useMemo(
    () => filterTree(tree, query.trim().toLocaleLowerCase("fr"), status),
    [tree, query, status],
  );

  function run(
    mutation: () => Promise<{ error?: string; success?: string }>,
    onSuccess?: () => void,
  ) {
    startTransition(async () => {
      const result = await mutation();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success ?? "Modification enregistrée.");
      onSuccess?.();
      router.refresh();
    });
  }

  function submitEditor(formData: FormData) {
    if (!editor) return;
    run(
      () =>
        editor.mode === "create"
          ? createCategoryAction({}, formData)
          : updateCategoryAction({}, formData),
      () => setEditor(null),
    );
  }

  const renderNodes = (nodes: readonly CategoryTreeNode[]) => (
    <div className="space-y-2">
      {nodes.map((category) => (
        <details
          key={category.id}
          open={category.depth < 1 || Boolean(query)}
          className="group/category relative"
        >
          {category.children.length > 0 && (
            <summary
              className="hover:bg-muted absolute top-3 z-10 flex size-8 cursor-pointer list-none items-center justify-center rounded-lg [&::-webkit-details-marker]:hidden"
              style={{ left: `${Math.min(category.depth, 5) * 20 + 12}px` }}
            >
              <ChevronRight className="size-4 transition group-open/category:rotate-90" />
              <span className="sr-only">Afficher les sous-catégories</span>
            </summary>
          )}
          <div
            className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3 sm:flex-nowrap"
            style={{ marginLeft: `${Math.min(category.depth, 5) * 20}px` }}
          >
            <span className="size-8 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate font-semibold">{category.name}</p>
                <Badge
                  className={
                    category.isActive ? "bg-primary/10 text-primary" : ""
                  }
                >
                  {category.isActive ? "Active" : "Inactive"}
                </Badge>
                <span className="text-muted-foreground bg-muted rounded-md px-2 py-0.5 text-[11px]">
                  niveau {category.depth + 1}
                </span>
              </div>
              <p className="text-muted-foreground mt-1 truncate text-xs">
                /{category.path} · {category.productCount} direct ·{" "}
                {category.totalProductCount} avec descendants
              </p>
            </div>
            <div className="ml-11 flex flex-wrap items-center gap-1 sm:ml-0">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                title="Ajouter une sous-catégorie"
                onClick={() =>
                  setEditor({ mode: "create", parentId: category.id })
                }
              >
                <FolderPlus className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                title="Monter"
                disabled={pending}
                onClick={() => {
                  const data = new FormData();
                  data.set("id", category.id);
                  data.set("direction", "up");
                  run(() => moveCategoryAction(data));
                }}
              >
                <ArrowUp className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                title="Descendre"
                disabled={pending}
                onClick={() => {
                  const data = new FormData();
                  data.set("id", category.id);
                  data.set("direction", "down");
                  run(() => moveCategoryAction(data));
                }}
              >
                <ArrowDown className="size-4" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => {
                  const data = new FormData();
                  data.set("id", category.id);
                  run(() => toggleCategoryAction(data));
                }}
              >
                {category.isActive ? "Désactiver" : "Activer"}
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                title="Modifier"
                onClick={() => setEditor({ mode: "edit", category })}
              >
                <Edit3 className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="text-destructive"
                title="Supprimer"
                onClick={() => setDeleting(category)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
          {category.children.length > 0 && (
            <div className="mt-2">{renderNodes(category.children)}</div>
          )}
        </details>
      ))}
    </div>
  );

  return (
    <>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-muted-foreground text-sm">
              {categories.length} catégorie{categories.length === 1 ? "" : "s"}
            </p>
          </div>
          <Button onClick={() => setEditor({ mode: "create", parentId: null })}>
            <Plus className="size-4" /> Nouvelle catégorie racine
          </Button>
        </div>
        <div className="bg-card grid gap-3 rounded-2xl border p-4 sm:grid-cols-[1fr_220px]">
          <label className="relative">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher un nom, slug ou chemin…"
              className="pl-10"
            />
          </label>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="all">Tous les statuts</option>
            <option value="active">Actives</option>
            <option value="inactive">Inactives</option>
          </Select>
        </div>
        {filteredTree.length ? (
          renderNodes(filteredTree)
        ) : (
          <div className="text-muted-foreground rounded-2xl border border-dashed p-14 text-center text-sm">
            Aucune catégorie ne correspond à ces filtres.
          </div>
        )}
      </div>

      {editor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            editor.mode === "create"
              ? "Créer une catégorie"
              : "Modifier la catégorie"
          }
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-8"
        >
          <form
            action={submitEditor}
            className="bg-background w-full max-w-3xl rounded-2xl border p-5 shadow-2xl sm:p-7"
          >
            {editor.mode === "edit" && (
              <input type="hidden" name="id" value={editor.category.id} />
            )}
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold">
                  {editor.mode === "create"
                    ? "Nouvelle catégorie"
                    : `Modifier ${editor.category.name}`}
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  Le chemin public est construit automatiquement depuis la
                  hiérarchie.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setEditor(null)}
              >
                <X className="size-5" />
              </Button>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="category-name">Nom</Label>
                <Input
                  id="category-name"
                  name="name"
                  required
                  defaultValue={
                    editor.mode === "edit" ? editor.category.name : ""
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category-name-ar">Nom arabe</Label>
                <Input
                  id="category-name-ar"
                  name="nameAr"
                  dir="rtl"
                  defaultValue={
                    editor.mode === "edit" ? (editor.category.nameAr ?? "") : ""
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category-slug">Slug</Label>
                <Input
                  id="category-slug"
                  name="slug"
                  placeholder="généré automatiquement"
                  defaultValue={
                    editor.mode === "edit" ? editor.category.slug : ""
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category-parent">Catégorie parente</Label>
                <Select
                  id="category-parent"
                  name="parentId"
                  defaultValue={
                    editor.mode === "create"
                      ? (editor.parentId ?? "")
                      : (editor.category.parentId ?? "")
                  }
                >
                  <option value="">Aucune — catégorie racine</option>
                  {categories
                    .filter((item) =>
                      editor.mode === "edit"
                        ? !descendantIds(editor.category).has(item.id)
                        : true,
                    )
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {"— ".repeat(item.depth)}
                        {item.name}
                      </option>
                    ))}
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="category-description">Description</Label>
                <Textarea
                  id="category-description"
                  name="description"
                  defaultValue={
                    editor.mode === "edit"
                      ? (editor.category.description ?? "")
                      : ""
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <ImageUploadField
                  key={
                    editor.mode === "edit"
                      ? editor.category.id
                      : (editor.parentId ?? "root")
                  }
                  initialUrls={
                    editor.mode === "edit" && editor.category.imageUrl
                      ? [editor.category.imageUrl]
                      : []
                  }
                  name="imageUrl"
                  label="Image de la catégorie"
                  multiple={false}
                  scope="categories"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category-seo-title">Titre SEO</Label>
                <Input
                  id="category-seo-title"
                  name="seoTitle"
                  defaultValue={
                    editor.mode === "edit"
                      ? (editor.category.seoTitle ?? "")
                      : ""
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category-sort">Ordre</Label>
                <Input
                  id="category-sort"
                  name="sortOrder"
                  type="number"
                  min="0"
                  defaultValue={
                    editor.mode === "edit" ? editor.category.sortOrder : 0
                  }
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="category-seo-description">
                  Description SEO
                </Label>
                <Textarea
                  id="category-seo-description"
                  name="seoDescription"
                  defaultValue={
                    editor.mode === "edit"
                      ? (editor.category.seoDescription ?? "")
                      : ""
                  }
                />
              </div>
              <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked={
                    editor.mode === "create" || editor.category.isActive
                  }
                  className="accent-primary size-4"
                />
                Catégorie active et visible dans la boutique
              </label>
            </div>
            <div className="mt-7 flex justify-end gap-3 border-t pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditor(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={pending}>
                {pending && <LoaderCircle className="size-4 animate-spin" />}
                {editor.mode === "create" ? "Créer" : "Enregistrer"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {deleting && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirmer la suppression"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            action={(formData) =>
              run(
                () => deleteCategoryAction(formData),
                () => setDeleting(null),
              )
            }
            className="bg-background w-full max-w-lg rounded-2xl border p-6 shadow-2xl"
          >
            <input type="hidden" name="id" value={deleting.id} />
            <h2 className="font-display text-xl font-extrabold">
              Supprimer « {deleting.name} » ?
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              Cette action est définitive. La suppression est bloquée tant que
              ses {deleting.children.length} sous-catégorie(s) ou{" "}
              {deleting.productCount} produit(s) ne sont pas réaffectés.
            </p>
            {(deleting.children.length > 0 || deleting.productCount > 0) && (
              <div className="mt-5 space-y-2">
                <Label htmlFor="replacement-category">Réaffecter vers</Label>
                <Select id="replacement-category" name="replacementId" required>
                  <option value="">Choisir une catégorie…</option>
                  {categories
                    .filter((item) => !descendantIds(deleting).has(item.id))
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {"— ".repeat(item.depth)}
                        {item.name}
                      </option>
                    ))}
                </Select>
              </div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleting(null)}
              >
                Annuler
              </Button>
              <Button type="submit" variant="destructive" disabled={pending}>
                {pending ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                Supprimer
              </Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
