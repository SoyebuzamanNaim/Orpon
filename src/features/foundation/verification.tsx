"use client";

import { PageHeading } from "@/components/page-heading";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  CreateVerificationInputSchema,
  DonorClassSchema,
  RequestedRoleSchema,
  type VerificationDTO,
  type CreateVerificationInput,
} from "@/contracts";
import { api, ApiRequestError, describeError } from "@/lib/client/api";
import { useSession } from "@/lib/client/session";
import {
  Button,
  EmptyState,
  Field,
  LoadingState,
  Notice,
  Status,
} from "@/components/ui";

export function verificationTargetLabel(target: VerificationDTO["target"]) {
  if (target.type === "ROLE")
    return `${target.requestedRole.toLowerCase().replaceAll("_", " ")} role`;
  if (target.type === "ORGANIZATION")
    return `Organization ${target.organizationId.slice(0, 8)}`;
  return `${target.donorClass.toLowerCase().replaceAll("_", " ")} donor`;
}

export function VerificationPage() {
  const { session } = useSession();
  const [requests, setRequests] = useState<VerificationDTO[]>([]);
  const [type, setType] = useState("ROLE");
  const [donorClass, setDonorClass] = useState("HOUSEHOLD_PACKAGED");
  const [cursor, setCursor] = useState<string | undefined>();
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const submitting = useRef(false);
  const allowed = Boolean(session?.capabilities.includes("VERIFICATION_APPLY"));
  const memberships =
    session?.memberships.filter(
      (membership) =>
        membership.state === "ACTIVE" && membership.role === "OWNER",
    ) ?? [];
  const requestVersion = useRef({ value: 0 });
  const load = useCallback(
    (pageCursor: string | null | undefined = cursor) => {
      const version = ++requestVersion.current.value;
      return api
        .listVerifications({ limit: 20, cursor: pageCursor ?? undefined })
        .then((result) => {
          if (version === requestVersion.current.value) {
            setRequests(result.data);
            setNextCursor(result.meta.nextCursor);
          }
        })
        .catch((cause: unknown) => {
          if (version === requestVersion.current.value) {
            setError(describeError(cause));
            setRequests([]);
          }
        })
        .finally(() => {
          if (version === requestVersion.current.value) setLoading(false);
        });
    },
    [cursor],
  );
  useEffect(() => {
    const requestState = requestVersion.current;
    void load();
    return () => {
      requestState.value++;
    };
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    let target: CreateVerificationInput["target"];
    if (type === "ROLE")
      target = {
        type: "ROLE",
        requestedRole: RequestedRoleSchema.parse(values.get("role")),
      };
    else if (type === "ORGANIZATION")
      target = {
        type: "ORGANIZATION",
        organizationId: String(values.get("organizationId") ?? ""),
      };
    else
      target = {
        type: "FOOD_DONOR",
        donorClass: DonorClassSchema.parse(values.get("donorClass")),
        ...(values.get("organizationId")
          ? { organizationId: String(values.get("organizationId")) }
          : {}),
      };
    const parsed = CreateVerificationInputSchema.safeParse({
      target,
      details: values.get("details"),
      evidenceIds: [],
    });
    setError("");
    setSuccess("");
    setFieldErrors({});
    if (!parsed.success) {
      setError("Check the highlighted fields and try again.");
      setFieldErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [
            String(issue.path[0]),
            [issue.message],
          ]),
        ),
      );
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const { data } = await api.createVerification(parsed.data);
      setSuccess(
        `Request received. Current status is ${data.state.toLowerCase()}.`,
      );
      form.reset();
      setDonorClass("HOUSEHOLD_PACKAGED");
      setCursor(undefined);
      await load(null);
    } catch (cause) {
      setError(describeError(cause));
      if (cause instanceof ApiRequestError) setFieldErrors(cause.fieldErrors);
      await load();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <PageHeading icon="shield" title={<> Verification </>}>
        <p>
          Apply for a role or ask for a review of your organization or donor
          class.
        </p>
      </PageHeading>
      <Notice>
        Use synthetic demo details. Keep identity documents and personal
        information out of this form.
      </Notice>
      {error && (
        <Notice tone="error">
          {error}{" "}
          <Button
            type="button"
            onClick={() => {
              setError("");
              setLoading(true);
              void load();
            }}
          >
            Refresh requests
          </Button>
        </Notice>
      )}
      {success && <Notice tone="success">{success}</Notice>}
      {allowed ? (
        <form className="panel stack" onSubmit={submit}>
          <h2>Request verification</h2>
          <Field label="Request type" error={fieldErrors.target?.join(". ")}>
            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="ROLE">Account role</option>
              <option value="ORGANIZATION" disabled={!memberships.length}>
                Organization
              </option>
              <option value="FOOD_DONOR">Food donor class</option>
            </select>
          </Field>
          {type === "ROLE" && (
            <Field label="Requested role">
              <select name="role">
                {RequestedRoleSchema.options.map((role) => (
                  <option key={role} value={role}>
                    {role.toLowerCase().replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {type === "FOOD_DONOR" && (
            <Field label="Donor class">
              <select
                name="donorClass"
                value={donorClass}
                onChange={(event) => setDonorClass(event.target.value)}
              >
                {DonorClassSchema.options.map((donorClass) => (
                  <option key={donorClass} value={donorClass}>
                    {donorClass.toLowerCase().replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {(type === "ORGANIZATION" ||
            (type === "FOOD_DONOR" && donorClass === "BUSINESS_SURPLUS")) && (
            <Field
              label="Organization"
              hint={
                type === "FOOD_DONOR"
                  ? "Select an approved business that you own."
                  : undefined
              }
            >
              <select name="organizationId" required>
                {memberships.map((membership) => (
                  <option
                    key={membership.organizationId}
                    value={membership.organizationId}
                  >
                    Organization {membership.organizationId.slice(0, 8)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field
            label="Review details"
            error={fieldErrors.details?.join(". ")}
            hint="Describe this synthetic application in at least 3 characters."
          >
            <textarea
              name="details"
              required
              minLength={3}
              maxLength={2000}
              rows={4}
            />
          </Field>
          <Button type="submit" disabled={busy}>
            {busy ? "Sending…" : "Request verification"}
          </Button>
        </form>
      ) : (
        <Notice>
          Your account currently has no permission to request verification.
        </Notice>
      )}
      <section className="stack">
        <h2>Your requests</h2>
        {loading ? (
          <LoadingState />
        ) : requests.length === 0 ? (
          <EmptyState title="No verification requests yet">
            Your submitted requests and review decisions will appear here.
          </EmptyState>
        ) : (
          <ul className="record-list">
            {requests.map((request) => (
              <li className="panel" key={request.id}>
                <h3>{verificationTargetLabel(request.target)}</h3>
                <Status>{request.state.toLowerCase()}</Status>
                <p>{request.details}</p>
                {request.reason && <p>Review reason — {request.reason}</p>}
                <p className="muted">
                  Requested{" "}
                  {new Date(request.createdAt).toLocaleDateString("en-GB")}
                </p>
              </li>
            ))}
          </ul>
        )}
        <div className="actions">
          {cursor && (
            <Button
              type="button"
              disabled={loading}
              onClick={() => {
                setCursor(undefined);
                setLoading(true);
              }}
            >
              Back to first page
            </Button>
          )}
          {nextCursor && (
            <Button
              type="button"
              disabled={loading}
              onClick={() => {
                setCursor(nextCursor);
                setLoading(true);
              }}
            >
              Next page
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
