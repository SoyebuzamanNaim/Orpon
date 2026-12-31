import { NextRequest, NextResponse } from "next/server";
import { createRequestClient } from "@/server/auth/client";
import { policy } from "@/server/config/env";

export async function GET(request: NextRequest) {
  const origin = new URL(policy.appUrl).origin;
  const code = request.nextUrl.searchParams.get("code");
  const context = createRequestClient(request);

  try {
    if (code) {
      const { error } = await context.client.auth.exchangeCodeForSession(code);
      if (!error) return context.finish(NextResponse.redirect(`${origin}/portal`));
    }
  } catch {
    // Fall through to login redirect on provider or verification errors.
  }

  return context.finish(NextResponse.redirect(`${origin}/login?verified=0`));
}
