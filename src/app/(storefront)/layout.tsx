import { StoreFooter } from "@/components/storefront/store-footer";
import { StoreHeader } from "@/components/storefront/store-header";
import { MessageCircle } from "lucide-react";
import { db } from "@/server/db";
import { getCategoryTree } from "@/features/categories/service";

export const dynamic = "force-dynamic";

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, categoryTree] = await Promise.all([
    db.storeSettings.findUnique({ where: { key: "default" } }),
    getCategoryTree({ publicOnly: true }),
  ]);
  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader
        storeName={settings?.storeName}
        logoUrl={settings?.logoUrl}
        announcement={settings?.announcementFr}
        categories={categoryTree}
      />
      <main className="flex-1">{children}</main>
      <StoreFooter
        storeName={settings?.storeName}
        contactEmail={settings?.contactEmail}
        contactPhone={settings?.contactPhone}
      />
      {settings?.whatsappNumber && (
        <a
          href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, "")}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Contacter sur WhatsApp"
          className="fixed right-5 bottom-5 z-40 flex size-13 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105"
        >
          <MessageCircle className="size-6" />
        </a>
      )}
    </div>
  );
}
