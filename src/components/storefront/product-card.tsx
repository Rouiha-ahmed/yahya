import Link from "next/link";
import { formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { StoreImage } from "@/components/ui/store-image";

export type ProductCardValue = {
  name: string;
  slug: string;
  regularPrice: number;
  salePrice: number | null;
  stockQuantity: number;
  variants?: Array<{ stockQuantity: number }>;
  images: Array<{ url: string; altText: string | null }>;
};

export function ProductCard({ product }: { product: ProductCardValue }) {
  const image = product.images[0];
  const availableStock = product.variants?.length
    ? product.variants.reduce(
        (total, variant) => total + variant.stockQuantity,
        0,
      )
    : product.stockQuantity;
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group bg-card block overflow-hidden rounded-2xl shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
    >
      <div className="bg-muted relative aspect-[4/5] overflow-hidden">
        {image ? (
          <StoreImage
            src={image.url}
            alt={image.altText || product.name}
            fill
            className="object-cover transition duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        ) : (
          <div className="text-muted-foreground flex h-full items-center justify-center text-sm">
            Aucune image
          </div>
        )}
        {product.salePrice && (
          <Badge className="bg-primary text-primary-foreground absolute top-3 left-3">
            Promotion
          </Badge>
        )}
        {availableStock <= 0 && (
          <Badge className="bg-foreground text-background absolute top-3 right-3">
            Épuisé
          </Badge>
        )}
      </div>
      <div className="p-4">
        <h3 className="line-clamp-2 font-semibold">{product.name}</h3>
        <div className="mt-2 flex items-center gap-2">
          <span className="font-display text-primary text-lg font-extrabold">
            {formatMoney(product.salePrice ?? product.regularPrice)}
          </span>
          {product.salePrice && (
            <span className="text-muted-foreground text-xs line-through">
              {formatMoney(product.regularPrice)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
