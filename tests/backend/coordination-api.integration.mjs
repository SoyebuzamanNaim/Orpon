import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
if(process.env.ORPON_LOCAL_API_TESTS!=="true")throw new Error("Use the local disposable runner.");
const manifest=JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE,"utf8"));
if(!["localhost","127.0.0.1"].includes(new URL(manifest.projectUrl).hostname))throw new Error("Refusing hosted data.");
const base=process.env.ORPON_TEST_BASE_URL,at=n=>new Date(Date.now()+n*60000).toISOString();
async function login(key){const jar=new Map();const req=async(path,method="GET",body,key=randomUUID())=>{
 const response=await fetch(`${base}/api/v1${path}`,{method,headers:{origin:base,"content-type":"application/json","idempotency-key":key,cookie:[...jar].map(([k,v])=>`${k}=${v}`).join("; ")},...(body!==undefined&&{body:JSON.stringify(body)})});
 for(const value of response.headers.getSetCookie()){const pair=value.split(";")[0],i=pair.indexOf("=");if(pair.slice(i+1))jar.set(pair.slice(0,i),pair.slice(i+1));else jar.delete(pair.slice(0,i));}return{status:response.status,...await response.json()};};
 const {email,password}=manifest.accounts.find(a=>a.key===key);assert.equal((await req("/auth/login","POST",{email,password})).status,200,`Synthetic ${key} login`);return req;}
const item=()=>({kind:"ITEM",title:"Synthetic coordination books",description:"Synthetic coordination only",category:"BOOKS",unit:"UNIT",quantity:1,area:"Demo North",publicPin:{latitude:23.81,longitude:90.41},pickupPointId:"60000000-0000-4000-8000-000000000001",pickupWindow:{start:at(-1),end:at(120)},condition:"GOOD"});
test("P4 private coordination and fresh recurring drafts",async t=>{
 const donor=await login("donor"),receiver=await login("receiver"),volunteer=await login("volunteer"),other=await login("businessB"),admin=await login("admin");let claimId,conversationId;
 async function task(request=receiver,method="SELF_PICKUP"){
  const listing=await donor("/donations","POST",item());assert.equal(listing.status,201);
  assert.equal((await donor(`/donations/${listing.data.id}/actions`,"POST",{action:"PUBLISH",reason:"Synthetic publish"})).status,200);
  const c=await request("/claims","POST",{listingId:listing.data.id,quantity:1,method});assert.equal(c.status,201);
  const approved=await donor(`/claims/${c.data.id}/actions`,"POST",{action:"APPROVE",reason:"Synthetic approve"});assert.equal(approved.status,200);
  return{listingId:listing.data.id,claimId:c.data.id,taskId:approved.data.taskId};
 }
 await t.test("context participants alone can read/send; retry and block work",async()=>{
  ({claimId}=await task());
  const conversation=await donor("/conversations","POST",{contextType:"CLAIM",contextId:claimId});assert.equal(conversation.status,201);conversationId=conversation.data.id;
  const key=randomUUID();for(let n=0;n<2;n++)assert.equal((await donor(`/conversations/${conversationId}/messages`,"POST",{body:"Synthetic pickup coordination"},key)).status,201);
  assert.equal((await volunteer(`/conversations/${conversationId}/messages`)).status,404);
  assert.equal((await volunteer(`/conversations/${conversationId}/messages`,"POST",{body:"Unrelated message"})).status,404);
  const messages=await receiver(`/conversations/${conversationId}/messages`);assert.equal(messages.status,200);assert.equal(messages.data.length,1);
  assert.equal((await receiver(`/conversations/${conversationId}/actions`,"POST",{action:"BLOCK"})).status,200);
  assert.equal((await donor(`/conversations/${conversationId}/messages`,"POST",{body:"Blocked attempt"})).status,403);
  assert.equal((await receiver(`/conversations/${conversationId}/actions`,"POST",{action:"UNBLOCK"})).status,200);
 });
 await t.test("notification read never resolves a critical recall",async()=>{
  const inbox=await receiver("/notifications?limit=100");assert.equal(inbox.status,200);
  const recall=inbox.data.find(n=>n.eventType==="FOOD_RECALLED");assert.ok(recall);
  assert.equal((await other(`/notifications/${recall.id}/read`,"POST",{})).status,404);
  const read=await receiver(`/notifications/${recall.id}/read`,"POST",{});assert.equal(read.status,200);assert.ok(read.data.readAt);assert.equal(read.data.resolvedAt,null);
 });
 await t.test("availability bounds assignment and prevents overlapping tasks/deletion",async()=>{
  const slot=await volunteer("/availability","POST",{start:at(-2),end:at(60),area:"Demo North",category:"BOOKS",unit:"UNIT",quantity:2});assert.equal(slot.status,201);
  const first=await task(receiver,"VOLUNTEER"),second=await task(other,"VOLUNTEER");
  for(const current of [first,second])assert.equal((await donor(`/tasks/${current.taskId}/actions`,"POST",{action:"SCHEDULE",schedule:{start:at(1),end:at(10)}})).status,200);
  assert.equal((await volunteer(`/tasks/${first.taskId}/actions`,"POST",{action:"ACCEPT"})).status,200);
  assert.notEqual((await volunteer(`/tasks/${second.taskId}/actions`,"POST",{action:"ACCEPT"})).status,200);
  assert.equal((await volunteer(`/availability/${slot.data.id}`,"DELETE",{})).status,409);
  assert.equal((await volunteer(`/tasks/${first.taskId}/actions`,"POST",{action:"FAIL",reason:"Synthetic pre-pickup cancellation"})).status,200);
  assert.equal((await volunteer(`/availability/${slot.data.id}`,"DELETE",{})).status,200);
 });
 await t.test("recurrence creates a fresh persisted draft once, never auto-publishes",async()=>{
  const fresh=item();const recurrence=await donor("/recurrences","POST",{kind:"DONATION",frequency:"DAILY",nextDue:at(-1),template:{kind:fresh.kind,title:fresh.title,description:fresh.description,category:fresh.category,unit:fresh.unit,condition:fresh.condition}});assert.equal(recurrence.status,201);
  const id=recurrence.data.id,key=randomUUID(),body={action:"CREATE_DRAFT",reason:"Fresh synthetic occurrence",donation:fresh};
  const first=await donor(`/recurrences/${id}/actions`,"POST",body,key);assert.equal(first.status,200);assert.equal(first.data.donation.status,"DRAFT");
  const replay=await donor(`/recurrences/${id}/actions`,"POST",body,key);assert.equal(replay.status,200);assert.equal(replay.data.donation.id,first.data.donation.id);
  assert.equal((await donor(`/recurrences/${id}/actions`,"POST",body)).status,422);
 });
 await t.test("public pickup proposals require independent authorized approval",async()=>{
  const point=await donor("/pickup-points","POST",{name:"Synthetic supervised public point",area:"Demo East",latitude:23.82,longitude:90.42,foodAllowed:false,publicManaged:true});assert.equal(point.status,201);assert.equal(point.data.approved,false);
  assert.equal((await donor(`/pickup-points/${point.data.id}/decision`,"POST",{approve:true,reason:"Self review"})).status,403);
  assert.equal((await admin(`/pickup-points/${point.data.id}/decision`,"POST",{approve:true,reason:"Synthetic reviewed public location"})).status,200);
 });
 await t.test("pre-pickup reassignment uses an existing eligible request atomically",async()=>{
  const listing=await donor("/donations","POST",item());assert.equal(listing.status,201);
  assert.equal((await donor(`/donations/${listing.data.id}/actions`,"POST",{action:"PUBLISH",reason:"Synthetic publish"})).status,200);
  const first=await receiver("/claims","POST",{listingId:listing.data.id,quantity:1,method:"SELF_PICKUP"});
  const second=await other("/claims","POST",{listingId:listing.data.id,quantity:1,method:"SELF_PICKUP"});
  assert.equal(first.status,201);assert.equal(second.status,201);
  assert.equal((await donor(`/claims/${first.data.id}/actions`,"POST",{action:"APPROVE",reason:"Synthetic initial approval"})).status,200);
  const alternatives=await donor(`/claims/${first.data.id}/alternatives`);assert.equal(alternatives.status,200);assert.ok(alternatives.data.some(candidate=>candidate.id===second.data.id&&candidate.recommendation.reasons.length>0));
  const reassigned=await donor(`/claims/${first.data.id}/reassign`,"POST",{action:"REASSIGN",candidateClaimId:second.data.id,reason:"Synthetic consented backup"});
  assert.equal(reassigned.status,200);assert.equal(reassigned.data.id,second.data.id);assert.equal(reassigned.data.state,"RESERVED");
  assert.equal((await donor(`/claims/${first.data.id}`)).data.state,"CANCELLED");
  assert.equal((await donor(`/donations/${listing.data.id}`)).data.reservedQuantity,1);
 });
});
