import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

const assets = ["logo-light.webp", "logo-dark.webp"];

describe("GLOW LAB brand assets", () => {
  it.each(assets)(
    "exports %s with matched transparent dimensions",
    async (file) => {
      const source = await readFile(
        path.join(process.cwd(), "public", "images", "brand", file),
      );
      const image = sharp(source);
      const [metadata, stats] = await Promise.all([
        image.metadata(),
        image.stats(),
      ]);

      expect(metadata).toMatchObject({
        format: "webp",
        width: 1264,
        height: 457,
        hasAlpha: true,
      });
      expect(stats.channels[3]?.min).toBe(0);
      expect(stats.channels[3]?.max).toBe(255);
    },
  );
});
