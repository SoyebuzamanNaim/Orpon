import type { NextRequest } from "next/server";
import { createPartnershipHandler } from "@/server/partnerships";

const impactHandler = createPartnershipHandler("impact");

export async function GET(request: NextRequest) {
  const response = await impactHandler(request);
  const hasAuthCookie = request.cookies
    .getAll()
    .some(({ name }) => name.startsWith("orpon-auth"));
  if (!hasAuthCookie && response.status === 200) {
    response.headers.set(
      "cache-control",
      "public, s-maxage=15, stale-while-revalidate=30",
    );
  }
  return response;
}
