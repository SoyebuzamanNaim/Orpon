import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("server-only", () => ({}));
const { rpc, storage } = vi.hoisted(() => ({ rpc: vi.fn(), storage: vi.fn() }));
vi.mock("@/server/auth/client", () => ({
  createRequestClient: () => ({ client: { rpc, storage: { from: storage } }, finish: (response: Response) => response }),
}));
import { cloudinarySamplePhotoUrl, readDonationPhoto } from "@/server/photos";

const url = "https://res.cloudinary.com/example/image/upload/v123/orpon/sample-content/books.webp";
const request = () => new NextRequest("http://localhost:3000/api/v1/donations/c5000000-0000-4000-8000-000000000001/photos/c6000000-0000-4000-8000-000000000001");

describe("Cloudinary sample image delivery", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("accepts only versioned sample WebP URLs and preserves ordinary Storage delivery", () => {
    expect(cloudinarySamplePhotoUrl(url)).toBe(url);
    expect(cloudinarySamplePhotoUrl(null)).toBeNull();
    expect(cloudinarySamplePhotoUrl(undefined)).toBeNull();
    for (const invalid of [123, "http://example.com/a.webp", url.replace(".com/", ".com.evil/"), url.replace(".com/", ".com@evil/"), url.replace("https:", "http:"), url.replace("/sample-content/", "/private/"), url + "?x=1", url + "\n", url.replace(".webp", ".svg")]) {
      expect(() => cloudinarySamplePhotoUrl(invalid)).toThrowError(expect.objectContaining({ code: "BACKEND_UNAVAILABLE" }));
    }
  });

  it("redirects an authorized read without downloading or forwarding credentials", async () => {
    rpc.mockResolvedValue({ data: { path: "original.webp", deliveryUrl: url }, error: null });
    const response = await readDonationPhoto(request());
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(url);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(storage).not.toHaveBeenCalled();
  });

  it("checks database visibility before exposing any delivery URL", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "NOT_FOUND" } });
    const response = await readDonationPhoto(request());
    expect(response.status).toBe(404);
    expect(response.headers.has("location")).toBe(false);
    expect(storage).not.toHaveBeenCalled();
  });

  it("fails closed on an unexpected external destination", async () => {
    rpc.mockResolvedValue({ data: { path: "original.webp", deliveryUrl: "https://example.com/image.webp" }, error: null });
    const response = await readDonationPhoto(request());
    expect(response.status).toBe(503);
    expect(response.headers.has("location")).toBe(false);
    expect(storage).not.toHaveBeenCalled();
  });
});
