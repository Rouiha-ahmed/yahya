"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

type StoreImageProps = Omit<
  ImageProps,
  "src" | "alt" | "loading" | "priority"
> & {
  src: string;
  alt: string;
  priority?: boolean;
};

export function StoreImage({
  src,
  alt,
  fill = false,
  priority = false,
  className,
  onError,
  ...props
}: StoreImageProps) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const failed = failedSource === src;

  const resolvedSource = failed ? "/image-placeholder.svg" : src;
  const isRemote = /^https?:\/\//i.test(resolvedSource);

  return (
    <Image
      {...props}
      src={resolvedSource}
      alt={alt}
      fill={fill}
      priority={priority}
      unoptimized={failed || isRemote || props.unoptimized}
      onError={(event) => {
        if (!failed) {
          setFailedSource(src);
          onError?.(event);
        }
      }}
      className={cn(fill && "absolute inset-0 size-full", className)}
    />
  );
}
