/* eslint-disable @next/next/no-img-element */
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type StoreImageProps = Omit<
  ComponentProps<"img">,
  "src" | "alt" | "loading" | "fetchPriority"
> & {
  src: string;
  alt: string;
  fill?: boolean;
  priority?: boolean;
};

export function StoreImage({
  src,
  alt,
  fill = false,
  priority = false,
  className,
  ...props
}: StoreImageProps) {
  return (
    <img
      {...props}
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      className={cn(fill && "absolute inset-0 size-full", className)}
    />
  );
}
