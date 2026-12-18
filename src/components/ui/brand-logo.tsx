import Image from "next/image";
import { cn } from "@/lib/utils";

const LIGHT_LOGO_SRC = "/images/brand/logo-light.webp";
const DARK_LOGO_SRC = "/images/brand/logo-dark.webp";

export type BrandLogoSurface = "light" | "dark" | "theme";

export function BrandLogo({
  surface = "theme",
  className,
  alt = "GLOW LAB",
  sizes = "144px",
  eager = false,
}: {
  surface?: BrandLogoSurface;
  className?: string;
  alt?: string;
  sizes?: string;
  eager?: boolean;
}) {
  const lightVisibility =
    surface === "light"
      ? "opacity-100"
      : surface === "dark"
        ? "opacity-0"
        : "opacity-100 dark:opacity-0";
  const darkVisibility =
    surface === "dark"
      ? "opacity-100"
      : surface === "light"
        ? "opacity-0"
        : "opacity-0 dark:opacity-100";
  const imageClassName =
    "pointer-events-none absolute inset-0 size-full object-contain transition-opacity duration-300 ease-out motion-reduce:transition-none";
  const accessibleAlt = alt.trim();

  return (
    <span
      className={cn("relative inline-block aspect-[1264/457] w-36", className)}
      role={accessibleAlt ? "img" : undefined}
      aria-label={accessibleAlt || undefined}
    >
      <Image
        src={LIGHT_LOGO_SRC}
        alt=""
        aria-hidden="true"
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        className={cn(imageClassName, lightVisibility)}
      />
      <Image
        src={DARK_LOGO_SRC}
        alt=""
        aria-hidden="true"
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        className={cn(imageClassName, darkVisibility)}
      />
    </span>
  );
}
