import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
if (process.env.ORPON_LOCAL_API_TESTS !== "true") throw new Error("Use the disposable local runner.");
const manifest = JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE, "utf8"));
if (!["localhost", "127.0.0.1"].includes(new URL(manifest.projectUrl).hostname)) throw new Error("Refusing hosted data.");
const base = process.env.ORPON_TEST_BASE_URL;
async function actor(key) {
  const jar = new Map();
  async function request(path, method = "GET", body) {
    const response = await fetch(`${base}/api/v1${path}`, { method, headers: { origin: base, "content-type": "application/json", cookie: [...jar].map(([k,v]) => `${k}=${v}`).join("; ") }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    for (const value of response.headers.getSetCookie()) { const pair = value.split(";")[0], i = pair.indexOf("="); if (pair.slice(i + 1)) jar.set(pair.slice(0,i),pair.slice(i + 1)); else jar.delete(pair.slice(0,i)); }
    return { status: response.status, headers: response.headers, body: await response.text() };
  }
  const account = manifest.accounts.find(a => a.key === key);
  assert.equal((await request("/auth/login", "POST", { email: account.email, password: account.password })).status, 200);
  return request;
}
test("P5 private analytics and safe AI fallback", async () => {
  const business = await actor("businessA"), outsider = await actor("receiver");
  const me = JSON.parse((await business("/me")).body).data;
  const org = me.memberships.find(m => m.state === "ACTIVE")?.organizationId;
  assert.ok(org);
  const record = { date: new Date().toISOString().slice(0,10), category: "PRODUCE", unit: "KG", basis: "MEASURED", produced: 10, surplus: 4, rescued: 2, discarded: 1 };
  assert.equal((await business(`/organizations/${org}/waste-records`, "POST", record)).status, 201);
  assert.equal((await outsider(`/organizations/${org}/waste-analytics?from=${record.date}&to=${record.date}`)).status, 404);
  const analytics = await business(`/organizations/${org}/waste-analytics?from=${record.date}&to=${record.date}`);
  assert.equal(analytics.status, 200); assert.equal(JSON.parse(analytics.body).data.weeks[0].unaccountedSurplus, 1);
  const from = `${record.date}T00:00:00Z`, to = `${record.date}T23:59:59Z`;
  const query = `organizationId=${org}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  assert.equal((await outsider(`/reports/impact-export?${query}`)).status, 404);
  const report = await business(`/reports/impact-export?${query}`);
  assert.equal(report.status, 200); assert.match(report.headers.get("content-type"), /text\/csv/); assert.match(report.body, /Synthetic confirmed handovers/);
  assert.equal((await business("/ai/listing-draft", "POST", { kind: "ITEM", category: "BOOKS", unit: "UNIT", condition: "GOOD" })).status, 503);
  assert.equal((await business("/ai/listing-draft", "POST", { kind: "ITEM", category: "BOOKS", unit: "UNIT", condition: "GOOD", email: "private@example.test" })).status, 400);
});
test("completion profile, draft discovery, qualified queues and public reliability stay scoped", async () => {
  const business = await actor("businessA"), outsider = await actor("receiver"), reviewer = await actor("admin");
  const profile = await outsider("/me/profile");
  assert.equal(profile.status, 200);
  assert.match(profile.headers.get("cache-control"), /no-store/);
  assert.equal(JSON.parse(profile.body).data.userId, manifest.accounts.find(a => a.key === "receiver").userId);
  assert.equal((await outsider("/admin/food-reviews")).status, 403);
  assert.equal((await reviewer("/admin/food-reviews")).status, 200);
  assert.equal((await outsider("/admin/conversation-reports")).status, 403);
  assert.equal((await reviewer("/admin/conversation-reports")).status, 200);
  const me = JSON.parse((await business("/me")).body).data;
  const org = me.memberships.find(m => m.state === "ACTIVE").organizationId;
  const created = await business("/campaigns", "POST", { organizerOrgId: org, title: "Synthetic discovery draft", objective: "Disposable private draft discovery", deadline: new Date(Date.now()+86400000).toISOString(), targets: [{ category: "BOOKS", unit: "UNIT", quantity: 2 }] });
  assert.equal(created.status, 201);
  const campaign = JSON.parse(created.body).data;
  const mine = await business("/me/campaigns?limit=100");
  assert.equal(mine.status, 200);
  assert.ok(JSON.parse(mine.body).data.some(row => row.id === campaign.id && row.status === "DRAFT"));
  assert.ok(!JSON.parse((await outsider("/me/campaigns?limit=100")).body).data.some(row => row.id === campaign.id));
  assert.equal((await outsider(`/campaigns/${campaign.id}/participants`)).status, 404);
  assert.equal((await business(`/campaigns/${campaign.id}/participants`)).status, 200);
  const reliability = await outsider(`/organizations/${org}/reliability`);
  assert.equal(reliability.status, 200);
  assert.equal(JSON.parse(reliability.body).data.synthetic, true);
});
