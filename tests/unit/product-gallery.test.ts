// @vitest-environment jsdom
import { createElement, type ImgHTMLAttributes } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProductImageGallery } from "@/components/storefront/product-image-gallery";
import {
  normalizeProductGalleryImages,
  wrapGalleryIndex,
} from "@/features/products/gallery";

vi.mock("next/image", () => ({
  default: ({
    preload,
    fill,
    priority,
    unoptimized,
    ...props
  }: ImgHTMLAttributes<HTMLImageElement> & {
    preload?: boolean;
    fill?: boolean;
    priority?: boolean;
    unoptimized?: boolean;
  }) => {
    void preload;
    void fill;
    void priority;
    void unoptimized;
    return createElement("img", props);
  },
}));

const images = Array.from({ length: 7 }, (_, index) => ({
  id: String(index),
  url: `/api/media/photo-${index}.webp`,
  altText: `Photo ${index + 1}`,
}));

function gallery(count = images.length) {
  return render(
    createElement(ProductImageGallery, {
      images: images.slice(0, count),
      productName: "Produit",
    }),
  );
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  HTMLElement.prototype.scrollTo = vi.fn();
});
afterEach(cleanup);

describe("product gallery data", () => {
  it("keeps the configured order and first occurrence of each valid URL", () => {
    expect(
      normalizeProductGalleryImages(
        [
          images[2]!,
          { ...images[0]!, url: "javascript:alert(1)" },
          { ...images[0]!, url: "https:example.com" },
          { ...images[0]!, url: "//example.com/photo.jpg" },
          images[0]!,
          { ...images[2]!, id: "duplicate" },
        ],
        "Produit",
      ).map((image) => image.id),
    ).toEqual(["2", "0"]);
  });
  it("uses the existing placeholder for empty or invalid data", () => {
    expect(normalizeProductGalleryImages([], "Produit")[0]?.url).toBe(
      "/image-placeholder.svg",
    );
    expect(
      normalizeProductGalleryImages(
        [{ id: "bad", url: "invalid", altText: null }],
        "Produit",
      )[0]?.url,
    ).toBe("/image-placeholder.svg");
  });
  it("wraps in both directions", () => {
    expect(wrapGalleryIndex(-1, 7)).toBe(6);
    expect(wrapGalleryIndex(7, 7)).toBe(0);
  });
});

describe("product gallery interactions", () => {
  it("renders a fallback with zero images and hides navigation for one image", () => {
    const { unmount } = gallery(0);
    expect(screen.getByRole("img").getAttribute("src")).toBe(
      "/image-placeholder.svg",
    );
    expect(screen.queryByRole("button", { name: "Image suivante" })).toBeNull();
    unmount();
    gallery(1);
    expect(screen.getByRole("img").getAttribute("src")).toBe(images[0]?.url);
    expect(screen.queryByRole("button", { name: "Image suivante" })).toBeNull();
  });

  it("synchronizes all seven thumbnails, dots, counter, and wraparound", () => {
    gallery();
    expect(
      screen.getAllByRole("button", { name: /Afficher l’image/ }),
    ).toHaveLength(7);
    fireEvent.click(screen.getByRole("button", { name: "Image précédente" }));
    expect(screen.getByText("7 / 7")).not.toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Afficher l’image 7 de 7" })
        .getAttribute("aria-current"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Image suivante" }));
    expect(screen.getByText("1 / 7")).not.toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Afficher l’image 3 de 7" }),
    );
    expect(
      screen
        .getByRole("button", { name: "Aller à l’image 3" })
        .getAttribute("aria-current"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Aller à l’image 5" }));
    expect(screen.getByText("5 / 7")).not.toBeNull();
  });

  it("skips a broken image and shows the fallback when all URLs fail", () => {
    gallery(2);
    fireEvent.error(screen.getByRole("img", { name: "Photo 1" }));
    expect(screen.getByRole("img", { name: "Photo 2" })).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Image suivante" })).toBeNull();
    fireEvent.error(screen.getByRole("img", { name: "Photo 2" }));
    expect(screen.getByRole("img").getAttribute("src")).toBe(
      "/image-placeholder.svg",
    );
  });

  it("opens a fullscreen dialog, zooms, navigates by keyboard, and restores focus", () => {
    gallery(2);
    const trigger = screen.getByRole("button", {
      name: "Agrandir l’image 1 de 2",
    });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", {
      name: "Fermer l’aperçu",
    });
    expect(document.activeElement).toBe(close);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Agrandir le zoom" }),
    );
    expect(within(dialog).getByText("150%")).not.toBeNull();
    fireEvent.keyDown(close, { key: "ArrowRight" });
    expect(within(dialog).getByText("2 / 2")).not.toBeNull();
    expect(within(dialog).getByText("100%")).not.toBeNull();
    expect(document.activeElement).toBe(close);
    fireEvent.click(close);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
