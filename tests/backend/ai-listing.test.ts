import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/client", () => ({ createRequestClient: () => ({
  client: { auth: { getUser: async () => ({ data: { user: { id: "10000000-0000-4000-8000-000000000001" } }, error: null }) }, rpc: async () => ({ data: { allowed: true }, error: null }) },
  finish: (response: NextResponse) => { response.headers.set("cache-control", "private, no-store"); return response; },
}) }));
vi.mock("@/server/config/env", () => ({ policy: { appUrl: "http://localhost:3000" } }));
import { POST } from "@/app/api/v1/ai/listing-draft/route";
const facts = { kind: "ITEM", category: "BOOKS", unit: "UNIT", condition: "GOOD" };
const request = (body: unknown = facts) => new NextRequest("http://localhost:3000/api/v1/ai/listing-draft", { method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json" }, body: JSON.stringify(body) });
beforeEach(() => { vi.stubEnv("GROQ_API_KEY", "synthetic-test-key"); vi.stubEnv("GROQ_MODEL", "synthetic-test-model"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
describe("optional listing assistant", () => {
  it("returns only wording constructed from reviewed categorical input", async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: "2" } }] }));
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect((await response.json()).data).toEqual({ category: "BOOKS", description: "Books available. Condition: good. Unit: unit.", reviewRequired: true, provider: "GROQ" });
    const sent = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(JSON.parse(sent.messages[1].content)).toEqual(facts);
  });
  it.each(["Approved safe food until tomorrow", "1\n", null])("rejects unrecognized provider output %j", async (content) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content } }] })));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect((await response.json()).data).toBeUndefined();
  });
  it("keeps a manual path when provider quota fails or configuration is missing", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("quota", { status: 429 }));
    vi.stubGlobal("fetch", fetcher);
    expect((await POST(request())).status).toBe(503);
    vi.stubEnv("GROQ_API_KEY", "");
    expect((await POST(request())).status).toBe(503);
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("blocks personal text and safety data before contacting the provider", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    expect((await POST(request({ ...facts, facts: "private contact", allergens: "none" }))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
