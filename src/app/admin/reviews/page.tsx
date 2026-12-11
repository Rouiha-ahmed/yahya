import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { moderateReviewAction } from "@/features/admin/actions";
import { formatCasablancaDate } from "@/lib/utils";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function ReviewsPage() {
  await requirePermission(PERMISSIONS.REVIEWS_MANAGE);
  const reviews = await db.review.findMany({
    include: { product: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Boutique</p>
        <h1 className="font-display text-3xl font-extrabold">Avis clients</h1>
      </div>
      <div className="bg-card overflow-hidden rounded-2xl border">
        {reviews.length ? (
          <div className="divide-y">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="grid gap-4 p-5 lg:grid-cols-[1fr_auto]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{review.customerName}</p>
                    <Badge>{review.status}</Badge>
                    <span className="text-amber-500">
                      {"★".repeat(review.rating)}
                    </span>
                  </div>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {review.product.name} ·{" "}
                    {formatCasablancaDate(review.createdAt)}
                  </p>
                  {review.title && (
                    <p className="mt-3 font-medium">{review.title}</p>
                  )}
                  <p className="mt-1 text-sm leading-6">{review.body}</p>
                </div>
                <div className="flex gap-2 lg:self-center">
                  <form action={moderateReviewAction}>
                    <input type="hidden" name="reviewId" value={review.id} />
                    <input type="hidden" name="status" value="APPROVED" />
                    <Button size="sm">Approuver</Button>
                  </form>
                  <form action={moderateReviewAction}>
                    <input type="hidden" name="reviewId" value={review.id} />
                    <input type="hidden" name="status" value="REJECTED" />
                    <Button size="sm" variant="outline">
                      Rejeter
                    </Button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground p-12 text-center text-sm">
            Aucun avis à modérer.
          </p>
        )}
      </div>
    </div>
  );
}
