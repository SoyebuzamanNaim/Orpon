import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  requestEndpoint,
  ApiRequestError,
  fetchImpactCsv,
} from "../../src/lib/client/api";
import { rescueApi } from "../../src/lib/client/rescue-api";
import { uploadPhoto } from "../../src/lib/client/photos";

const id = "10000000-0000-4000-8000-000000000001";
const output = z.object({ data: z.object({ recorded: z.literal(true) }) });
const action = {
  method: "POST",
  path: "/api/v1/test-request",
  input: z.object({ reason: z.string().min(3) }),
  output,
};
const successful = () =>
  new Response(JSON.stringify({ data: { recorded: true } }), {
    headers: { "Content-Type": "application/json" },
  });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("browser request transport and frozen rescue input", () => {
  it("rejects an oversized photo before it reaches the hosting gateway", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    vi.stubGlobal("navigator", { onLine: true });
    await expect(uploadPhoto(id, new File([new Uint8Array(4 * 1024 * 1024 + 1)], "large.png", { type: "image/png" }), id)).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("blocks offline mutations before fetch and does not queue them", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    vi.stubGlobal("navigator", { onLine: false });
    await expect(
      requestEndpoint(action, { body: { reason: "offline-test" } }),
    ).rejects.toMatchObject({ code: "OFFLINE" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("validates whole quantities and claim UUIDs before sending", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(
      rescueApi.createClaim({
        listingId: "untrusted-id",
        quantity: -2,
        method: "SELF_PICKUP",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("validates query filters as a readable API error before fetch", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(
      rescueApi.listDonations({ limit: 10000 }),
    ).rejects.toBeInstanceOf(ApiRequestError);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reuses a retry key after an uncertain network failure and retires it on success", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("connection lost"))
      .mockImplementation(async () => successful());
    vi.stubGlobal("fetch", fetcher);
    const body = { reason: "transport-uncertain-retry" };
    await expect(requestEndpoint(action, { body })).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
    await requestEndpoint(action, { body });
    await requestEndpoint(action, { body });
    const key = (index: number) =>
      fetcher.mock.calls[index][1].headers["Idempotency-Key"];
    expect(key(0)).toBe(key(1));
    expect(key(2)).not.toBe(key(1));
    expect(fetcher.mock.calls[1][1]).toMatchObject({
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
    });
  });

  it("treats definitive conflict as a failed action and starts a new retry key", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "CONFLICT",
              message: "Quantity changed. Refresh the listing.",
              requestId: id,
            },
          }),
          { status: 409 },
        ),
      )
      .mockImplementation(async () => successful());
    vi.stubGlobal("fetch", fetcher);
    const body = { reason: "transport-conflict-test" };
    await expect(requestEndpoint(action, { body })).rejects.toMatchObject({
      code: "CONFLICT",
      status: 409,
    });
    await requestEndpoint(action, { body });
    expect(fetcher.mock.calls[0][1].headers["Idempotency-Key"]).not.toBe(
      fetcher.mock.calls[1][1].headers["Idempotency-Key"],
    );
  });

  it("rejects a malformed success payload instead of fabricating completion", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ data: { recorded: false } })),
        ),
    );
    await expect(
      requestEndpoint(action, { body: { reason: "malformed-success" } }),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("keeps a missing HTML route from being interpreted as JSON success", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("<html>Not found</html>", { status: 404 }),
        ),
    );
    await expect(
      requestEndpoint(action, { body: { reason: "absent-service" } }),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE", status: 404 });
  });

  it("invalidates the browser session after an authenticated operation expires", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({
              error: {
                code: "UNAUTHENTICATED",
                message: "Sign in again.",
                requestId: id,
              },
            }),
            { status: 401 },
          ),
        ),
    );
    await expect(
      requestEndpoint(action, { body: { reason: "session-expiry" } }),
    ).rejects.toMatchObject({ status: 401 });
    expect(dispatchEvent).toHaveBeenCalledOnce();
    expect(dispatchEvent.mock.calls[0][0].type).toBe("orpon:unauthenticated");
  });

  it.each(["json", "csv", "photo"])("does not expire a new login after a delayed %s 401", async (transport) => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });
    let finishOld!: (response: Response) => void;
    const fetcher = vi.fn()
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishOld = resolve; }))
      .mockImplementation(async () => successful());
    vi.stubGlobal("fetch", fetcher);
    vi.stubGlobal("navigator", { onLine: true });
    const old = (transport === "csv" ? fetchImpactCsv(report) : transport === "photo" ? uploadPhoto(id, new File(["synthetic"], "test.png", { type: "image/png" }), id) : requestEndpoint(action, { body: { reason: "old-session-pending" } })).catch((error: unknown) => error);
    await requestEndpoint({ ...action, path: "/api/v1/auth/login" }, { body: { reason: "new-session-login" } });
    finishOld(new Response(JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "Old session expired.", requestId: id } }), { status: 401 }));
    expect(await old).toMatchObject({ status: 401 });
    expect(dispatchEvent).not.toHaveBeenCalled();
  });


  it("preserves a new account's uncertain retry key after an old request fails", async () => {
    let finishOld!: (response: Response) => void;
    const fetcher = vi.fn()
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishOld = resolve; }))
      .mockImplementationOnce(async () => successful())
      .mockRejectedValueOnce(new TypeError("connection lost"))
      .mockImplementation(async () => successful());
    vi.stubGlobal("fetch", fetcher);
    const body = { reason: "same-action-different-account" };
    const old = requestEndpoint(action, { body }).catch((error: unknown) => error);
    await requestEndpoint({ ...action, path: "/api/v1/auth/login" }, { body: { reason: "switch-account" } });
    await expect(requestEndpoint(action, { body })).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    finishOld(new Response(JSON.stringify({ error: { code: "FORBIDDEN", message: "Old account denied.", requestId: id } }), { status: 403 }));
    await old;
    await requestEndpoint(action, { body });
    expect(fetcher.mock.calls[2][1].headers["Idempotency-Key"]).toBe(fetcher.mock.calls[3][1].headers["Idempotency-Key"]);
  });

});

const report = { organizationId: id, from: "2026-12-01T00:00:00.000Z", to: "2027-01-01T00:00:00.000Z" };

describe("authorized CSV download", () => {
  it("returns a blob only for a successful CSV representation", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response("unit,confirmed\nUNIT,2\n", {
          headers: { "Content-Type": "text/csv; charset=utf-8" },
        }),
      );
    vi.stubGlobal("fetch", fetcher);
    expect(
      await (await fetchImpactCsv(report)).text(),
    ).toContain("UNIT,2");
    expect(fetcher.mock.calls[0][1]).toMatchObject({
      credentials: "same-origin",
      cache: "no-store",
    });
  });
  it("surfaces a permission error instead of downloading its JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({
              error: {
                code: "FORBIDDEN",
                message: "This report belongs to another organization.",
                requestId: id,
              },
            }),
            { status: 403 },
          ),
        ),
    );
    await expect(fetchImpactCsv(report)).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });
  it("rejects HTML or JSON even when the server returns status 200", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("<html>Sign in</html>", {
            headers: { "Content-Type": "text/html" },
          }),
        ),
    );
    await expect(fetchImpactCsv(report)).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });
});
