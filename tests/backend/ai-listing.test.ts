import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
vi.mock("server-only", () => ({}));
const { getUser, rpc } = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn() }));
vi.mock("@/server/auth/client", () => ({ createRequestClient: () => ({
  client: { auth: { getUser }, rpc },
  finish: (response: NextResponse) => { response.headers.set("cache-control", "private, no-store"); return response; },
}) }));
vi.mock("@/server/config/env", () => ({ policy: { appUrl: "http://localhost:3000" } }));
import { POST } from "@/app/api/v1/ai/listing-draft/route";
const facts = { kind: "ITEM", category: "BOOKS", unit: "UNIT", condition: "GOOD" };
const request = (body: unknown = facts) => new NextRequest("http://localhost:3000/api/v1/ai/listing-draft", { method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json" }, body: JSON.stringify(body) });
const completion = (content: unknown = '{"style":"2"}', finish_reason = "stop") => Response.json({ choices: [{ message: { content }, finish_reason }] });
beforeEach(() => {
  vi.resetAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "10000000-0000-4000-8000-000000000001" } }, error: null });
  rpc.mockResolvedValue({ data: { allowed: true }, error: null });
  vi.stubEnv("GROQ_API_KEY", "synthetic-test-key");
  vi.stubEnv("GROQ_MODEL", "openai/gpt-oss-20b");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
describe("optional listing assistant", () => {
  it("returns only wording constructed from reviewed categorical input", async () => {
    const fetcher = vi.fn().mockResolvedValue(completion());
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect((await response.json()).data).toEqual({ category: "BOOKS", description: "Books available. Condition: good. Unit: unit.", reviewRequired: true, provider: "GROQ" });
    const sent = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(JSON.parse(sent.messages[1].content)).toEqual(facts);
    expect(sent).toMatchObject({ model: "openai/gpt-oss-20b", max_completion_tokens: 256, include_reasoning: false, reasoning_effort: "low", response_format: { type: "json_schema", json_schema: { strict: true } } });
    expect(sent).not.toHaveProperty("max_tokens");
    expect(fetcher.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(fetcher.mock.calls[0][1]).toMatchObject({ cache: "no-store", redirect: "error", headers: { authorization: "Bearer synthetic-test-key" } });
    expect(fetcher.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
  it("constructs food wording without adding safety or condition claims", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(completion('{"style":"1"}')));
    const response = await POST(request({ kind: "FOOD", category: "PACKAGED_FOOD", unit: "PACK" }));
    expect(response.status).toBe(200);
    expect((await response.json()).data.description).toBe("Offering packaged food. Unit: pack.");
  });
  it.each(["Approved safe food until tomorrow", "1\n", null, '{"style":"3"}', '{"style":"1","description":"Safe until tomorrow"}'])
  ("rejects unrecognized provider output %j", async (content) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(completion(content)));
    const response = await POST(request());
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.data).toBeUndefined();
    expect(body.error.message).toContain("manually");
  });
  it("rejects truncated completions even when the partial content looks valid", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(completion('{"style":"2"}', "length")));
    expect((await POST(request())).status).toBe(503);
  });
  it.each([401, 403, 500, 503])("keeps provider HTTP %i details private", async status => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private provider error", { status })));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private provider error");
  });
  it.each([new DOMException("private timeout", "TimeoutError"), new TypeError("private network failure")])
  ("keeps a manual path for transport failure %s", async error => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect((await response.json()).error.message).toContain("manually");
  });
  it("rejects malformed provider envelopes and JSON", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ choices: "invalid" })).mockResolvedValueOnce(new Response("not json"));
    vi.stubGlobal("fetch", fetcher);
    expect((await POST(request())).status).toBe(503);
    expect((await POST(request())).status).toBe(503);
  });
  it.each(["GROQ_API_KEY", "GROQ_MODEL"])("does not call the provider without %s", async name => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    vi.stubEnv(name, " ");
    expect((await POST(request())).status).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("exposes provider throttling as a retryable limit without leaking details", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private quota details", { status: 429 })));
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect((await response.json()).error).toMatchObject({ code: "RATE_LIMITED", message: expect.stringContaining("manually") });
  });
  it.each([
    { data: null, error: { code: "P0001", message: "RATE_LIMITED" } },
    { data: { _error: "RATE_LIMITED" }, error: null },
  ])("honors the shared account limit before contacting Groq", async result => {
    rpc.mockResolvedValue(result);
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([null, { allowed: false }])("requires explicit account authorization %j", async data => {
    rpc.mockResolvedValue({ data, error: null });
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await POST(request())).status).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects signed-out requests before using the provider", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await POST(request())).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects cross-origin requests before authentication", async () => {
    const input = request();
    input.headers.set("origin", "https://other.example");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await POST(input)).status).toBe(403);
    expect(getUser).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("blocks personal text and safety data before contacting the provider", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    expect((await POST(request({ ...facts, facts: "private contact", allergens: "none" }))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
