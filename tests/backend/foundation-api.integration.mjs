import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

if (process.env.ORPON_LOCAL_API_TESTS !== "true") throw new Error("Run through npm run test:api against disposable local Supabase only.");
const base = process.env.ORPON_TEST_BASE_URL;
const manifest = JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE,"utf8"));
if (manifest.projectUrl !== process.env.NEXT_PUBLIC_SUPABASE_URL || !["127.0.0.1","localhost"].includes(new URL(manifest.projectUrl).hostname)) throw new Error("Tests refuse hosted or mismatched account manifests.");
const personas = Object.fromEntries(manifest.accounts.map((account) => [account.key,account]));

function actor() {
  const jar = new Map();
  return {
    async request(path, method="GET", body, headers={}) {
      const response = await fetch(`${base}/api/v1${path}`, {
        method, headers: { origin: base, "content-type": "application/json", cookie: [...jar].map(([key,value])=>`${key}=${value}`).join("; "), ...headers },
        ...(body !== undefined && { body: JSON.stringify(body) }), redirect: "manual",
      });
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(";");
        const separator = pair.indexOf("=");
        const key = pair.slice(0,separator), value = pair.slice(separator+1);
        if (!value || /max-age=0/i.test(cookie)) jar.delete(key); else jar.set(key,value);
      }
      const result = await response.json();
      assert.match(response.headers.get("cache-control"), /no-store/);
      assert.ok(result.meta?.requestId || result.error?.requestId, "Every response has a request trace");
      return { status: response.status, result, headers: response.headers };
    },
    cookies() { return [...jar]; },
  };
}
async function login(key) {
  const session = actor();
  const { email,password,role } = personas[key];
  const response = await session.request("/auth/login","POST",{ email,password });
  assert.equal(response.status,200,`Synthetic ${key} login succeeds`);
  assert.ok(response.result.data.roles.includes(role),`Synthetic ${key} has its real approved role`);
  assert.equal(response.result.data.demoMode,true);
  assert.ok(session.cookies().length>0,"SSR session cookies were set");
  assert.match(response.headers.get("set-cookie"),/HttpOnly/i);
  return session;
}

test("P1 uses persisted auth, authorization and verification across independent sessions", async (t) => {
  const guest=actor();
  let donor,other,admin,organization,application;
  await t.test("unauthenticated, invalid-payload and cross-origin requests are rejected",async()=>{
    assert.equal((await guest.request("/me")).status,401);
    assert.equal((await guest.request("/auth/login","POST",{ email:"invalid",password:"x" })).status,400);
    assert.equal((await guest.request("/auth/login","POST",{ email:personas.donor.email,password:"wrong" })).status,401);
    assert.equal((await guest.request("/auth/login","POST",{ email:personas.donor.email,password:"wrong" },{ origin:"https://unrelated.example" })).status,403);
    assert.equal((await guest.request("/auth/register","POST",{ displayName:"Synthetic",email:"synthetic@example.test",password:"Synthetic-password-123",roles:["ADMIN"] })).status,400);
  });
  await t.test("expired reads cannot clear cookies belonging to a newer login",async()=>{
    const response=await guest.request("/me","GET",undefined,{cookie:"orpon-auth=synthetic-stale-session"});
    assert.equal(response.status,401);
    assert.deepEqual(response.headers.getSetCookie(),[],"Automatic authentication failures must not overwrite browser cookies");
    for (const path of ["/organizations", "/donations", "/pickup-points", "/campaigns", "/allocation-policy"]) {
      const publicRead=await guest.request(path,"GET",undefined,{cookie:"orpon-auth=synthetic-stale-session"});
      assert.equal(publicRead.status,200,`${path} stays publicly readable with stale cookies`);
      assert.deepEqual(publicRead.headers.getSetCookie(),[],"Public fallback does not overwrite a newer session");
    }
  });
  await t.test("every seeded role logs in using real Auth sessions",async()=>{
    donor=await login("donor"); other=await login("receiver"); admin=await login("admin");
    for(const key of ["businessA","businessB","ngo","volunteer","sponsor","community","handler"]) await login(key);
  });
  await t.test("registration creates only an approved individual role",async()=>{
    const signup=actor();
    const response=await signup.request("/auth/register","POST",{ displayName:"Synthetic New Member",email:`p1-${randomUUID()}@demo.orpon.test`,password:"Synthetic-password-123" });
    assert.equal(response.status,201);
    assert.equal(response.result.data.state,"AUTHENTICATED");
    assert.deepEqual(response.result.data.session.roles,["INDIVIDUAL"]);
    assert.equal((await signup.request("/me")).status,200);
    assert.equal((await signup.request("/admin/users")).status,403);
  });
  await t.test("profile changes persist and refuse privilege fields",async()=>{
    assert.equal((await donor.request("/me/profile","PATCH",{ roles:["ADMIN"] })).status,400);
    const response=await donor.request("/me/profile","PATCH",{ displayName:"Synthetic Donor Updated",area:"Demo South" });
    assert.equal(response.status,200);
    assert.equal(response.result.data.area,"Demo South");
    assert.match(response.result.data.updatedAt,/Z$/);
    assert.equal((await donor.request("/me")).result.data.displayName,"Synthetic Donor Updated");
  });
  await t.test("pending organizations stay scoped and reject IDOR",async()=>{
    const response=await donor.request("/organizations","POST",{ name:"Synthetic P1 Pantry",type:"NGO",description:"Demo only",capabilities:["PACKAGING"],area:"Demo South" });
    assert.equal(response.status,201);
    organization=response.result.data;
    assert.equal(organization.verificationState,"PENDING");
    assert.equal((await donor.request(`/organizations/${organization.id}`)).status,200);
    assert.equal((await guest.request(`/organizations/${organization.id}`)).status,404);
    assert.equal((await other.request(`/organizations/${organization.id}`,"PATCH",{ name:"Unauthorized change" })).status,404);
    const apply=await donor.request("/verification-requests","POST",{ target:{type:"ORGANIZATION",organizationId:organization.id},details:"Synthetic supporting information" });
    assert.equal(apply.status,201); application=apply.result.data;
    assert.equal((await other.request("/verification-requests")).result.data.some((item)=>item.id===application.id),false);
    assert.equal((await donor.request("/admin/verifications")).status,403);
  });
  await t.test("qualified admin approval is persistent, audited and idempotent",async()=>{
    const queue=await admin.request("/admin/verifications?state=PENDING&limit=100");
    assert.equal(queue.status,200); assert.ok(queue.result.data.some((item)=>item.id===application.id));
    const path=`/admin/verifications/${application.id}/decision`;
    const body={action:"APPROVE",reason:"Synthetic review completed"};
    const headers={"idempotency-key":`api-test-${randomUUID()}`};
    const decision=await admin.request(path,"POST",body,headers);
    assert.equal(decision.status,200); assert.equal(decision.result.data.state,"APPROVED");
    const retry=await admin.request(path,"POST",body,headers);
    assert.equal(retry.status,200); assert.deepEqual(retry.result.data,decision.result.data);
    assert.equal((await admin.request(path,"POST",{...body,reason:"Different payload"},headers)).status,409);
    const publicOrg=await guest.request(`/organizations/${organization.id}`);
    assert.equal(publicOrg.status,200);
    for(const key of ["memberships","details","evidenceIds","email","createdBy"]) assert.equal(Object.hasOwn(publicOrg.result.data,key),false);
    assert.ok((await donor.request("/me")).result.data.roles.includes("NGO"));
  });
  await t.test("directory filters and cursors have stable real pagination",async()=>{
    const first=await guest.request("/organizations?limit=1");
    assert.equal(first.status,200); assert.equal(first.result.data.length,1); assert.ok(first.result.meta.nextCursor);
    const second=await guest.request(`/organizations?limit=1&cursor=${first.result.meta.nextCursor}`);
    assert.equal(second.status,200); assert.notEqual(second.result.data[0].id,first.result.data[0].id);
    const filtered=await guest.request("/organizations?type=NGO&area=Demo%20South&capability=PACKAGING&search=P1");
    assert.equal(filtered.result.data.length,1); assert.equal(filtered.result.data[0].id,organization.id);
  });
  await t.test("role applications cannot grant admin; approved volunteer role appears",async()=>{
    assert.equal((await donor.request("/verification-requests","POST",{target:{type:"ROLE",requestedRole:"ADMIN"},details:"Synthetic"})).status,400);
    const request=await donor.request("/verification-requests","POST",{target:{type:"ROLE",requestedRole:"VOLUNTEER"},details:"Synthetic volunteer application"});
    assert.equal(request.status,201);
    assert.equal((await admin.request(`/admin/verifications/${request.result.data.id}/decision`,"POST",{action:"APPROVE",reason:"Synthetic role review"})).status,200);
    assert.ok((await donor.request("/me")).result.data.roles.includes("VOLUNTEER"));
  });
  await t.test("existing sessions are denied during suspension and restored only by admin",async()=>{
    const path=`/admin/users/${personas.donor.userId}/actions`;
    assert.equal((await admin.request(path,"POST",{action:"SUSPEND",reason:"Synthetic suspension test"})).status,200);
    assert.equal((await donor.request("/me")).status,403);
    assert.equal((await donor.request("/me/profile","PATCH",{area:"Demo North"})).status,403);
    assert.equal((await admin.request(path,"POST",{action:"REINSTATE",reason:"Synthetic reinstatement test"})).status,200);
    assert.equal((await donor.request("/me")).status,200);
    assert.equal((await admin.request(`/admin/users/${personas.admin.userId}/actions`,"POST",{action:"SUSPEND",reason:"Self suspension attempt"})).status,403);
    const users=await admin.request("/admin/users?limit=1&state=ACTIVE");
    assert.equal(users.status,200); assert.equal(users.result.data.length,1);
    assert.equal(Object.hasOwn(users.result.data[0],"email"),false);
  });
  await t.test("organization edits require fresh review and cannot replay an old approval",async()=>{
    const edit=await donor.request(`/organizations/${organization.id}`,"PATCH",{description:"Synthetic updated description"});
    assert.equal(edit.status,200); assert.equal(edit.result.data.verificationState,"PENDING");
    assert.equal((await guest.request(`/organizations/${organization.id}`)).status,404);
    const stale=await admin.request(`/admin/verifications/${application.id}/decision`,"POST",{action:"APPROVE",reason:"Stale synthetic approval"});
    assert.equal(stale.status,409);
    const apply=await donor.request("/verification-requests","POST",{target:{type:"ORGANIZATION",organizationId:organization.id},details:"Synthetic updated supporting details"});
    assert.equal(apply.status,201);
    const reject=await admin.request(`/admin/verifications/${apply.result.data.id}/decision`,"POST",{action:"REJECT",reason:"Synthetic rejection with reason"});
    assert.equal(reject.status,200); assert.equal(reject.result.data.state,"REJECTED");
  });
  await t.test("a stale cookie cannot authenticate a session",async()=>{
    const stale=actor();
    const cookie="orpon-auth=base64-"+Buffer.from(JSON.stringify({access_token:"expired.invalid.session",refresh_token:"invalid-refresh-token",expires_at:1,token_type:"bearer"})).toString("base64url");
    assert.equal((await stale.request("/me","GET",undefined,{cookie})).status,401);
  });
  await t.test("publishable clients cannot bypass table boundaries or run maintenance",async()=>{
    const client=createClient(manifest.projectUrl,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const { error: denied }=await client.from("role_grants").insert({user_id:personas.donor.userId,role:"ADMIN",state:"APPROVED"});
    assert.ok(denied);
    const { error: maintenance }=await client.rpc("orpon_seed_demo",{p_accounts:{}});
    assert.ok(maintenance);
  });
  await t.test("logout clears SSR cookies; subsequent session access fails",async()=>{
    const response=await donor.request("/auth/logout","POST",{});
    assert.equal(response.status,200); assert.equal(response.result.data.sessionCleared,true);
    assert.equal(donor.cookies().length,0);
    assert.equal((await donor.request("/me")).status,401);
  });
});
