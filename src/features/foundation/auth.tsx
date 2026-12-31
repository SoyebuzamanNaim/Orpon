"use client";

import Link from "next/link";
import { ProductIcon } from "@/components/product-icon";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { api, ApiRequestError, describeError } from "@/lib/client/api";
import { useSession } from "@/lib/client/session";
import { Button, Field, Notice, PasswordInput } from "@/components/ui";

function VerificationErrorNotice() {
  const searchParams = useSearchParams();
  if (searchParams.get("verified") !== "0") return null;
  return (
    <Notice tone="error">
      Your email verification link was invalid or expired. Sign in or create an
      account again.
    </Notice>
  );
}

export function AuthForm({
  register = false,
  demoMode = false,
}: {
  register?: boolean;
  demoMode?: boolean;
}) {
  const router = useRouter();
  const { refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [verificationRequired, setVerificationRequired] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setFields({});
    try {
      const credentials = {
        email: String(form.get("email")),
        password: String(form.get("password")),
      };
      if (register) {
        const { data } = await api.register({
          ...credentials,
          displayName: String(form.get("displayName")),
        });
        if (data.state === "VERIFICATION_REQUIRED") {
          setVerificationRequired(true);
          return;
        }
      } else {
        await api.login(credentials);
      }
      await refresh();
      router.replace("/portal");
    } catch (failure) {
      setError(describeError(failure));
      if (failure instanceof ApiRequestError) setFields(failure.fieldErrors);
    } finally {
      setBusy(false);
    }
  }

  if (verificationRequired)
    return (
      <section className="panel stack">
        <h1>Check your email</h1>
        <Notice tone="success">
          Your account request was received. Use the verification link sent to
          your email before signing in.
        </Notice>
        <Link href="/login">Go to sign in</Link>
      </section>
    );
  return (
    <div className="auth-layout split">
      <section className="stack auth-intro">
        <p className="section-label">A place to work together</p>
        <h1>
          {register
            ? "Join your community’s next chapter."
            : "Good to have you here."}
        </h1>
        <p>
          Build connections with the people and organizations sharing resources
          in your community.
        </p>
        <div
          className="auth-story"
          aria-label="Share a resource, connect with a partner, confirm a handover"
        >
          <span>
            <ProductIcon name="items" />
            <strong>Share</strong>
            <small>A useful resource</small>
          </span>
          <ProductIcon name="arrow" size={18} />
          <span>
            <ProductIcon name="partners" />
            <strong>Connect</strong>
            <small>A local partner</small>
          </span>
          <ProductIcon name="arrow" size={18} />
          <span>
            <ProductIcon name="check" />
            <strong>Confirm</strong>
            <small>A handover</small>
          </span>
        </div>
        <Link href="/docs">Read the project guide</Link>
      </section>
      <section className="panel stack auth-card" aria-labelledby="auth-title">
        <h2 id="auth-title">
          {register ? "Create your account" : "Sign in to Orpon"}
        </h2>
        <form
          method="post"
          action={register ? "/register" : "/login"}
          onSubmit={submit}
          onInvalid={() => {
            if (error) setError("");
            if (Object.keys(fields).length) setFields({});
          }}
          className="stack"
          aria-busy={busy}
        >
          {error ? (
            <Notice tone="error">{error}</Notice>
          ) : (
            !register && (
              <Suspense fallback={null}>
                <VerificationErrorNotice />
              </Suspense>
            )
          )}
          {register && (
            <Field label="Display name" error={fields.displayName?.[0]}>
              <input
                name="displayName"
                autoComplete="nickname"
                required
                maxLength={100}
              />
            </Field>
          )}
          <Field
            label="Email"
            error={fields.email?.[0]}
            hint={register ? (demoMode ? "Use a .test email address, such as neighbor@example.test." : "Enter a valid email address.") : undefined}
          >
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </Field>
          <Field
            label="Password"
            error={fields.password?.[0]}
            hint={
              register
                ? "Use 12–128 characters for your password."
                : undefined
            }
          >
            <PasswordInput
              name="password"
              autoComplete={register ? "new-password" : "current-password"}
              required
              minLength={register ? 12 : 1}
              maxLength={128}
            />
          </Field>
          <Button type="submit" disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </Button>
        </form>
        <p className="auth-switch">
          {register ? "Already have an account? " : "New to Orpon? "}
          <Link href={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </div>
  );
}
