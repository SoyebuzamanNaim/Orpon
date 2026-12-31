import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
import { normalizePhoto, MAX_PHOTO_BYTES } from "@/server/photos";

describe("resource photo processing", () => {
  it("leaves multipart headroom below the hosting request-body ceiling", () => {
    expect(MAX_PHOTO_BYTES + 65_536).toBeLessThan(4_500_000);
  });
  it("strips metadata, applies orientation and emits a bounded WebP", async () => {
    const input = await sharp({ create: { width: 32, height: 16, channels: 3, background: "#ff00ff" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const result = await normalizePhoto(input, "image/jpeg");
    const metadata = await sharp(result.data).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.exif).toBeUndefined();
    expect([result.width, result.height]).toEqual([16, 32]);
    expect(result.digest).toMatch(/^[a-f0-9]{64}$/);
  });
  it("rejects active, mislabeled, corrupt or oversized uploads", async () => {
    await expect(normalizePhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), "image/png")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(normalizePhoto(Buffer.from([255,216,255,0]), "image/jpeg")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(normalizePhoto(new Uint8Array(MAX_PHOTO_BYTES+1), "image/png")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: "#ffffff" } }).png().toBuffer();
    await expect(normalizePhoto(png, "image/jpeg")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
