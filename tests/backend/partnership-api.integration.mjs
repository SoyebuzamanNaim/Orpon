import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
if(process.env.ORPON_LOCAL_API_TESTS!=="true") throw new Error("Use the disposable local runner.");
const manifest=JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE,"utf8"));
if(!["localhost","127.0.0.1"].includes(new URL(manifest.projectUrl).hostname)) throw new Error("Refusing hosted data.");
const base=process.env.ORPON_TEST_BASE_URL;
const at=n=>new Date(Date.now()+n*60000).toISOString();
async function login(key){
 const jar=new Map();
 const request=async(path,method="GET",body)=>{
  const r=await fetch(`${base}/api/v1${path}`,{method,headers:{origin:base,"content-type":"application/json",cookie:[...jar].map(([k,v])=>`${k}=${v}`).join("; "),"idempotency-key":randomUUID()},...(body!==undefined&&{body:JSON.stringify(body)})});
  for(const value of r.headers.getSetCookie()){const pair=value.split(";")[0],n=pair.indexOf("=");if(pair.slice(n+1))jar.set(pair.slice(0,n),pair.slice(n+1));else jar.delete(pair.slice(0,n));}
  return {status:r.status,...await r.json()};
 };
 const {email,password}=manifest.accounts.find(a=>a.key===key);
 const r=await request("/auth/login","POST",{email,password});assert.equal(r.status,200,`Synthetic ${key} login`);
 return {request,org:r.data.memberships[0]?.organizationId};
}
test("P3 real multi-party campaign counts confirmed allocations only",async t=>{
 const businessA=await login("businessA"),businessB=await login("businessB"),ngo=await login("ngo"),unrelated=await login("receiver");
 let campaign,target;const contributions=[];
 const before=(await ngo.request("/impact")).data.confirmedEvents;
 await t.test("both businesses require separate NGO consent before campaign participation",async()=>{
  for(const business of [businessA,businessB]){
   const p=await business.request("/partnerships","POST",{requesterOrgId:business.org,recipientOrgId:ngo.org,purpose:"Synthetic joint book rescue",responsibilities:"Business supplies; NGO independently receives"});assert.equal(p.status,201);
   assert.equal((await business.request(`/partnerships/${p.data.id}/actions`,"POST",{action:"ACCEPT",reason:"Self approval attempt"})).status,403);
   assert.equal((await ngo.request(`/partnerships/${p.data.id}/actions`,"POST",{action:"ACCEPT",reason:"Synthetic NGO consent"})).status,200);
  }
  const created=await ngo.request("/campaigns","POST",{organizerOrgId:ngo.org,title:"Synthetic shared books",objective:"Two organizations contribute one unit each",deadline:at(180),targets:[{category:"BOOKS",unit:"UNIT",quantity:2}]});
  assert.equal(created.status,201);campaign=created.data;target=campaign.targets[0];
  assert.equal((await ngo.request(`/campaigns/${campaign.id}/actions`,"POST",{action:"PUBLISH",reason:"Synthetic publish"})).status,200);
  for(const business of [businessA,businessB]){
   assert.equal((await ngo.request(`/campaigns/${campaign.id}/actions`,"POST",{action:"INVITE",organizationId:business.org,reason:"Synthetic invitation"})).status,200);
   assert.equal((await business.request(`/campaigns/${campaign.id}/actions`,"POST",{action:"JOIN",organizationId:business.org,reason:"Synthetic consent"})).status,200);
  }
 });
 await t.test("pledges do not update delivery or impact totals",async()=>{
  for(const business of [businessA,businessB]){
   const pledge=await business.request(`/campaigns/${campaign.id}/contributions`,"POST",{targetId:target.id,organizationId:business.org,quantity:1,unit:"UNIT"});assert.equal(pledge.status,201);contributions.push(pledge.data);
  }
  const current=(await ngo.request(`/campaigns/${campaign.id}`)).data;
  assert.equal(current.participantCount,3);assert.equal(current.targets[0].pledged,2);assert.equal(current.targets[0].confirmed,0);
  assert.equal((await ngo.request("/impact")).data.confirmedEvents,before);
  assert.equal((await unrelated.request(`/campaigns/${campaign.id}/contributions`)).status,404);
 });
 await t.test("two independent handovers fulfil one target without double counting",async()=>{
  assert.equal((await ngo.request(`/organizations/${ngo.org}/capacity`,"PATCH",{category:"BOOKS",unit:"UNIT",quantity:2,window:{start:at(-5),end:at(180)}})).status,200);
  for(let index=0;index<2;index++){
   const business=[businessA,businessB][index];
   const listing=await business.request("/donations","POST",{kind:"ITEM",organizationId:business.org,title:"Synthetic campaign book",description:"Synthetic delivery demonstration",category:"BOOKS",unit:"UNIT",quantity:1,area:"Demo North",publicPin:{latitude:23.81,longitude:90.41},pickupPointId:"60000000-0000-4000-8000-000000000001",pickupWindow:{start:at(-1),end:at(120)},condition:"GOOD"});assert.equal(listing.status,201);
   assert.equal((await business.request(`/donations/${listing.data.id}/actions`,"POST",{action:"PUBLISH",reason:"Synthetic listing"})).status,200);
   const claim=await ngo.request("/claims","POST",{listingId:listing.data.id,organizationId:ngo.org,quantity:1,method:"SELF_PICKUP"});assert.equal(claim.status,201);
   const approved=await business.request(`/claims/${claim.data.id}/actions`,"POST",{action:"APPROVE",reason:"Synthetic approval"});assert.equal(approved.status,200);
   const linked=await business.request(`/contributions/${contributions[index].id}/actions`,"POST",{action:"LINK_ALLOCATION",allocationId:claim.data.id,reason:"Real synthetic allocation link"});assert.equal(linked.status,200);
   assert.equal(linked.data.confirmed,0);assert.equal(linked.data.reserved,1);
   const taskId=approved.data.taskId;
   for(const stage of ["PICKUP","RECEIPT"]){
    const issued=await business.request(`/tasks/${taskId}/handover-token`,"POST",{stage});assert.equal(issued.status,200);
    assert.equal((await ngo.request(`/tasks/${taskId}/redeem-handover`,"POST",{stage,token:issued.data.token,safetyConfirmed:true})).status,200);
   }
   assert.equal((await ngo.request(`/campaigns/${campaign.id}`)).data.targets[0].confirmed,index+1);
   assert.equal((await business.request(`/contributions/${contributions[index].id}/actions`,"POST",{action:"WITHDRAW",reason:"Cannot erase confirmed contribution"})).status,409);
  }
  const completed=await ngo.request(`/campaigns/${campaign.id}/actions`,"POST",{action:"CLOSE",reason:"Two real synthetic handovers completed"});assert.equal(completed.status,200);assert.equal(completed.data.status,"COMPLETED");
  assert.equal((await ngo.request("/impact")).data.confirmedEvents,before+2);
  assert.equal((await unrelated.request(`/me/impact?organizationId=${ngo.org}`)).status,404);
  assert.equal((await ngo.request("/dashboard")).status,200);
 });
});
