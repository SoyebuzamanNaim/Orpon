import { describe,expect,it } from "vitest";
import { AvailabilityInputSchema,MessageInputSchema,PickupPointInputSchema,RecurrenceInputSchema,ReassignSchema,coordinationEndpoints } from "@/contracts/coordination";
describe("P4 boundaries",()=>{
 it("bounds messages and refuses private points",()=>{
  expect(MessageInputSchema.safeParse({body:" "}).success).toBe(false);
  expect(MessageInputSchema.safeParse({body:"x".repeat(2001)}).success).toBe(false);
  expect(PickupPointInputSchema.safeParse({name:"Synthetic point",area:"Demo North",latitude:23.8,longitude:90.4,foodAllowed:false,publicManaged:false}).success).toBe(false);
 });
 it("requires forward availability and a concrete reassignment action",()=>{
  expect(AvailabilityInputSchema.safeParse({start:"2026-12-31T06:00:00Z",end:"2026-12-31T05:00:00Z",area:"Demo North",category:"BOOKS",unit:"UNIT",quantity:1}).success).toBe(false);
  expect(ReassignSchema.safeParse({action:"REASSIGN",reason:"Synthetic"}).success).toBe(false);
 });
 it("refuses stale safety fields in recurring templates",()=>{
  expect(RecurrenceInputSchema.safeParse({kind:"DONATION",frequency:"DAILY",nextDue:"2026-12-31T06:00:00Z",template:{kind:"FOOD",title:"Synthetic food",description:"Synthetic",category:"PACKAGED_FOOD",unit:"PACK",cutoff:"2099-01-01"}}).success).toBe(false);
  expect(coordinationEndpoints.getRecurrence.path).toBe("/api/v1/recurrences/{id}");
 });
});
