"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Boxes,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  ContactRound,
  LayoutDashboard,
  MessageSquareText,
  Package,
  Palette,
  ScanLine,
  Settings,
  ShoppingBasket,
  Truck,
  Users,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { cn } from "@/lib/utils";

const navigation = [
  { label: "Tableau de bord", href: "/admin", icon: LayoutDashboard },
  { label: "Commandes", href: "/admin/orders", icon: ClipboardList },
  { label: "Produits", href: "/admin/products", icon: Package },
  { label: "Catégories", href: "/admin/categories", icon: ShoppingBasket },
  { label: "Inventaire", href: "/admin/inventory", icon: Boxes },
  { label: "Clients", href: "/admin/customers", icon: ContactRound },
  { label: "Coupons", href: "/admin/coupons", icon: CircleDollarSign },
  { label: "Livraison", href: "/admin/shipping", icon: Truck },
  { label: "Avis", href: "/admin/reviews", icon: MessageSquareText },
  { label: "Analytique", href: "/admin/analytics", icon: BarChart3 },
  { label: "Design boutique", href: "/admin/store-design", icon: Palette },
  { label: "Utilisateurs et rôles", href: "/admin/users", icon: Users },
  { label: "Paramètres", href: "/admin/settings", icon: Settings },
  {
    label: "Analytiques et Pixels",
    href: "/admin/settings/analytics-pixels",
    icon: ScanLine,
  },
  { label: "Journal d’activité", href: "/admin/activity", icon: Activity },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "bg-card sticky top-0 hidden h-screen shrink-0 border-r transition-[width] duration-200 lg:flex lg:flex-col",
        collapsed ? "w-20" : "w-68",
      )}
    >
      <Link
        href="/admin"
        aria-label="GLOW LAB — Administration"
        className="flex h-18 items-center justify-center border-b px-3"
      >
        <BrandLogo
          surface="theme"
          alt=""
          eager
          sizes={collapsed ? "48px" : "176px"}
          className={collapsed ? "w-12" : "w-44"}
        />
      </Link>
      <nav
        className="flex-1 space-y-1 overflow-y-auto p-3"
        aria-label="Navigation d’administration"
      >
        {navigation.map(({ label, href, icon: Icon }) => {
          const active =
            href === "/admin" || href === "/admin/settings"
              ? pathname === href
              : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                "text-muted-foreground hover:bg-muted hover:text-foreground flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition",
                active && "bg-primary/10 text-primary",
                collapsed && "justify-center",
              )}
            >
              <Icon className="size-4.5 shrink-0" />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-3">
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="text-muted-foreground hover:bg-muted flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-medium"
          aria-label={collapsed ? "Déployer le menu" : "Réduire le menu"}
        >
          {collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <>
              <ChevronLeft className="size-4" />
              <span>Réduire le menu</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
