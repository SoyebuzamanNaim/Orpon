import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
if (process.env.ORPON_LOCAL_API_TESTS !== "true") throw new Error("Use the disposable local API runner.");
const manifest = JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE, "utf8"));
const base = process.env.ORPON_TEST_BASE_URL;
if (!["localhost", "127.0.0.1"].includes(new URL(manifest.projectUrl).hostname)) throw new Error("Refusing a hosted database.");
const personas = Object.fromEntries(manifest.accounts.map(a => [a.key, a]));
function actor() {
  const jar = new Map();
  return async (path, method = "GET", body, key) => {
    const response = await fetch(`${base}/api/v1${path}`, { method, headers: { origin: base, "content-type": "application/json", cookie: [...jar].map(([k,v]) => `${k}=${v}`).join("; "), ...(key && { "idempotency-key": key }) }, ...(body !== undefined && { body: JSON.stringify(body) }) });
    for (const value of response.headers.getSetCookie()) {
      const pair = value.split(";")[0], n = pair.indexOf("=");
      if (!pair.slice(n+1)) jar.delete(pair.slice(0,n)); else jar.set(pair.slice(0,n), pair.slice(n+1));
    }
    return { status: response.status, ...await response.json() };
  };
}
const at = minutes => new Date(Date.now() + minutes * 60000).toISOString();
const item = quantity => ({ kind: "ITEM", title: `Synthetic books ${randomUUID().slice(0,8)}`, description: "Fictional demonstration only", category: "BOOKS", unit: "UNIT", quantity, area: "Demo North", publicPin: { latitude: 23.81, longitude: 90.41 }, pickupPointId: "60000000-0000-4000-8000-000000000001", pickupWindow: { start: at(-1), end: at(120) }, condition: "GOOD" });
test("P2 persisted rescue and inventory safety", async t => {
  const donor = actor(), receiver = actor(), other = actor(), admin = actor();
  for (const [request,key] of [[donor,"donor"],[receiver,"receiver"],[other,"businessB"],[admin,"admin"]]) {
    const { email,password } = personas[key];
    assert.equal((await request("/auth/login", "POST", { email,password })).status, 200, `Synthetic ${key} login`);
  }
  async function listing(quantity = 1) {
    const created = await donor("/donations", "POST", item(quantity), randomUUID());
    assert.equal(created.status, 201);
    assert.equal((await donor(`/donations/${created.data.id}/actions`, "POST", { action: "PUBLISH", reason: "Synthetic publication" })).status, 200);
    return created.data.id;
  }
  async function claim(request, id, quantity = 1, needId) {
    const response = await request("/claims", "POST", { listingId: id, quantity, method: "SELF_PICKUP", ...(needId && { needId }) });
    assert.equal(response.status, 201);
    return response.data;
  }
  async function approve(c, quantity) {
    return donor(`/claims/${c.id}/actions`, "POST", { action: "APPROVE", ...(quantity && { quantity }), reason: "Synthetic approval" }, randomUUID());
  }
  async function redeem(request, taskId, stage, token) {
    return request(`/tasks/${taskId}/redeem-handover`, "POST", { stage, token, safetyConfirmed: true });
  }
  await t.test("invalid categories, exact pins, injected state and unauthenticated writes fail", async () => {
    assert.equal((await actor()("/donations", "POST", item(1))).status, 401);
    for (const extra of [{ category: "MEDICINE" }, { quantity: 0.5 }, { status: "PUBLISHED" }, { publicPin: { latitude: 23.812345, longitude: 90.41 } }]) assert.equal((await donor("/donations", "POST", { ...item(1), ...extra })).status, 400);
  });
  await t.test("two concurrent approvals cannot oversell one unit", async () => {
    const id = await listing();
    const a = await claim(receiver,id), b = await claim(other,id);
    const responses = await Promise.all([approve(a),approve(b)]);
    assert.deepEqual(responses.map(r => r.status).sort(),[200,409]);
    const current = await donor(`/donations/${id}`);
    assert.equal(current.data.availableQuantity,0);
    assert.equal(current.data.reservedQuantity,1);
  });
  await t.test("partial quantity and independent one-use PIN confirmations fulfil a need once", async () => {
    const id = await listing(4);
    const need = await receiver("/needs", "POST", { kind: "ITEM", category: "BOOKS", unit: "UNIT", quantity: 2, urgency: "URGENT", deadline: at(120), area: "Demo North", publicPin: { latitude: 23.81, longitude: 90.41 } });
    assert.equal(need.status,201);
    const c = await claim(receiver,id,2,need.data.id);
    const approved = await approve(c,1);
    assert.equal(approved.status,200);
    const taskId = approved.data.taskId;
    assert.equal((await other(`/tasks/${taskId}`)).status,404);
    assert.equal((await donor(`/tasks/${taskId}/actions`,"POST",{ action:"CONFIRM_RECEIPT",safetyConfirmed:true })).status,422);
    const pin = await donor(`/tasks/${taskId}/handover-token`,"POST",{stage:"PICKUP"});
    assert.equal(pin.status,200);
    assert.equal((await redeem(donor,taskId,"PICKUP",pin.data.token)).status,403);
    assert.equal((await redeem(receiver,taskId,"PICKUP",pin.data.token)).status,200);
    assert.notEqual((await redeem(receiver,taskId,"PICKUP",pin.data.token)).status,200);
    const receipt = await donor(`/tasks/${taskId}/handover-token`,"POST",{stage:"RECEIPT"});
    assert.equal(receipt.status,200);
    assert.equal((await redeem(receiver,taskId,"RECEIPT",receipt.data.token)).status,200);
    assert.notEqual((await redeem(receiver,taskId,"RECEIPT",receipt.data.token)).status,200);
    const stock = (await donor(`/donations/${id}`)).data;
    assert.equal(stock.availableQuantity,3); assert.equal(stock.deliveredQuantity,1);
    const currentNeed = (await receiver(`/needs/${need.data.id}`)).data;
    assert.equal(currentNeed.fulfilledQuantity,1); assert.equal(currentNeed.committedQuantity,1);
  });
  await t.test("wrong PIN attempts persist and rate-limit without accepting a real PIN", async () => {
    const id=await listing(),c=await claim(receiver,id),approved=await approve(c);
    const taskId=approved.data.taskId;
    const issued=await donor(`/tasks/${taskId}/handover-token`,"POST",{stage:"PICKUP"});
    const wrong=issued.data.token==="00000000"?"11111111":"00000000";
    for(let n=0;n<5;n++) assert.equal((await redeem(receiver,taskId,"PICKUP",wrong)).status,409);
    assert.equal((await redeem(receiver,taskId,"PICKUP",issued.data.token)).status,429);
  });
  await t.test("failed delivery after pickup retains custody and cannot reopen stock", async () => {
    const id=await listing(),c=await claim(receiver,id),approved=await approve(c),taskId=approved.data.taskId;
    const pin=await donor(`/tasks/${taskId}/handover-token`,"POST",{stage:"PICKUP"});
    assert.equal((await redeem(receiver,taskId,"PICKUP",pin.data.token)).status,200);
    assert.equal((await receiver(`/claims/${c.id}/actions`,"POST",{action:"CANCEL",reason:"After pickup"})).status,409);
    assert.equal((await receiver(`/tasks/${taskId}/actions`,"POST",{action:"FAIL",reason:"Synthetic failed delivery"})).status,200);
    const stock=(await donor(`/donations/${id}`)).data;
    assert.equal(stock.availableQuantity,0); assert.equal(stock.inCustodyQuantity,1);
  });
  await t.test("food requires separate qualified review and recall blocks reserved pickup", async () => {
    const application=await donor("/verification-requests","POST",{target:{type:"FOOD_DONOR",donorClass:"HOUSEHOLD_PACKAGED"},details:"Synthetic food permission"});
    assert.equal(application.status,201);
    assert.equal((await admin(`/admin/verifications/${application.data.id}/decision`,"POST",{action:"APPROVE",reason:"Synthetic reviewer only"})).status,200);
    const { condition,...input }=item(2);
    void condition;
    const food={...input,kind:"FOOD",category:"PACKAGED_FOOD",unit:"PACK",food:{source:"HOUSEHOLD_PACKAGED",ingredients:"Synthetic grains",allergens:"Synthetic gluten",preparedAt:at(-5),bestBefore:at(100),storage:"AMBIENT",storageHistory:"Synthetic known storage",historyKnown:true,sealed:true,contaminationFree:true,temperatureCelsius:24}};
    assert.equal((await donor("/donations","POST",{...food,food:{...food.food,historyKnown:false}})).status,400);
    const created=await donor("/donations","POST",food); assert.equal(created.status,201);
    const id=created.data.id;
    assert.equal((await donor(`/donations/${id}/actions`,"POST",{action:"PUBLISH",reason:"Bypass review"})).status,403);
    assert.equal((await donor(`/donations/${id}/actions`,"POST",{action:"SUBMIT",reason:"Synthetic review request"})).status,200);
    assert.equal((await donor(`/donations/${id}/food-review`,"POST",{decision:"APPROVE",reason:"Self review"})).status,403);
    assert.equal((await admin(`/donations/${id}/food-review`,"POST",{decision:"APPROVE",reason:"Synthetic qualified review"})).status,200);
    const c=await claim(receiver,id),approved=await approve(c),taskId=approved.data.taskId;
    const pin=await donor(`/tasks/${taskId}/handover-token`,"POST",{stage:"PICKUP"}); assert.equal(pin.status,200);
    const recall=await admin(`/food-batches/${created.data.batchId}/recall`,"POST",{action:"RECALL",reason:"Synthetic recall test"}); assert.equal(recall.status,200);
    assert.equal((await donor(`/donations/${id}`)).data.availableQuantity,0);
    assert.notEqual((await redeem(receiver,taskId,"PICKUP",pin.data.token)).status,200);
    assert.equal((await other("/claims","POST",{listingId:id,quantity:1,method:"SELF_PICKUP"})).status,410);
    assert.equal((await receiver("/admin/incidents")).status,403);
  });
});
