import { describe, expect, it } from "vitest";
import { CreatePartnershipSchema, CreateCampaignSchema, CreateContributionSchema, CampaignQuerySchema, partnershipEndpoints } from "@/contracts/partnerships";
const id="80000000-0000-4000-8000-000000000001";
describe("P3 wire boundaries",()=>{
  it("bounds and retains organizer area alongside category and cursor",()=>{
    expect(CampaignQuerySchema.parse({area:" Demo North ",category:"BOOKS",cursor:id})).toMatchObject({area:"Demo North",category:"BOOKS",cursor:id});
    expect(CampaignQuerySchema.safeParse({area:null}).success).toBe(false);
    expect(CampaignQuerySchema.safeParse({area:"x".repeat(121)}).success).toBe(false);
  });
  it("requires two organizations and explicit responsibilities",()=>{
    expect(CreatePartnershipSchema.safeParse({requesterOrgId:id,recipientOrgId:id,purpose:"Synthetic",responsibilities:"Synthetic"}).success).toBe(false);
    expect(CreatePartnershipSchema.safeParse({requesterOrgId:id,recipientOrgId:"80000000-0000-4000-8000-000000000002",purpose:"Synthetic",responsibilities:"Synthetic"}).success).toBe(true);
  });
  it("rejects money, authority injection and fractional counted targets",()=>{
    const campaign={organizerOrgId:id,title:"Synthetic",objective:"Synthetic campaign",deadline:"2026-12-31T11:00:00Z",targets:[{category:"BOOKS",unit:"UNIT",quantity:2}]};
    expect(CreateCampaignSchema.safeParse(campaign).success).toBe(true);
    expect(CreateCampaignSchema.safeParse({...campaign,status:"COMPLETED"}).success).toBe(false);
    expect(CreateCampaignSchema.safeParse({...campaign,targets:[{category:"BOOKS",unit:"UNIT",quantity:1.5}]}).success).toBe(false);
    expect(CreateContributionSchema.safeParse({targetId:id,quantity:1,unit:"UNIT",confirmed:1}).success).toBe(false);
  });
  it("has 15 distinct operations",()=>{
    expect(Object.keys(partnershipEndpoints)).toHaveLength(15);
    expect(new Set(Object.values(partnershipEndpoints).map(e=>`${e.method}:${e.path}`)).size).toBe(15);
  });
});
