import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AiListingInputSchema, AiListingSuggestionSchema } from "@/contracts/enhancements";
import { createRequestClient } from "@/server/auth/client";
import { policy } from "@/server/config/env";
import { ApiFailure, checkOrigin, errorEnvelope, parse, providerFailure, readJson } from "@/server/http";

const unavailable = "AI assistance is unavailable. Enter the description manually.";
const styleSchema = z.strictObject({ style: z.enum(["1", "2"]) });
const completionSchema = z.object({
  choices: z.array(z.object({
    message: z.object({ content: z.string().max(256) }),
    finish_reason: z.literal("stop"),
  })).length(1),
});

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
    const key = process.env.GROQ_API_KEY?.trim();
    const model = process.env.GROQ_MODEL?.trim();
    if (!key || !model) throw new ApiFailure("BACKEND_UNAVAILABLE", unavailable);
    const { data: authorization, error } = await context.client.rpc("orpon_enhancements", { p_command: "authorizeAi", p_payload: {} });
    if (error) throw providerFailure(error);
    if (authorization?._error) throw providerFailure({ code: "P0001", message: authorization._error });
    if (authorization?.allowed !== true) throw new ApiFailure("FORBIDDEN", "AI assistance is not permitted for this account.");
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", redirect: "error", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000), cache: "no-store",
      body: JSON.stringify({
        model, temperature: 0, max_completion_tokens: 256,
        ...(model.startsWith("openai/gpt-oss-") ? { reasoning_effort: "low", include_reasoning: false } : {}),
        response_format: { type: "json_schema", json_schema: { name: "listing_style", strict: true, schema: z.toJSONSchema(styleSchema) } },
        messages: [{ role: "system", content: "Choose a concise listing description style from the supplied categorical facts. Use style 1 for an offering, style 2 for an availability notice. Return only the JSON style choice." }, { role: "user", content: JSON.stringify(facts) }],
      }),
    });
    if (response.status === 429) throw new ApiFailure("RATE_LIMITED", "AI request limit reached. Try again later or enter the description manually.");
    if (!response.ok) throw new ApiFailure("BACKEND_UNAVAILABLE", unavailable);
    const payload = completionSchema.parse(await response.json());
    const choice = styleSchema.parse(JSON.parse(payload.choices[0].message.content)).style;
    const category = facts.category.toLowerCase().replaceAll("_", " ");
    const condition = facts.condition ? ` Condition: ${facts.condition.toLowerCase()}.` : "";
    const description = choice === "1" ? `Offering ${category}.${condition} Unit: ${facts.unit.toLowerCase()}.` : `${category[0].toUpperCase()}${category.slice(1)} available.${condition} Unit: ${facts.unit.toLowerCase()}.`;
    const data = AiListingSuggestionSchema.parse({ category: facts.category, description, reviewRequired: true, provider: "GROQ" });
    return context.finish(NextResponse.json({ data, meta: { requestId } }));
  } catch (error) {
    const failure = errorEnvelope(error instanceof ApiFailure ? error : new ApiFailure("BACKEND_UNAVAILABLE", unavailable), requestId);
    const response = NextResponse.json(failure.body, { status: failure.status, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
    if (failure.status === 429) response.headers.set("retry-after", "60");
    return context ? context.finish(response) : response;
  }
}
