"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Edit3,
  Folder,
  FolderPlus,
  LoaderCircle,
  MoreHorizontal,
  Move,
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
  relocateCategoryAction,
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
import { StoreImage } from "@/components/ui/store-image";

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
  const [moving, setMoving] = useState<CategoryTreeNode | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const categories = useMemo(() => flatten(tree), [tree]);
  const filteredTree = useMemo(
    () => filterTree(tree, query.trim().toLocaleLowerCase("fr"), status),
    [tree, query, status],
  );

  useEffect(() => {
    const saved = sessionStorage.getItem("glow-category-tree-expanded");
    const frame = requestAnimationFrame(() => {
      if (saved) {
        try {
          setExpanded(new Set(JSON.parse(saved) as string[]));
          return;
        } catch {
          sessionStorage.removeItem("glow-category-tree-expanded");
        }
      }
      setExpanded(new Set(tree.map((node) => node.id)));
    });
    return () => cancelAnimationFrame(frame);
  }, [tree]);

  function setExpandedIds(next: Set<string>) {
    setExpanded(next);
    sessionStorage.setItem(
      "glow-category-tree-expanded",
      JSON.stringify([...next]),
    );
  }

  function toggleExpanded(id: string) {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedIds(next);
  }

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
    <div className="space-y-2" role="group">
      {nodes.map((category) => {
        const hasChildren = category.children.length > 0;
        const opened =
          Boolean(query) || status !== "all" || expanded.has(category.id);
        return (
          <div
            key={category.id}
            role="treeitem"
            aria-selected="false"
            aria-expanded={hasChildren ? opened : undefined}
          >
            <div
              draggable
              onDragStart={() => setDraggedId(category.id)}
              onDragEnd={() => setDraggedId(null)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (!draggedId || draggedId === category.id) return;
                const dragged = categories.find(
                  (item) => item.id === draggedId,
                );
                if (!dragged || descendantIds(dragged).has(category.id)) {
                  toast.error("Ce déplacement créerait une boucle.");
                  return;
                }
                const data = new FormData();
                data.set("id", draggedId);
                data.set("parentId", category.id);
                data.set("position", String(category.children.length));
                run(() => relocateCategoryAction(data));
              }}
              className="bg-card hover:border-primary/40 relative flex items-center gap-3 rounded-xl border p-3 transition"
              style={{ marginLeft: `${Math.min(category.depth, 8) * 24}px` }}
            >
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleExpanded(category.id)}
                  className="hover:bg-muted grid size-8 shrink-0 place-items-center rounded-lg"
                  aria-label={opened ? "Replier" : "Déplier"}
                >
                  <ChevronRight
                    className={`size-4 transition ${opened ? "rotate-90" : ""}`}
                  />
                </button>
              ) : (
                <span className="size-8 shrink-0" />
              )}
              <div className="bg-muted relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg">
                {category.imageUrl ? (
                  <StoreImage
                    src={category.imageUrl}
                    alt=""
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                ) : (
                  <Folder className="text-muted-foreground size-5" />
                )}
              </div>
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
                </div>
                <p className="text-muted-foreground mt-1 truncate text-xs">
                  /{category.path} · {category.productCount} direct ·{" "}
                  {category.totalProductCount} avec descendants
                </p>
              </div>
              <div className="relative">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    setMenuId(menuId === category.id ? null : category.id)
                  }
                  aria-label={`Actions pour ${category.name}`}
                  aria-expanded={menuId === category.id}
                >
                  <MoreHorizontal className="size-5" />
                </Button>
                {menuId === category.id && (
                  <div className="bg-popover absolute top-11 right-0 z-20 w-56 rounded-xl border p-1.5 shadow-xl">
                    <button
                      type="button"
                      className="hover:bg-muted flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm"
                      onClick={() => {
                        setEditor({ mode: "edit", category });
                        setMenuId(null);
                      }}
                    >
                      <Edit3 className="size-4" /> Modifier
                    </button>
                    <button
                      type="button"
                      className="hover:bg-muted flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm"
                      onClick={() => {
                        setEditor({ mode: "create", parentId: category.id });
                        setMenuId(null);
                      }}
                    >
                      <FolderPlus className="size-4" /> Ajouter un enfant
                    </button>
                    <button
                      type="button"
                      className="hover:bg-muted flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm"
                      onClick={() => {
                        setMoving(category);
                        setMenuId(null);
                      }}
                    >
                      <Move className="size-4" /> Déplacer / positionner
                    </button>
                    {(["up", "down"] as const).map((direction) => (
                      <button
                        key={direction}
                        type="button"
                        disabled={pending}
                        className="hover:bg-muted flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm"
                        onClick={() => {
                          const data = new FormData();
                          data.set("id", category.id);
                          data.set("direction", direction);
                          setMenuId(null);
                          run(() => moveCategoryAction(data));
                        }}
                      >
                        {direction === "up" ? (
                          <ArrowUp className="size-4" />
                        ) : (
                          <ArrowDown className="size-4" />
                        )}
                        {direction === "up" ? "Monter" : "Descendre"}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="hover:bg-muted flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm"
                      onClick={() => {
                        const data = new FormData();
                        data.set("id", category.id);
                        setMenuId(null);
                        run(() => toggleCategoryAction(data));
                      }}
                    >
                      {category.isActive ? "Désactiver" : "Activer"}
                    </button>
                    <button
                      type="button"
                      className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm"
                      onClick={() => {
                        setDeleting(category);
                        setMenuId(null);
                      }}
                    >
                      <Trash2 className="size-4" /> Supprimer
                    </button>
                  </div>
                )}
              </div>
            </div>
            {hasChildren && opened && (
              <div className="border-border/70 mt-2 border-l border-dashed">
                {renderNodes(category.children)}
              </div>
            )}
          </div>
        );
      })}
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
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setExpandedIds(new Set(categories.map((item) => item.id)))
              }
            >
              Tout déplier
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setExpandedIds(new Set())}
            >
              Tout replier
            </Button>
            <Button
              onClick={() => setEditor({ mode: "create", parentId: null })}
            >
              <Plus className="size-4" /> Nouvelle catégorie racine
            </Button>
          </div>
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
          <div role="tree" aria-label="Arborescence des catégories">
            {renderNodes(filteredTree)}
          </div>
        ) : (
          <div className="text-muted-foreground rounded-2xl border border-dashed p-14 text-center text-sm">
            Aucune catégorie ne correspond à ces filtres.
          </div>
        )}
      </div>

      {moving && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Déplacer la catégorie"
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
        >
          <form
            action={(formData) =>
              run(
                () => relocateCategoryAction(formData),
                () => setMoving(null),
              )
            }
            className="bg-background w-full max-w-lg space-y-5 rounded-2xl border p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">Déplacer {moving.name}</h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  Choisissez le parent et la position parmi ses enfants.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMoving(null)}
              >
                <X className="size-5" />
              </Button>
            </div>
            <input type="hidden" name="id" value={moving.id} />
            <div className="space-y-2">
              <Label htmlFor="move-parent">Catégorie parente</Label>
              <Select
                id="move-parent"
                name="parentId"
                defaultValue={moving.parentId ?? ""}
              >
                <option value="">Aucune — catégorie racine</option>
                {categories
                  .filter((item) => !descendantIds(moving).has(item.id))
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {"— ".repeat(item.depth)}
                      {item.name}
                    </option>
                  ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="move-position">Position (0 = première)</Label>
              <Input
                id="move-position"
                name="position"
                type="number"
                min="0"
                defaultValue={moving.sortOrder}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMoving(null)}
              >
                Annuler
              </Button>
              <Button disabled={pending}>
                {pending ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Move className="size-4" />
                )}{" "}
                Déplacer
              </Button>
            </div>
          </form>
        </div>
      )}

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
