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
    </div>
  );
}
