import { describe, expect, it } from "vitest";
import { AiListingInputSchema, DateRangeSchema, ListingTemplateInputSchema, SponsorOfferInputSchema, WasteInputSchema, enhancementEndpoints } from "@/contracts/enhancements";
describe("P5 input boundaries", () => {
  const waste = { date: "2026-12-30", category: "PRODUCE", unit: "KG", basis: "MEASURED", produced: 10, surplus: 4, rescued: 2, discarded: 1 };
  it("preserves comparable waste units and balances quantities", () => {
    expect(WasteInputSchema.safeParse(waste).success).toBe(true);
    expect(WasteInputSchema.safeParse({ ...waste, rescued: 4 }).success).toBe(false);
    expect(WasteInputSchema.safeParse({ ...waste, unit: "PACK", rescued: 1.5 }).success).toBe(false);
    expect(DateRangeSchema.safeParse({ from: "2026-12-31", to: "2026-01-01" }).success).toBe(false);
  });
  it("does not accept money, privileged member roles or stale template facts", () => {
    expect(SponsorOfferInputSchema.safeParse({ amount: 500, currency: "BDT" }).success).toBe(false);
    expect(enhancementEndpoints.inviteMember.input.safeParse({ userId: "11111111-1111-4111-8111-111111111111", role: "OWNER" }).success).toBe(false);
    expect(ListingTemplateInputSchema.safeParse({ name: "Old food", template: { kind: "FOOD", title: "Synthetic food", description: "Synthetic only", category: "PRODUCE", unit: "KG", preparedAt: "2026-12-30T10:00:00Z" } }).success).toBe(false);
  });
  it("AI receives categorical facts without free text or safety fields", () => {
    const facts = { kind: "ITEM", category: "BOOKS", unit: "UNIT", condition: "GOOD" };
    expect(AiListingInputSchema.safeParse(facts).success).toBe(true);
    expect(AiListingInputSchema.safeParse({ ...facts, email: "private@example.test" }).success).toBe(false);
    expect(AiListingInputSchema.safeParse({ ...facts, allergens: "Unknown" }).success).toBe(false);
    expect(AiListingInputSchema.safeParse({ ...facts, category: "PREPARED_FOOD" }).success).toBe(false);
  });
});
