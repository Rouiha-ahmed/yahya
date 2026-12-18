import { Bell, Search } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ThemeToggle } from "@/components/admin/theme-toggle";
import { LogoutButton } from "@/components/admin/logout-button";

export function AdminTopbar({
  user,
}: {
  user: { name: string; email: string };
}) {
  return (
    <header className="bg-background/90 sticky top-0 z-20 flex h-18 items-center gap-4 border-b px-4 backdrop-blur sm:px-6">
      <Link
        href="/admin"
        aria-label="GLOW LAB — Administration"
        className="inline-flex lg:hidden"
      >
        <BrandLogo surface="theme" alt="" eager sizes="96px" className="w-24" />
      </Link>
      <form
        action="/admin/search"
        className="relative hidden max-w-lg flex-1 md:block"
      >
        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <input
          type="search"
          name="q"
          aria-label="Recherche globale"
          placeholder="Rechercher une commande, un client, un produit…"
          className="bg-card focus:border-primary focus:ring-primary/20 h-10 w-full rounded-xl border pr-4 pl-10 text-sm outline-none focus:ring-2"
        />
      </form>
      <div className="ml-auto flex items-center gap-2">
        <Link
          href="/admin/notifications"
          className="bg-background hover:bg-muted relative inline-flex size-10 items-center justify-center rounded-xl border"
          aria-label="Notifications"
        >
          <Bell className="size-4" />
        </Link>
        <ThemeToggle />
        <div className="hidden px-2 text-right sm:block">
          <p className="text-xs font-semibold">{user.name}</p>
          <p className="text-muted-foreground text-[11px]">{user.email}</p>
        </div>
        <LogoutButton />
      </div>
    </header>
  );
}
