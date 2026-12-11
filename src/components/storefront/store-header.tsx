"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { APP_NAME } from "@/lib/constants";
import { CartIndicator } from "@/components/storefront/cart-indicator";
import { StoreImage } from "@/components/ui/store-image";

type NavCategory = {
  id: string;
  name: string;
  path: string;
  children: NavCategory[];
};

function CategoryLinks({
  categories,
  onNavigate,
  depth = 0,
}: {
  categories: NavCategory[];
  onNavigate?: () => void;
  depth?: number;
}) {
  return categories.map((category) => (
    <div key={category.id} style={{ paddingLeft: `${depth * 10}px` }}>
      <Link
        href={`/${category.path}`}
        onClick={onNavigate}
        className="text-muted-foreground hover:text-primary block py-1 text-xs"
      >
        {category.name}
      </Link>
      {category.children.length > 0 && (
        <CategoryLinks
          categories={category.children}
          onNavigate={onNavigate}
          depth={depth + 1}
        />
      )}
    </div>
  ));
}

export function StoreHeader({
  storeName = APP_NAME,
  logoUrl,
  announcement = "Livraison partout au Maroc · Paiement à la livraison",
  categories = [],
}: {
  storeName?: string;
  logoUrl?: string | null;
  announcement?: string | null;
  categories?: NavCategory[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const resolvedLogoUrl = logoUrl || "/iglow-logo.jpeg";

  return (
    <>
      <div className="bg-foreground text-background px-4 py-2 text-center text-xs font-medium tracking-wide">
        {announcement || "Livraison partout au Maroc · Paiement à la livraison"}
      </div>
      <header className="bg-background/95 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex size-10 items-center justify-center md:hidden"
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <Link
            href="/"
            className="relative block h-12 w-36 shrink-0 sm:w-40"
            aria-label={`${storeName} — Accueil`}
          >
            <StoreImage
              src={resolvedLogoUrl}
              alt={`${storeName} logo`}
              fill
              sizes="(min-width: 640px) 160px, 144px"
              className="object-contain"
            />
          </Link>
          <nav
            className="hidden items-center gap-7 text-sm font-medium md:flex"
            aria-label="Navigation principale"
          >
            <Link href="/" className="text-primary">
              Accueil
            </Link>
            <Link href="/products" className="hover:text-primary transition">
              Produits
            </Link>
            {categories.map((category) => (
              <div key={category.id} className="group relative py-7">
                <Link
                  href={`/${category.path}`}
                  className="hover:text-primary flex items-center gap-1 transition"
                >
                  {category.name}
                  {category.children.length > 0 && (
                    <ChevronDown className="size-3.5" />
                  )}
                </Link>
                {category.children.length > 0 && (
                  <div className="bg-background invisible absolute top-full left-1/2 w-[min(720px,80vw)] -translate-x-1/2 rounded-b-2xl border border-t-0 p-6 opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100">
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {category.children.map((child) => (
                        <div key={child.id}>
                          <Link
                            href={`/${child.path}`}
                            className="hover:text-primary font-semibold"
                          >
                            {child.name}
                          </Link>
                          {child.children.length > 0 && (
                            <div className="mt-2 grid gap-0.5">
                              <CategoryLinks categories={child.children} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
            <Link href="/about" className="hover:text-primary transition">
              À propos
            </Link>
            <Link href="/contact" className="hover:text-primary transition">
              Contact
            </Link>
          </nav>
          <div className="flex items-center gap-1">
            <Link
              href="/search"
              className="inline-flex size-10 items-center justify-center"
              aria-label="Rechercher"
            >
              <Search className="size-5" />
            </Link>
            <CartIndicator />
          </div>
        </div>
        {menuOpen && (
          <nav className="bg-background grid gap-1 border-t p-4 text-sm font-medium md:hidden">
            <Link
              onClick={() => setMenuOpen(false)}
              href="/products"
              className="hover:bg-muted rounded-lg px-3 py-2"
            >
              Produits
            </Link>
            {categories.map((category) => (
              <details
                key={category.id}
                className="rounded-lg border px-3 py-2"
              >
                <summary className="cursor-pointer font-semibold">
                  {category.name}
                </summary>
                <div className="mt-2 grid gap-1 border-l pl-3">
                  <Link
                    onClick={() => setMenuOpen(false)}
                    href={`/${category.path}`}
                    className="text-primary py-1"
                  >
                    Tout voir
                  </Link>
                  {category.children.map((child) => (
                    <div key={child.id} className="py-1">
                      <Link
                        onClick={() => setMenuOpen(false)}
                        href={`/${child.path}`}
                        className="font-medium"
                      >
                        {child.name}
                      </Link>
                      {child.children.length > 0 && (
                        <div className="mt-1 grid gap-0.5 pl-3">
                          <CategoryLinks
                            categories={child.children}
                            onNavigate={() => setMenuOpen(false)}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </details>
            ))}
            <Link
              onClick={() => setMenuOpen(false)}
              href="/about"
              className="hover:bg-muted rounded-lg px-3 py-2"
            >
              À propos
            </Link>
            <Link
              onClick={() => setMenuOpen(false)}
              href="/contact"
              className="hover:bg-muted rounded-lg px-3 py-2"
            >
              Contact
            </Link>
            <Link
              onClick={() => setMenuOpen(false)}
              href="/track-order"
              className="hover:bg-muted rounded-lg px-3 py-2"
            >
              Suivre ma commande
            </Link>
          </nav>
        )}
      </header>
    </>
  );
}
