import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
if(process.env.ORPON_LOCAL_API_TESTS!=="true")throw new Error("Use the disposable local runner.");
const manifest=JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE,"utf8"));
if(!["localhost","127.0.0.1"].includes(new URL(manifest.projectUrl).hostname))throw new Error("Refusing hosted data.");
const base=process.env.ORPON_TEST_BASE_URL,at=n=>new Date(Date.now()+n*60000).toISOString();
async function actor(key){
 const jar=new Map();
 const request=async(path,method="GET",body)=>{
  const response=await fetch(`${base}/api/v1${path}`,{method,headers:{origin:base,"content-type":"application/json","idempotency-key":randomUUID(),cookie:[...jar].map(([k,v])=>`${k}=${v}`).join("; ")},...(body===undefined?{}:{body:JSON.stringify(body)})});
  for(const value of response.headers.getSetCookie()){const pair=value.split(";")[0],i=pair.indexOf("=");if(pair.slice(i+1))jar.set(pair.slice(0,i),pair.slice(i+1));else jar.delete(pair.slice(0,i));}
  return {status:response.status,...await response.json()};
 };
 const account=manifest.accounts.find(a=>a.key===key);assert.equal((await request("/auth/login","POST",{email:account.email,password:account.password})).status,200);return request;
}
test("synthetic prepared food uses qualified volunteer custody, independent receipt and whole-batch recall",async()=>{
 const donor=await actor("donor"),receiver=await actor("receiver"),handler=await actor("handler"),volunteer=await actor("volunteer"),admin=await actor("admin");
 const handlerId=manifest.accounts.find(a=>a.key==="handler").userId;
 const permission=await donor("/verification-requests","POST",{target:{type:"FOOD_DONOR",donorClass:"HOUSEHOLD_PREPARED"},details:"Synthetic household demonstration; no real preparation or dispatch."});assert.equal(permission.status,201);
 assert.equal((await admin(`/admin/verifications/${permission.data.id}/decision`,"POST",{action:"APPROVE",reason:"Explicit synthetic household qualification only"})).status,200);
 const food={kind:"FOOD",title:"Synthetic chilled household portions",description:"No real food. Fictional prepared-food policy demonstration.",category:"PREPARED_FOOD",unit:"PORTION",quantity:2,area:"Demo North",publicPin:{latitude:23.81,longitude:90.41},pickupPointId:"60000000-0000-4000-8000-000000000001",pickupWindow:{start:at(-1),end:at(120)},food:{source:"HOUSEHOLD_PREPARED",ingredients:"Synthetic rice",allergens:"Synthetic declared disclosure",preparedAt:at(-5),bestBefore:at(110),storage:"CHILLED",storageHistory:"Fictional monitored chilled storage only",historyKnown:true,sealed:true,contaminationFree:true,temperatureCelsius:4}};
 assert.equal((await donor("/donations","POST",{...food,food:{...food.food,historyKnown:false}})).status,400);
 const created=await donor("/donations","POST",food);assert.equal(created.status,201);const listing=created.data;
 assert.equal((await donor(`/donations/${listing.id}/actions`,"POST",{action:"SUBMIT",reason:"Qualified independent review requested"})).status,200);
 const queue=await admin("/admin/food-reviews?limit=100");assert.equal(queue.status,200);assert.ok(queue.data.some(row=>row.id===listing.id));
 assert.equal((await admin(`/donations/${listing.id}/food-review`,"POST",{decision:"APPROVE",reason:"Synthetic handling declaration reviewed; not certification"})).status,200);
 const requested=await receiver("/claims","POST",{listingId:listing.id,quantity:1,method:"VOLUNTEER"});assert.equal(requested.status,201);
 const allocation=await donor(`/claims/${requested.data.id}/actions`,"POST",{action:"APPROVE",reason:"Synthetic portion reserved"});assert.equal(allocation.status,200);const task=allocation.data.taskId;
 assert.equal((await handler("/availability","POST",{start:at(-2),end:at(45),area:"Demo North",category:"PREPARED_FOOD",unit:"PORTION",quantity:2})).status,201);
 const starts=at(0.05);
 assert.equal((await donor(`/tasks/${task}/actions`,"POST",{action:"SCHEDULE",schedule:{start:starts,end:at(15)}})).status,200);
 assert.equal((await volunteer(`/tasks/${task}/actions`,"POST",{action:"ACCEPT"})).status,422);
 assert.equal((await handler(`/tasks/${task}/actions`,"POST",{action:"ACCEPT"})).status,200);
 const pickup=await donor(`/tasks/${task}/handover-token`,"POST",{stage:"PICKUP"});assert.equal(pickup.status,200);
 const redeem=(who,stage,token)=>who(`/tasks/${task}/redeem-handover`,"POST",{stage,token,safetyConfirmed:true});
 if(Date.now()<Date.parse(starts))assert.equal((await redeem(handler,"PICKUP",pickup.data.token)).status,410);
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,Date.parse(starts)-Date.now()+25)));
 assert.equal((await redeem(handler,"PICKUP",pickup.data.token)).status,200);
 let suspended=false;
 try{
  assert.equal((await admin(`/admin/users/${handlerId}/actions`,"POST",{action:"SUSPEND",reason:"Synthetic suspension boundary check"})).status,200);suspended=true;
  assert.equal((await handler(`/tasks/${task}/actions`,"POST",{action:"MARK_DELIVERED",safetyConfirmed:true})).status,403);
  assert.equal((await admin(`/admin/users/${handlerId}/actions`,"POST",{action:"REINSTATE",reason:"Synthetic boundary check complete"})).status,200);suspended=false;
 }finally{if(suspended)await admin(`/admin/users/${handlerId}/actions`,"POST",{action:"REINSTATE",reason:"Restore synthetic fixture"});}
 assert.equal((await handler(`/tasks/${task}/actions`,"POST",{action:"MARK_DELIVERED"})).status,422);
 assert.equal((await handler(`/tasks/${task}/actions`,"POST",{action:"MARK_DELIVERED",safetyConfirmed:true})).status,200);
 const receipt=await handler(`/tasks/${task}/handover-token`,"POST",{stage:"RECEIPT"});assert.equal(receipt.status,200);
 assert.equal((await redeem(receiver,"RECEIPT",receipt.data.token)).data.stage,"CONFIRMED");
 assert.notEqual((await redeem(receiver,"RECEIPT",receipt.data.token)).status,200);
 const stock=(await donor(`/donations/${listing.id}`)).data;assert.equal(stock.deliveredQuantity,1);assert.equal(stock.availableQuantity,1);
 assert.equal((await receiver(`/allocations/${requested.data.id}/receipt`)).status,200);
 assert.equal((await admin(`/food-batches/${listing.batchId}/recall`,"POST",{action:"RECALL",reason:"Synthetic whole-batch recall after receipt"})).status,200);
 const recalled=(await donor(`/donations/${listing.id}`)).data;assert.equal(recalled.availableQuantity,0);assert.equal(recalled.deliveredQuantity,1);assert.equal(recalled.quarantinedQuantity,1);
 assert.ok((await handler("/notifications?limit=100")).data.some(n=>n.entityId===listing.batchId&&n.critical));
});
