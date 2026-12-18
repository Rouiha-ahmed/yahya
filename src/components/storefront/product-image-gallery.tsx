"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minus,
  Plus,
  X,
} from "lucide-react";
import {
  normalizeProductGalleryImages,
  wrapGalleryIndex,
  type ProductGalleryImage,
} from "@/features/products/gallery";
import { StoreImage } from "@/components/ui/store-image";
import { cn } from "@/lib/utils";
import styles from "./product-image-gallery.module.css";

type SwipeState = { x: number; y: number } | null;

function GalleryArrow({
  direction,
  onClick,
  lightbox = false,
}: {
  direction: "previous" | "next";
  onClick: () => void;
  lightbox?: boolean;
}) {
  const previous = direction === "previous";
  const Icon = previous ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={cn(
        "focus-visible:ring-primary absolute top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full border shadow-lg backdrop-blur-md transition hover:scale-105 focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none sm:size-12",
        previous ? "left-3 sm:left-4" : "right-3 sm:right-4",
        lightbox
          ? "border-white/20 bg-black/45 text-white hover:bg-black/65"
          : "bg-background/75 text-foreground hover:bg-background/95 border-white/40",
      )}
      aria-label={previous ? "Image précédente" : "Image suivante"}
    >
      <Icon className="size-5 sm:size-6" aria-hidden="true" />
    </button>
  );
}

export function ProductImageGallery({
  images: sourceImages,
  productName,
}: {
  images: ProductGalleryImage[];
  productName: string;
}) {
  const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const images = useMemo(
    () =>
      normalizeProductGalleryImages(
        sourceImages.filter((image) => !failedUrls.has(image.url.trim())),
        productName,
      ),
    [sourceImages, productName, failedUrls],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeIndex = Math.max(
    0,
    images.findIndex((image) => image.id === selectedId),
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const thumbnailsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const mainButtonRef = useRef<HTMLButtonElement>(null);
  const lightboxRef = useRef<HTMLDialogElement>(null);
  const thumbnailStripRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const zoomViewportRef = useRef<HTMLDivElement>(null);
  const swipeStartRef = useRef<SwipeState>(null);
  const swipeTriggeredRef = useRef(false);
  const hasMultipleImages = images.length > 1;
  const isFallback = images[0]?.id === "gallery-fallback";
  const activeImage = images[activeIndex] ?? images[0]!;

  function markFailed(image: ProductGalleryImage) {
    if (image.id === "gallery-fallback") return;
    setFailedUrls((current) =>
      current.has(image.url) ? current : new Set([...current, image.url]),
    );
  }

  const selectImage = useCallback(
    (index: number) => {
      setSelectedId(images[wrapGalleryIndex(index, images.length)]?.id ?? null);
      setZoom(1);
    },
    [images],
  );
  const step = useCallback(
    (direction: number) => {
      setSelectedId((current) => {
        const index = Math.max(
          0,
          images.findIndex((image) => image.id === current),
        );
        return (
          images[wrapGalleryIndex(index + direction, images.length)]?.id ?? null
        );
      });
      setZoom(1);
    },
    [images],
  );
  const previous = useCallback(() => step(-1), [step]);
  const next = useCallback(() => step(1), [step]);

  useEffect(() => {
    const strip = thumbnailStripRef.current;
    const thumbnail = thumbnailsRef.current[activeIndex];
    if (!strip || !thumbnail) return;
    const stripBounds = strip.getBoundingClientRect();
    const bounds = thumbnail.getBoundingClientRect();
    if (bounds.left >= stripBounds.left && bounds.right <= stripBounds.right)
      return;
    strip.scrollTo({
      left:
        strip.scrollLeft +
        bounds.left -
        stripBounds.left -
        (strip.clientWidth - bounds.width) / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [activeIndex, images]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const dialog = lightboxRef.current;
    if (!dialog) return;
    const trigger = mainButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [lightboxOpen]);

  useEffect(() => {
    const viewport = zoomViewportRef.current;
    if (!viewport || !lightboxOpen) return;
    viewport.scrollTo({
      left: (viewport.scrollWidth - viewport.clientWidth) / 2,
      top: (viewport.scrollHeight - viewport.clientHeight) / 2,
    });
  }, [lightboxOpen, zoom, activeImage.id]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      if (event.key === "ArrowLeft") previous();
      else next();
    }
  }

  function onPointerDown(event: React.PointerEvent) {
    swipeTriggeredRef.current = false;
    if (event.pointerType !== "touch") return;
    if (!event.isPrimary) return;
    swipeStartRef.current = { x: event.clientX, y: event.clientY };
  }
  function onPointerUp(event: React.PointerEvent) {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (
      !start ||
      event.pointerType !== "touch" ||
      !event.isPrimary ||
      !hasMultipleImages
    )
      return;
    const horizontal = event.clientX - start.x;
    const vertical = event.clientY - start.y;
    if (Math.abs(horizontal) < 45 || Math.abs(horizontal) <= Math.abs(vertical))
      return;
    swipeTriggeredRef.current = true;
    if (horizontal < 0) next();
    else previous();
  }

  const counter = `${activeIndex + 1} / ${images.length}`;

  return (
    <section
      className="min-w-0 overflow-hidden"
      aria-label="Galerie d’images du produit"
      onKeyDown={onKeyDown}
    >
      <div className="bg-muted relative aspect-square overflow-hidden rounded-3xl">
        <button
          ref={mainButtonRef}
          disabled={isFallback}
          type="button"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            swipeStartRef.current = null;
          }}
          style={{ touchAction: "pan-y pinch-zoom" }}
          className="focus-visible:ring-primary absolute inset-0 z-10 cursor-zoom-in focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset disabled:cursor-default"
          onClick={(event) => {
            if (event.detail !== 0 && swipeTriggeredRef.current) {
              swipeTriggeredRef.current = false;
              return;
            }
            setZoom(1);
            setLightboxOpen(true);
          }}
          aria-label={`Agrandir l’image ${activeIndex + 1} de ${images.length}`}
        >
          <StoreImage
            key={activeImage.id}
            src={activeImage.url}
            unoptimized={activeImage.url.includes("?")}
            alt={
              activeImage.altText || `${productName}, image ${activeIndex + 1}`
            }
            fill
            preload={activeIndex === 0 && selectedId === null}
            onError={() => markFailed(activeImage)}
            className={cn("object-contain p-3 sm:p-5", styles.imageTransition)}
            sizes="(max-width: 1024px) 100vw, 50vw"
          />
          {!isFallback && (
            <span className="bg-background/75 text-foreground absolute right-4 bottom-4 grid size-9 place-items-center rounded-full shadow-sm backdrop-blur">
              <Maximize2 className="size-4" aria-hidden="true" />
            </span>
          )}
        </button>
        {hasMultipleImages && (
          <>
            <GalleryArrow direction="previous" onClick={previous} />
            <GalleryArrow direction="next" onClick={next} />
          </>
        )}
        {hasMultipleImages && (
          <span
            className="absolute top-4 right-4 z-20 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white tabular-nums backdrop-blur-md"
            aria-live="polite"
          >
            {counter}
          </span>
        )}
      </div>

      {hasMultipleImages && (
        <div className="mt-4 space-y-3">
          <div
            ref={thumbnailStripRef}
            className="flex max-w-full gap-3 overflow-x-auto overscroll-x-contain px-0.5 pb-2"
            aria-label="Miniatures du produit"
          >
            {images.map((image, index) => (
              <button
                key={image.id}
                ref={(element) => {
                  thumbnailsRef.current[index] = element;
                }}
                type="button"
                onClick={() => selectImage(index)}
                className={cn(
                  "bg-muted focus-visible:ring-primary relative aspect-square w-[72px] shrink-0 overflow-hidden rounded-xl border-2 transition focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none sm:w-20",
                  activeIndex === index
                    ? "border-primary shadow-[0_0_0_2px_color-mix(in_oklab,var(--primary)_20%,transparent)]"
                    : "border-transparent opacity-70 hover:opacity-100",
                )}
                aria-label={`Afficher l’image ${index + 1} de ${images.length}`}
                aria-current={activeIndex === index ? "true" : undefined}
              >
                <StoreImage
                  src={image.url}
                  unoptimized={image.url.includes("?")}
                  onError={() => markFailed(image)}
                  alt=""
                  fill
                  className="object-contain p-1"
                  sizes="80px"
                />
              </button>
            ))}
          </div>
          <div
            className="flex flex-wrap items-center justify-center gap-1"
            aria-label="Pagination des images"
          >
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => selectImage(index)}
                className={cn(
                  "focus-visible:ring-primary grid size-7 shrink-0 place-items-center rounded-full focus-visible:ring-2 focus-visible:outline-none",
                )}
                aria-label={`Aller à l’image ${index + 1}`}
                aria-current={activeIndex === index ? "true" : undefined}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-2 rounded-full transition-all motion-reduce:transition-none",
                    activeIndex === index
                      ? "bg-primary w-6"
                      : "bg-muted-foreground/35 w-2",
                  )}
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {lightboxOpen && (
        <dialog
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Aperçu plein écran de ${productName}`}
          className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-black/95 text-white backdrop:bg-black open:flex open:flex-col"
          onCancel={(event) => {
            event.preventDefault();
            setLightboxOpen(false);
          }}
        >
          <div className="relative z-30 flex h-16 shrink-0 items-center justify-between px-4 sm:px-6">
            <span
              className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold tabular-nums backdrop-blur"
              aria-live="polite"
            >
              {counter}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((value) => Math.max(1, value - 0.5))}
                disabled={zoom <= 1}
                className="grid size-10 place-items-center rounded-full bg-white/10 transition hover:bg-white/20 disabled:opacity-40"
                aria-label="Réduire le zoom"
              >
                <Minus className="size-5" />
              </button>
              <span className="min-w-12 text-center text-xs tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((value) => Math.min(3, value + 0.5))}
                disabled={zoom >= 3}
                className="grid size-10 place-items-center rounded-full bg-white/10 transition hover:bg-white/20 disabled:opacity-40"
                aria-label="Agrandir le zoom"
              >
                <Plus className="size-5" />
              </button>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="focus-visible:ring-primary ml-2 grid size-11 place-items-center rounded-full bg-white/10 transition hover:bg-white/20 focus-visible:ring-2 focus-visible:outline-none"
                aria-label="Fermer l’aperçu"
              >
                <X className="size-6" />
              </button>
            </div>
          </div>
          <div className="relative min-h-0 flex-1">
            <div
              key={activeImage.id}
              ref={zoomViewportRef}
              className="absolute inset-0 overflow-auto"
              onPointerDown={zoom === 1 ? onPointerDown : undefined}
              onPointerUp={zoom === 1 ? onPointerUp : undefined}
              onPointerCancel={() => {
                swipeStartRef.current = null;
              }}
              style={{
                touchAction:
                  zoom === 1 ? "pan-y pinch-zoom" : "pan-x pan-y pinch-zoom",
              }}
            >
              <div
                className="relative"
                style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
              >
                <StoreImage
                  key={`lightbox-${activeImage.id}`}
                  src={activeImage.url}
                  unoptimized={activeImage.url.includes("?")}
                  onError={() => markFailed(activeImage)}
                  alt={
                    activeImage.altText ||
                    `${productName}, image ${activeIndex + 1}`
                  }
                  fill
                  className="object-contain p-4 transition-transform duration-200 motion-reduce:transition-none sm:p-10"
                  sizes={`${zoom * 100}vw`}
                />
              </div>
            </div>
            {hasMultipleImages && (
              <>
                <GalleryArrow
                  direction="previous"
                  onClick={previous}
                  lightbox
                />
                <GalleryArrow direction="next" onClick={next} lightbox />
              </>
            )}
          </div>
        </dialog>
      )}
    </section>
  );
}
