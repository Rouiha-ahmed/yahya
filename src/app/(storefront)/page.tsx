import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ProductCard } from "@/components/storefront/product-card";
import { cn } from "@/lib/utils";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

const trustItems: Array<{
  icon: LucideIcon;
  title: string;
  description: string;
}> = [
  {
    icon: Truck,
    title: "Livraison nationale",
    description: "Partout au Maroc",
  },
  {
    icon: PackageCheck,
    title: "Paiement à la livraison",
    description: "Payez à la réception",
  },
  {
    icon: ShieldCheck,
    title: "Commande sécurisée",
    description: "Vos données sont protégées",
  },
  {
    icon: BadgeCheck,
    title: "Service attentif",
    description: "Une équipe à votre écoute",
  },
];

async function getHomepageData() {
  const now = new Date();
  const [settings, products, banners] = await Promise.all([
    db.storeSettings.findUnique({ where: { key: "default" } }),
    db.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      take: 4,
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: {
          where: { isActive: true },
          select: { stockQuantity: true },
        },
      },
    }),
    db.banner.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: { sortOrder: "asc" },
      take: 1,
    }),
  ]);
  return { settings, products, banner: banners[0] };
}

export default async function HomePage() {
  const { settings, products, banner } = await getHomepageData();

  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#f3f3ed] text-[#101a17]">
        <div className="pointer-events-none absolute inset-0 -z-10 [background-image:linear-gradient(to_right,#0f766e0a_1px,transparent_1px),linear-gradient(to_bottom,#0f766e0a_1px,transparent_1px)] [background-size:38px_38px] opacity-60" />
        <div className="pointer-events-none absolute -top-48 -left-40 -z-10 size-[520px] rounded-full bg-[#d9ece5] blur-3xl" />
        <div className="pointer-events-none absolute -right-32 -bottom-64 -z-10 size-[620px] rounded-full bg-[#d6e4dd] blur-3xl" />

        <div className="mx-auto grid min-h-[680px] max-w-7xl items-center gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1.02fr_.98fr] lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#153c32]/10 bg-white/70 px-4 py-2 shadow-sm backdrop-blur">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#0f766e] opacity-40" />
                <span className="relative inline-flex size-2 rounded-full bg-[#0f766e]" />
              </span>
              <span className="text-[11px] font-bold tracking-[0.19em] text-[#245f52] uppercase">
                {settings?.storeName ?? "Glow"} · Maroc
              </span>
            </div>

            <h1 className="font-display mt-7 text-[clamp(3.3rem,6vw,5.5rem)] leading-[0.96] font-extrabold tracking-[-0.055em]">
              Le beau et le pratique,{" "}
              <span className="relative mt-2 inline-block text-[#0f766e]">
                choisis pour vous.
                <span className="absolute right-0 -bottom-2 h-1.5 w-2/3 rounded-full bg-[#e1b64b]" />
              </span>
            </h1>

            <p className="mt-8 max-w-xl text-base leading-7 text-[#586660] sm:text-lg sm:leading-8">
              Une sélection premium du quotidien, choisie avec soin et livrée à
              votre porte. Commandez simplement, payez à la réception.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/products"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "group h-13 rounded-full bg-[#101a17] px-7 text-white shadow-xl shadow-[#101a17]/15 hover:bg-[#183027]",
                )}
              >
                Découvrir la sélection
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/track-order"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-13 rounded-full border-[#153c32]/20 bg-white/60 px-7 backdrop-blur hover:bg-white",
                )}
              >
                Suivre une commande
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-[#153c32]/10 pt-6 text-xs font-semibold text-[#52615b]">
              <span className="flex items-center gap-2">
                <Truck className="size-4 text-[#0f766e]" /> Livraison nationale
              </span>
              <span className="flex items-center gap-2">
                <PackageCheck className="size-4 text-[#0f766e]" /> Paiement à la
                livraison
              </span>
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-[#0f766e]" /> Achat sécurisé
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[560px] lg:justify-self-end">
            <div className="absolute inset-5 translate-x-3 translate-y-3 rotate-3 rounded-[2.75rem] border border-[#0f766e]/15 bg-[#bcd8cd]" />
            <div className="relative min-h-[560px] overflow-hidden rounded-[2.75rem] bg-[#0b1512] p-4 shadow-[0_35px_90px_-35px_rgba(10,35,28,0.55)] sm:p-5">
              {banner && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={banner.imageUrl}
                    alt=""
                    className="absolute inset-0 size-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#07100d] via-[#07100d]/30 to-transparent" />
                </>
              )}

              <div className="relative flex min-h-[520px] flex-col justify-between overflow-hidden rounded-[2rem] border border-white/15 p-5 sm:p-7">
                <div className="flex items-center justify-between text-white">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-[10px] font-bold tracking-[0.16em] uppercase backdrop-blur">
                    <ShoppingBag className="size-3.5 text-[#e1b64b]" />{" "}
                    Sélection premium
                  </span>
                  <span className="flex size-10 items-center justify-center rounded-full border border-white/15 bg-white/10 backdrop-blur">
                    <Sparkles className="size-4 text-[#e1b64b]" />
                  </span>
                </div>

                {!banner && (
                  <div className="relative mx-auto flex aspect-square w-[72%] max-w-[320px] items-center justify-center">
                    <div className="absolute inset-0 rounded-full border border-white/10" />
                    <div className="absolute inset-[13%] rounded-full border border-[#5db9a5]/30" />
                    <div className="absolute inset-[25%] rounded-full bg-[#153c32] shadow-[0_0_80px_rgba(61,160,138,0.25)]" />
                    <div className="relative flex size-28 rotate-6 flex-col items-center justify-center rounded-[2rem] bg-[#f5f0e5] text-[#102019] shadow-2xl sm:size-32">
                      <Sparkles className="size-7 text-[#c99625]" />
                      <span className="font-display mt-2 text-xs font-extrabold tracking-[0.18em] uppercase">
                        iGlow
                      </span>
                    </div>
                    <div className="absolute top-[9%] right-0 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-white shadow-xl backdrop-blur-md">
                      <p className="text-[10px] text-white/60">Disponible</p>
                      <p className="mt-0.5 text-xs font-bold">
                        Partout au Maroc
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-[1.6rem] border border-white/15 bg-white/10 p-5 text-white backdrop-blur-md sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.2em] text-[#74cfba] uppercase">
                        {banner ? "À la une" : "Pensé pour votre quotidien"}
                      </p>
                      <p className="font-display mt-2 text-2xl leading-tight font-extrabold sm:text-3xl">
                        {banner?.title ??
                          "De belles trouvailles, sans compromis."}
                      </p>
                      <p className="mt-3 max-w-sm text-sm leading-6 text-white/65">
                        {banner?.subtitle ??
                          "Qualité choisie, livraison fiable et paiement sans stress."}
                      </p>
                    </div>
                    <span className="hidden size-11 shrink-0 items-center justify-center rounded-full bg-[#e1b64b] text-[#101a17] sm:flex">
                      <ArrowRight className="size-5" />
                    </span>
                  </div>
                  {banner?.linkUrl && (
                    <Link
                      href={banner.linkUrl}
                      className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#8fe1ce]"
                    >
                      Découvrir <ArrowRight className="size-4" />
                    </Link>
                  )}
                </div>
              </div>
            </div>

            <div className="absolute -bottom-5 -left-4 hidden items-center gap-3 rounded-2xl border border-[#153c32]/10 bg-white p-4 shadow-xl sm:flex">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#e5f2ed] text-[#0f766e]">
                <MapPin className="size-5" />
              </span>
              <div>
                <p className="text-[10px] text-[#6c7873]">Livraison</p>
                <p className="text-xs font-bold text-[#16231e]">
                  Partout au Maroc
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-primary text-xs font-bold tracking-[0.18em] uppercase">
              Notre sélection
            </p>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Produits à découvrir
            </h2>
          </div>
          <Link
            href="/products"
            className="text-primary hidden items-center gap-2 text-sm font-semibold sm:flex"
          >
            Tout voir <ArrowRight className="size-4" />
          </Link>
        </div>
        {products.length ? (
          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-muted-foreground mt-9 rounded-2xl border border-dashed p-10 text-center text-sm">
            La première sélection sera bientôt disponible.
          </div>
        )}
      </section>

      <section className="bg-card border-y">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {trustItems.map(({ icon: Icon, title, description }) => (
            <div key={title} className="flex gap-4">
              <div className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-xl">
                <Icon className="size-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">{title}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
