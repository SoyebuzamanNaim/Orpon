import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function worker() {
  const handlers: Record<string, (event: Record<string, unknown>) => void> = {};
  const entries = new Map<string, Response>();
  const cache = {
    put: vi.fn(async (path: string, value: Response) => {
      entries.set(path, value);
    }),
    match: vi.fn(async (path: string) => entries.get(path)),
  };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => [
      "orpon-public-v0",
      "unrelated-cache",
      "orpon-public-v1",
      "orpon-public-v2",
    ]),
    delete: vi.fn(async () => true),
  };
  const fetch = vi.fn(async () => new Response("static shell"));
  const self = {
    addEventListener: (
      name: string,
      handler: (event: Record<string, unknown>) => void,
    ) => {
      handlers[name] = handler;
    },
    location: { origin: "https://orpon.test" },
    clients: { claim: vi.fn(async () => undefined) },
    skipWaiting: vi.fn(),
  };
  runInNewContext(
    readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8"),
    { self, caches, fetch, URL, Response },
  );
  return { handlers, cache, caches, fetch, self, entries };
}

describe("public-only offline shell", () => {
  it("precaches only explicit identity-free public assets with omitted credentials", async () => {
    const w = worker();
    let work: Promise<unknown> | undefined;
    w.handlers.install({
      waitUntil: (promise: Promise<unknown>) => {
        work = promise;
      },
    });
    await work;
    expect([...w.entries.keys()]).toEqual([
      "/offline.html",
      "/icons/orpon-192.png",
      "/icons/orpon-512.png",
      "/icons/orpon-maskable-512.png",
    ]);
    expect(
      w.fetch.mock.calls.every(
        (call) =>
          (call as unknown[])[1] &&
          ((call as unknown[])[1] as RequestInit).credentials === "omit",
      ),
    ).toBe(true);
  });

  it.each([
    { method: "POST", url: "https://orpon.test/api/v1/claims" },
    { method: "GET", url: "https://orpon.test/api/v1/me" },
    { method: "GET", url: "https://orpon.test/api/v1/conversations" },
    { method: "GET", url: "https://tile.openstreetmap.org/10/1/1.png" },
    { method: "GET", url: "https://orpon.test/portal", headers: { RSC: "1" } },
  ])(
    "leaves protected/foreign requests untouched: $url",
    ({ method, url, headers }) => {
      const w = worker();
      const respondWith = vi.fn();
      w.handlers.fetch({
        request: { method, url, headers: new Headers(headers) },
        respondWith,
      });
      expect(respondWith).not.toHaveBeenCalled();
      expect(w.cache.put).not.toHaveBeenCalled();
    },
  );

  it("falls back to public offline content without saving a private navigation", async () => {
    const w = worker();
    w.entries.set("/offline.html", new Response("public offline page"));
    w.fetch.mockRejectedValueOnce(new TypeError("offline"));
    let response: Promise<Response> | undefined;
    w.handlers.fetch({
      request: {
        method: "GET",
        url: "https://orpon.test/portal/messages",
        mode: "navigate",
        headers: new Headers(),
      },
      respondWith: (value: Promise<Response>) => {
        response = value;
      },
    });
    expect(await (await response)?.text()).toBe("public offline page");
    expect(w.cache.put).not.toHaveBeenCalled();
  });

  it("cleans only old Orpon caches and activates updates only on request", async () => {
    const w = worker();
    let work: Promise<unknown> | undefined;
    w.handlers.activate({
      waitUntil: (promise: Promise<unknown>) => {
        work = promise;
      },
    });
    await work;
    expect(w.caches.delete.mock.calls).toEqual([["orpon-public-v0"], ["orpon-public-v1"]]);
    expect(w.self.skipWaiting).not.toHaveBeenCalled();
    w.handlers.message({ data: { type: "ACTIVATE_UPDATE" } });
    expect(w.self.skipWaiting).toHaveBeenCalledOnce();
  });
});
