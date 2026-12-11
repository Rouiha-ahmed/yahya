import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createBannerAction,
  toggleBannerAction,
} from "@/features/admin/actions";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function StoreDesignPage() {
  await requirePermission(PERMISSIONS.STORE_MANAGE);
  const banners = await db.banner.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Apparence</p>
        <h1 className="font-display text-3xl font-extrabold">
          Design boutique
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Les couleurs, le logo et l’annonce se règlent dans Paramètres. Les
          bannières actives apparaissent sur l’accueil.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Nouvelle bannière</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={createBannerAction}
            className="grid gap-3 md:grid-cols-2"
          >
            <Input name="title" placeholder="Titre" required />
            <Input name="subtitle" placeholder="Sous-titre" />
            <Input
              name="imageUrl"
              type="url"
              placeholder="https://…/image.jpg"
              required
            />
            <Input name="linkUrl" placeholder="/products" />
            <Input name="sortOrder" type="number" defaultValue="0" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" defaultChecked /> Active
            </label>
            <Button className="md:col-span-2 md:w-fit">
              Créer la bannière
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card className="overflow-hidden">
        {banners.length ? (
          <div className="divide-y">
            {banners.map((banner) => (
              <div
                key={banner.id}
                className="grid items-center gap-4 p-5 md:grid-cols-[96px_1fr_auto]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={banner.imageUrl}
                  alt=""
                  className="h-16 w-24 rounded-lg object-cover"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">{banner.title}</p>
                    <Badge>{banner.isActive ? "Active" : "Inactive"}</Badge>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {banner.subtitle || "Sans sous-titre"} · ordre{" "}
                    {banner.sortOrder}
                  </p>
                </div>
                <form action={toggleBannerAction}>
                  <input type="hidden" name="id" value={banner.id} />
                  <Button variant="outline" size="sm">
                    {banner.isActive ? "Désactiver" : "Activer"}
                  </Button>
                </form>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground p-12 text-center text-sm">
            Aucune bannière.
          </p>
        )}
      </Card>
    </div>
  );
}
