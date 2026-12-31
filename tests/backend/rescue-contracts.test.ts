import { describe, expect, it } from "vitest";
import { CreateDonationInputSchema, CreateNeedInputSchema, MatchesQuerySchema, RedeemInputSchema, rescueEndpoints } from "@/contracts/rescue";
const item = { kind: "ITEM", title: "Synthetic books", description: "Demo only books", category: "BOOKS", unit: "UNIT", quantity: 2, area: "Demo North", publicPin: { latitude: 23.81, longitude: 90.41 }, pickupPointId: "60000000-0000-4000-8000-000000000001", pickupWindow: { start: "2026-12-31T05:00:00Z", end: "2026-12-31T06:00:00Z" }, condition: "GOOD" };
describe("P2 trust boundaries", () => {
  it("requires kind-specific fields and whole counted units", () => {
    expect(CreateDonationInputSchema.safeParse(item).success).toBe(true);
    for (const extra of [{ quantity: 1.2 }, { condition: undefined }, { kind: "FOOD" }, { category: "MEDICINE" }, { cutoff: "2099-01-01" }, { publicPin: { latitude: 23.812345, longitude: 90.4111 } }]) expect(CreateDonationInputSchema.safeParse({ ...item, ...extra }).success).toBe(false);
  });
  it("requires a forward pickup window", () => {
    expect(CreateDonationInputSchema.safeParse({ ...item, pickupWindow: { start: item.pickupWindow.end, end: item.pickupWindow.start } }).success).toBe(false);
  });
  it("requires one match source, actor-bound handover and assisted authority", () => {
    expect(MatchesQuerySchema.safeParse({}).success).toBe(false);
    expect(MatchesQuerySchema.safeParse({ listingId: item.pickupPointId, needId: item.pickupPointId }).success).toBe(false);
    expect(RedeemInputSchema.safeParse({ stage: "PICKUP", token: "12345678", safetyConfirmed: true }).success).toBe(true);
    expect(RedeemInputSchema.safeParse({ stage: "PICKUP", token: "12345678", safetyConfirmed: false }).success).toBe(false);
    expect(CreateNeedInputSchema.safeParse({ kind: "ITEM", category: "BOOKS", unit: "UNIT", quantity: 1, urgency: "NORMAL", deadline: item.pickupWindow.end, area: "Demo North", publicPin: item.publicPin, assisted: true }).success).toBe(false);
  });
  it("defines all rescue wire operations without duplicate routes", () => {
    expect(Object.keys(rescueEndpoints)).toHaveLength(32);
    expect(new Set(Object.values(rescueEndpoints).map(v => `${v.method}:${v.path}`)).size).toBe(32);
  });
});
