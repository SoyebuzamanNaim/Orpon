import { NextRequest, NextResponse } from "next/server";
import { ImpactReportSchema, ReportQuerySchema } from "@/contracts/enhancements";
import { createRequestClient } from "@/server/auth/client";
import { ApiFailure, errorEnvelope, parse, providerFailure } from "@/server/http";

export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  let context: ReturnType<typeof createRequestClient> | undefined;
  try {
    const query: Record<string, string> = {};
    for (const [key, value] of request.nextUrl.searchParams) {
      if (Object.hasOwn(query, key)) throw new ApiFailure("VALIDATION_ERROR", "Supply each filter once.");
      query[key] = value;
    }
    const filters = parse(ReportQuerySchema, query);
    context = createRequestClient(request);
    const { data: session, error: authError } = await context.client.auth.getUser();
    if (authError?.status && authError.status >= 500) throw providerFailure(authError);
    if (authError || !session.user) throw new ApiFailure("UNAUTHENTICATED", "Sign in to continue.");
    const { data, error } = await context.client.rpc("orpon_enhancements", { p_command: "impactReport", p_payload: filters });
    if (error) throw providerFailure(error);
    const report = ImpactReportSchema.parse(data);
    const csvCell = (value: string | number | null) => {
      const text = String(value ?? "");
      const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const csv = (row: (string | number | null)[]) => row.map(csvCell).join(",");
    const rows = [csv(["Confirmed handovers; no tax or safety certificate"]), csv(["organizationId", report.organizationId, "campaignId", report.campaignId, "fromInclusive", report.from, "toExclusive", report.to]), ...report.definitions.map(definition => csv(["definition", definition.replace(/^Synthetic /, "")])), csv(["kind", "category", "unit", "quantity", "confirmedEvents"]), ...report.units.map(unit => csv([unit.kind, unit.category, unit.unit, unit.quantity, unit.confirmedEvents]))];
    return context.finish(new NextResponse(`${rows.join("\r\n")}\r\n`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="orpon-impact.csv"' } }));
  } catch (error) {
    const failure = errorEnvelope(error, requestId);
    const response = NextResponse.json(failure.body, { status: failure.status, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
    return context ? context.finish(response) : response;
  }
}
