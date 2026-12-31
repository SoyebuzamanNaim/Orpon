import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
if (process.env.ORPON_LOCAL_API_TESTS !== "true") throw new Error("Use the disposable local runner.");
const manifest = JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE, "utf8"));
if (!["localhost", "127.0.0.1"].includes(new URL(manifest.projectUrl).hostname)) throw new Error("Refusing hosted data.");
const base = process.env.ORPON_TEST_BASE_URL;
async function actor(key) {
  const jar = new Map();
  const request = async (path, method = "GET", body, headers = {}) => {
    const response = await fetch(`${base}/api/v1${path}`, { method, headers: { origin: base, cookie: [...jar].map(([k,v]) => `${k}=${v}`).join("; "), ...(body instanceof FormData ? {} : { "content-type": "application/json" }), ...headers }, ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }) });
    for (const value of response.headers.getSetCookie()) { const pair=value.split(";")[0], i=pair.indexOf("="); if (pair.slice(i+1)) jar.set(pair.slice(0,i),pair.slice(i+1)); else jar.delete(pair.slice(0,i)); }
    return response;
  };
  const account = manifest.accounts.find(a => a.key === key);
  assert.equal((await request("/auth/login", "POST", { email: account.email, password: account.password })).status, 200);
  return request;
}
const item = () => ({ kind: "ITEM", title: "Synthetic photographed books", description: "Fictional solid-color illustration only", category: "BOOKS", unit: "UNIT", quantity: 2, area: "Demo North", publicPin: { latitude: 23.81, longitude: 90.41 }, pickupPointId: "60000000-0000-4000-8000-000000000001", pickupWindow: { start: new Date(Date.now()-60000).toISOString(), end: new Date(Date.now()+7200000).toISOString() }, condition: "GOOD" });
test("private draft photo upload, replay, public projection and deletion use real Storage", async () => {
  const donor = await actor("donor"), outsider = await actor("receiver");
  const created = await donor("/donations", "POST", item()); assert.equal(created.status,201);
  const listing = (await created.json()).data;
  const bytes = await sharp({ create: { width: 16, height: 16, channels: 3, background: "#ff00ff" } }).withMetadata().png().toBuffer();
  const form = () => { const data = new FormData(); data.set("file", new File([bytes], "synthetic.png", { type: "image/png" })); return data; };
  const key = randomUUID();
  const upload = () => donor(`/donations/${listing.id}/photos`, "POST", form(), { "idempotency-key": key });
  const saved = await upload(); assert.equal(saved.status,201);
  const photo = (await saved.json()).data;
  assert.equal((await upload()).status,201);
  const current = (await (await donor(`/donations/${listing.id}`)).json()).data;
  assert.equal(current.photos.length,1); assert.equal(current.photos[0].state,"READY");
  const path = `/donations/${listing.id}/photos/${photo.id}`;
  const own = await donor(path); assert.equal(own.status,200); assert.equal(own.headers.get("content-type"),"image/webp"); assert.match(own.headers.get("cache-control"),/no-store/);
  assert.equal((await sharp(Buffer.from(await own.arrayBuffer())).metadata()).exif,undefined);
  assert.equal((await outsider(path)).status,404);
  assert.equal((await fetch(`${base}/api/v1${path}`)).status,404);
  const stalePrivate = await fetch(`${base}/api/v1${path}`, { headers: { cookie: "orpon-auth=synthetic-stale-session" } });
  assert.equal(stalePrivate.status,404); assert.deepEqual(stalePrivate.headers.getSetCookie(),[]);
  assert.equal((await outsider(`/donations/${listing.id}/photos`, "POST", form(), { "idempotency-key": randomUUID() })).status,404);
  const bad = new FormData(); bad.set("file",new File(["<svg/>"],"bad.png",{type:"image/png"}));
  assert.equal((await donor(`/donations/${listing.id}/photos`,"POST",bad,{"idempotency-key":randomUUID()})).status,400);
  assert.equal((await donor(path,"DELETE",{})).status,200);
  assert.equal((await donor(path)).status,404);
  const second = await donor(`/donations/${listing.id}/photos`,"POST",form(),{"idempotency-key":randomUUID()}); assert.equal(second.status,201);
  const secondPhoto = (await second.json()).data;
  assert.equal((await donor(`/donations/${listing.id}/actions`,"POST",{action:"PUBLISH",reason:"Synthetic publication"})).status,200);
  const publicImage = await fetch(`${base}/api/v1/donations/${listing.id}/photos/${secondPhoto.id}`); assert.equal(publicImage.status,200);
  const stalePublic = await fetch(`${base}/api/v1/donations/${listing.id}/photos/${secondPhoto.id}`, { headers: { cookie: "orpon-auth=synthetic-stale-session" } });
  assert.equal(stalePublic.status,200); assert.deepEqual(stalePublic.headers.getSetCookie(),[]);
  // Published non-food items allow the owner to add/remove photos; outsiders remain denied.
  const third = await donor(`/donations/${listing.id}/photos`,"POST",form(),{"idempotency-key":randomUUID()}); assert.equal(third.status,201);
  const thirdPhoto = (await third.json()).data;
  assert.equal((await outsider(`/donations/${listing.id}/photos/${thirdPhoto.id}`,"DELETE",{})).status,404);
  assert.equal((await donor(`/donations/${listing.id}/photos/${thirdPhoto.id}`,"DELETE",{})).status,200);
  const admin = await actor("admin");
  assert.equal((await admin(`/donations/${listing.id}/photos/${secondPhoto.id}`,"DELETE",{})).status,200);
  assert.equal((await outsider(`/donations/${listing.id}`,"DELETE",{reason:"Unauthorized delete attempt"})).status,404);
  assert.equal((await admin(`/donations/${listing.id}`,"DELETE",{reason:"Admin cleanup of unclaimed listing"})).status,200);
  assert.equal((await fetch(`${base}/api/v1/donations/${listing.id}`)).status,404);
});
