"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  PackageCheck,
  Pencil,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  adjustInventoryAction,
  updateLowStockThresholdAction,
} from "@/features/inventory/actions";
import { movementLabels } from "@/features/inventory/service";
import { formatCasablancaDate, formatMoney } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StoreImage } from "@/components/ui/store-image";
import { cn } from "@/lib/utils";

export type InventoryLine = {
  id: string;
  productId: string;
  productName: string;
  variantId: string | null;
  variantName: string | null;
  sku: string;
  categoryId: string | null;
  categoryName: string;
  imageUrl: string;
  stock: number;
  threshold: number;
  unitCost: number | null;
};

type Movement = {
  id: string;
  productName: string;
  variantName: string | null;
  sku: string;
  type: keyof typeof movementLabels;
  quantity: number;
  quantityBefore: number | null;
  quantityAfter: number | null;
  reason: string | null;
  reference: string | null;
  actorName: string;
  createdAt: string;
};

const PAGE_SIZE = 12;

function stockStatus(line: InventoryLine) {
  if (line.stock === 0) return "out";
  if (line.stock <= line.threshold) return "low";
  return "ok";
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
      role="presentation"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-modal-title"
        className="bg-card max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border p-6 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="inventory-modal-title" className="text-xl font-bold">
            {title}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Fermer"
          >
            <X className="size-5" />
          </Button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function InventoryDashboard({
  lines,
  movements,
}: {
  lines: InventoryLine[];
  movements: Movement[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("name");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<InventoryLine | null>(null);
  const [adjustmentKey, setAdjustmentKey] = useState("");
  const [thresholdLine, setThresholdLine] = useState<InventoryLine | null>(
    null,
  );
  const [pending, startTransition] = useTransition();
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyType, setHistoryType] = useState("all");
  const [historyActor, setHistoryActor] = useState("all");
  const [historyFrom, setHistoryFrom] = useState("");
  const [historyTo, setHistoryTo] = useState("");

  const categories = useMemo(
    () =>
      Array.from(
        new Map(
          lines.map((line) => [line.categoryId ?? "none", line.categoryName]),
        ).entries(),
      ),
    [lines],
  );
  const actors = useMemo(
    () =>
      Array.from(
        new Set(movements.map((movement) => movement.actorName)),
      ).sort(),
    [movements],
  );
  const stats = useMemo(
    () => ({
      units: lines.reduce((sum, line) => sum + line.stock, 0),
      value: lines.reduce(
        (sum, line) => sum + line.stock * (line.unitCost ?? 0),
        0,
      ),
      low: lines.filter((line) => stockStatus(line) === "low").length,
      out: lines.filter((line) => stockStatus(line) === "out").length,
    }),
    [lines],
  );
  const statCards = [
    {
      Icon: Boxes,
      label: "Unités en stock",
      value: stats.units.toLocaleString("fr-MA"),
    },
    {
      Icon: PackageCheck,
      label: "Valeur au coût",
      value: formatMoney(stats.value),
    },
    { Icon: AlertTriangle, label: "Stocks faibles", value: String(stats.low) },
    { Icon: History, label: "Ruptures", value: String(stats.out) },
  ];
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fr");
    return lines
      .filter(
        (line) =>
          !normalized ||
          `${line.productName} ${line.variantName ?? ""} ${line.sku}`
            .toLocaleLowerCase("fr")
            .includes(normalized),
      )
      .filter(
        (line) =>
          category === "all" || (line.categoryId ?? "none") === category,
      )
      .filter((line) => status === "all" || stockStatus(line) === status)
      .sort((a, b) =>
        sort === "stock-asc"
          ? a.stock - b.stock
          : sort === "stock-desc"
            ? b.stock - a.stock
            : a.productName.localeCompare(b.productName, "fr"),
      );
  }, [lines, query, category, status, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const filteredMovements = useMemo(
    () =>
      movements.filter((movement) => {
        const normalized = historyQuery.trim().toLocaleLowerCase("fr");
        const date = movement.createdAt.slice(0, 10);
        return (
          (!normalized ||
            `${movement.productName} ${movement.variantName ?? ""} ${movement.sku} ${movement.reference ?? ""}`
              .toLocaleLowerCase("fr")
              .includes(normalized)) &&
          (historyType === "all" || movement.type === historyType) &&
          (historyActor === "all" || movement.actorName === historyActor) &&
          (!historyFrom || date >= historyFrom) &&
          (!historyTo || date <= historyTo)
        );
      }),
    [
      movements,
      historyQuery,
      historyType,
      historyActor,
      historyFrom,
      historyTo,
    ],
  );

  function submitAdjustment(formData: FormData) {
    startTransition(async () => {
      const result = await adjustInventoryAction(formData);
      if (result.error) {
        toast.error(result.error, {
          description: Object.values(result.fieldErrors ?? {}).flat()[0],
        });
        return;
      }
      toast.success(result.success);
      setSelected(null);
    });
  }
  function submitThreshold(formData: FormData) {
    startTransition(async () => {
      const result = await updateLowStockThresholdAction(formData);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      setThresholdLine(null);
    });
  }
  function openAdjustment(line: InventoryLine) {
    setAdjustmentKey(crypto.randomUUID());
    setSelected(line);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">Catalogue</p>
          <h1 className="font-display text-3xl font-extrabold">Inventaire</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Stocks, seuils et traçabilité des mouvements.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/api/admin/inventory/export"
            className={buttonVariants({ variant: "outline" })}
          >
            <Download className="size-4" /> Exporter CSV
          </Link>
          <Button
            onClick={() => lines[0] && openAdjustment(lines[0])}
            disabled={!lines.length}
          >
            <SlidersHorizontal className="size-4" /> Ajuster le stock
          </Button>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ Icon, label, value }) => (
          <div key={String(label)} className="bg-card rounded-2xl border p-5">
            <div className="text-muted-foreground mb-3 flex items-center gap-2 text-sm">
              <Icon className="text-primary size-4" />
              {label}
            </div>
            <p className="text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <section className="bg-card overflow-hidden rounded-2xl border">
        <div className="grid gap-3 border-b p-4 lg:grid-cols-[minmax(220px,1fr)_220px_180px_180px]">
          <label className="relative">
            <Search className="text-muted-foreground absolute top-3 left-3 size-4" />
            <Input
              className="pl-10"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Produit, variante ou SKU…"
            />
          </label>
          <Select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">Toutes les catégories</option>
            {categories.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">Tous les statuts</option>
            <option value="ok">En stock</option>
            <option value="low">Stock faible</option>
            <option value="out">Rupture</option>
          </Select>
          <Select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="name">Nom A–Z</option>
            <option value="stock-asc">Stock croissant</option>
            <option value="stock-desc">Stock décroissant</option>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs">
              <tr>
                <th className="p-4">Produit</th>
                <th className="p-4">Catégorie</th>
                <th className="p-4">Variante</th>
                <th className="p-4">Stock</th>
                <th className="p-4">Seuil</th>
                <th className="p-4">Statut</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((line) => {
                const lineStatus = stockStatus(line);
                return (
                  <tr key={line.id} className="border-t">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="bg-muted relative size-11 shrink-0 overflow-hidden rounded-lg">
                          <StoreImage
                            src={line.imageUrl}
                            alt=""
                            fill
                            sizes="44px"
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-semibold">{line.productName}</p>
                          <p className="text-muted-foreground text-xs">
                            {line.sku}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="text-muted-foreground p-4">
                      {line.categoryName}
                    </td>
                    <td className="p-4">{line.variantName ?? "—"}</td>
                    <td className="p-4 text-base font-bold">{line.stock}</td>
                    <td className="p-4">{line.threshold}</td>
                    <td className="p-4">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-xs font-semibold",
                          lineStatus === "ok" && "bg-primary/10 text-primary",
                          lineStatus === "low" &&
                            "bg-amber-500/15 text-amber-600",
                          lineStatus === "out" &&
                            "bg-destructive/10 text-destructive",
                        )}
                      >
                        {lineStatus === "ok"
                          ? "En stock"
                          : lineStatus === "low"
                            ? "Stock faible"
                            : "Rupture"}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setThresholdLine(line)}
                        >
                          <Pencil className="size-3.5" /> Seuil
                        </Button>
                        <Button size="sm" onClick={() => openAdjustment(line)}>
                          Ajuster
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!visible.length && (
          <p className="text-muted-foreground p-10 text-center text-sm">
            Aucune ligne de stock ne correspond aux filtres.
          </p>
        )}
        <div className="flex items-center justify-between border-t p-4 text-sm">
          <span className="text-muted-foreground">
            {filtered.length} ligne(s)
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="outline"
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => value - 1)}
              aria-label="Page précédente"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span>
              {currentPage} / {pageCount}
            </span>
            <Button
              size="icon"
              variant="outline"
              disabled={currentPage >= pageCount}
              onClick={() => setPage((value) => value + 1)}
              aria-label="Page suivante"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </section>
      <section className="bg-card overflow-hidden rounded-2xl border">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
          <div>
            <h2 className="font-semibold">Historique des mouvements</h2>
            <p className="text-muted-foreground text-xs">
              Avant, variation et solde après chaque opération.
            </p>
          </div>
          <Link
            href="/api/admin/inventory/movements/export"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Download className="size-4" /> Exporter
          </Link>
        </div>
        <div className="grid gap-3 border-b p-4 md:grid-cols-2 xl:grid-cols-5">
          <Input
            value={historyQuery}
            onChange={(event) => setHistoryQuery(event.target.value)}
            placeholder="Produit, SKU, commande…"
          />
          <Select
            value={historyType}
            onChange={(event) => setHistoryType(event.target.value)}
          >
            <option value="all">Tous les types</option>
            {Object.entries(movementLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            value={historyActor}
            onChange={(event) => setHistoryActor(event.target.value)}
          >
            <option value="all">Tous les auteurs</option>
            {actors.map((actor) => (
              <option key={actor}>{actor}</option>
            ))}
          </Select>
          <Input
            type="date"
            value={historyFrom}
            onChange={(event) => setHistoryFrom(event.target.value)}
            aria-label="Date de début"
          />
          <Input
            type="date"
            value={historyTo}
            onChange={(event) => setHistoryTo(event.target.value)}
            aria-label="Date de fin"
          />
        </div>
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground sticky top-0 text-xs">
              <tr>
                <th className="p-4">Produit</th>
                <th className="p-4">Type</th>
                <th className="p-4">Avant</th>
                <th className="p-4">Variation</th>
                <th className="p-4">Après</th>
                <th className="p-4">Motif / référence</th>
                <th className="p-4">Auteur</th>
                <th className="p-4">Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredMovements.map((movement) => (
                <tr key={movement.id} className="border-t">
                  <td className="p-4">
                    <p className="font-medium">
                      {movement.productName}
                      {movement.variantName ? ` — ${movement.variantName}` : ""}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {movement.sku}
                    </p>
                  </td>
                  <td className="p-4">{movementLabels[movement.type]}</td>
                  <td className="p-4">{movement.quantityBefore ?? "—"}</td>
                  <td
                    className={cn(
                      "p-4 font-bold",
                      movement.quantity > 0
                        ? "text-primary"
                        : "text-destructive",
                    )}
                  >
                    {movement.quantity > 0 ? "+" : ""}
                    {movement.quantity}
                  </td>
                  <td className="p-4">{movement.quantityAfter ?? "—"}</td>
                  <td className="p-4">
                    <p>{movement.reason ?? "—"}</p>
                    <p className="text-muted-foreground text-xs">
                      {movement.reference ?? ""}
                    </p>
                  </td>
                  <td className="p-4">{movement.actorName}</td>
                  <td className="text-muted-foreground p-4 text-xs">
                    {formatCasablancaDate(movement.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filteredMovements.length && (
          <p className="text-muted-foreground p-10 text-center text-sm">
            Aucun mouvement.
          </p>
        )}
      </section>
      {selected && (
        <Modal title="Ajuster le stock" onClose={() => setSelected(null)}>
          <form action={submitAdjustment} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Produit / variante
              </label>
              <Select
                value={selected.id}
                onChange={(event) =>
                  setSelected(
                    lines.find((line) => line.id === event.target.value) ??
                      selected,
                  )
                }
              >
                {lines.map((line) => (
                  <option key={line.id} value={line.id}>
                    {line.productName}
                    {line.variantName ? ` — ${line.variantName}` : ""} ·{" "}
                    {line.sku}
                  </option>
                ))}
              </Select>
            </div>
            <input type="hidden" name="productId" value={selected.productId} />
            <input
              type="hidden"
              name="variantId"
              value={selected.variantId ?? ""}
            />
            <input type="hidden" name="idempotencyKey" value={adjustmentKey} />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium">Type</label>
                <Select name="kind" required>
                  <option value="ENTRY">Entrée</option>
                  <option value="EXIT">Sortie</option>
                  <option value="ADJUSTMENT">Correction (+/−)</option>
                  <option value="RETURN">Retour client</option>
                  <option value="DAMAGE">Endommagé</option>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Quantité
                </label>
                <Input
                  name="quantity"
                  type="number"
                  required
                  placeholder="Ex. 5 ou -2"
                />
              </div>
            </div>
            <div className="bg-muted/40 grid grid-cols-2 gap-4 rounded-xl p-4 text-sm">
              <span>
                Stock actuel{" "}
                <strong className="block text-lg">{selected.stock}</strong>
              </span>
              <span>
                Seuil faible{" "}
                <strong className="block text-lg">{selected.threshold}</strong>
              </span>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Motif</label>
              <Input
                name="reason"
                minLength={3}
                required
                placeholder="Réception fournisseur, correction…"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Référence (facultatif)
              </label>
              <Input name="reference" placeholder="Bon de livraison, ticket…" />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelected(null)}
              >
                Annuler
              </Button>
              <Button disabled={pending}>
                {pending ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {thresholdLine && (
        <Modal
          title="Modifier le seuil d’alerte"
          onClose={() => setThresholdLine(null)}
        >
          <form action={submitThreshold} className="space-y-4">
            <p className="text-sm font-medium">
              {thresholdLine.productName}
              {thresholdLine.variantName
                ? ` — ${thresholdLine.variantName}`
                : ""}
            </p>
            <input
              type="hidden"
              name="productId"
              value={thresholdLine.productId}
            />
            <input
              type="hidden"
              name="variantId"
              value={thresholdLine.variantId ?? ""}
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Alerter à partir de
              </label>
              <Input
                name="threshold"
                type="number"
                min="0"
                defaultValue={thresholdLine.threshold}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setThresholdLine(null)}
              >
                Annuler
              </Button>
              <Button disabled={pending}>Mettre à jour</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
