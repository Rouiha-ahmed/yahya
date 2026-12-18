import Link from "next/link";
import { BarChart3, ChevronRight } from "lucide-react";
import { StoreSettingsForm } from "@/components/admin/store-settings-form";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function SettingsPage() {
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const settings = await db.storeSettings.findUnique({
    where: { key: "default" },
  });
  if (!settings) return null;
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Configuration</p>
        <h1 className="font-display text-3xl font-extrabold">
          Paramètres de la boutique
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Devise : MAD · Fuseau horaire : Africa/Casablanca
        </p>
      </div>
      <Card>
        <CardContent className="pt-6">
          <StoreSettingsForm value={settings} />
        </CardContent>
      </Card>
      <Link
        href="/admin/settings/analytics-pixels"
        className="bg-card hover:border-primary/40 flex items-center gap-4 rounded-2xl border p-5 shadow-sm transition"
      >
        <span className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-2xl">
          <BarChart3 className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Analytiques et Pixels</span>
          <span className="text-muted-foreground mt-1 block text-sm">
            Configurer les pixels Facebook et TikTok de la boutique.
          </span>
        </span>
        <ChevronRight className="text-muted-foreground size-5" />
      </Link>
    </div>
  );
}
