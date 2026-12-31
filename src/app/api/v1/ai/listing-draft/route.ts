import { NextRequest, NextResponse } from "next/server";
import { AiListingInputSchema, AiListingSuggestionSchema } from "@/contracts/enhancements";
import { createRequestClient } from "@/server/auth/client";
import { policy } from "@/server/config/env";
import { ApiFailure, checkOrigin, errorEnvelope, parse, providerFailure, readJson } from "@/server/http";

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  let context: ReturnType<typeof createRequestClient> | undefined;
  try {
    checkOrigin(request, policy.appUrl);
    const facts = parse(AiListingInputSchema, await readJson(request));
    context = createRequestClient(request);
    const { data: session, error: authError } = await context.client.auth.getUser();
    if (authError?.status && authError.status >= 500) throw providerFailure(authError);
    if (authError || !session.user) throw new ApiFailure("UNAUTHENTICATED", "Sign in to continue.");
    if (!process.env.GROQ_API_KEY || !process.env.GROQ_MODEL) throw new ApiFailure("BACKEND_UNAVAILABLE", "AI assistance is unavailable. Enter the description manually.");
    const { error } = await context.client.rpc("orpon_enhancements", { p_command: "authorizeAi", p_payload: {} });
    if (error) throw providerFailure(error);
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", redirect: "error", headers: { "content-type": "application/json", authorization: `Bearer ${process.env.GROQ_API_KEY}` }, signal: AbortSignal.timeout(8000), cache: "no-store",
      body: JSON.stringify({ model: process.env.GROQ_MODEL, temperature: 0, max_tokens: 5, messages: [{ role: "system", content: "Choose a listing description style. Reply with exactly one digit: 1 or 2. No other text." }, { role: "user", content: JSON.stringify(facts) }] }),
    });
    if (!response.ok) throw new ApiFailure("BACKEND_UNAVAILABLE", "AI assistance is unavailable. Enter the description manually.");
    const payload: unknown = await response.json();
    const choice = (payload as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content;
    if (choice !== "1" && choice !== "2") throw new ApiFailure("BACKEND_UNAVAILABLE", "AI assistance is unavailable. Enter the description manually.");
    const category = facts.category.toLowerCase().replaceAll("_", " ");
    const condition = facts.condition ? ` Condition: ${facts.condition.toLowerCase()}.` : "";
    const description = choice === "1" ? `Offering ${category}.${condition} Unit: ${facts.unit.toLowerCase()}.` : `${category[0].toUpperCase()}${category.slice(1)} available.${condition} Unit: ${facts.unit.toLowerCase()}.`;
    const data = AiListingSuggestionSchema.parse({ category: facts.category, description, reviewRequired: true, provider: "GROQ" });
    return context.finish(NextResponse.json({ data, meta: { requestId } }));
  } catch (error) {
    const failure = errorEnvelope(error, requestId);
    const response = NextResponse.json(failure.body, { status: failure.status, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
    return context ? context.finish(response) : response;
  }
}
