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
  VerificationDecisionInputSchema,
  AdminUserActionInputSchema,
  AccountStateSchema,
  RoleSchema,
  VerificationStateSchema,
  type VerificationDTO,
  type AdminUserDTO,
} from "@/contracts";
import { api, describeError } from "@/lib/client/api";
import { useSession } from "@/lib/client/session";
import {
  Button,
  EmptyState,
  Field,
  LoadingState,
  Notice,
  Status,
} from "@/components/ui";
import { verificationTargetLabel } from "./verification";

function VerificationReview({
  request,
  onReviewed,
}: {
  request: VerificationDTO;
  onReviewed: () => Promise<void>;
}) {
  const { session } = useSession();
  const canDecide =
    request.requesterUserId !== session?.userId &&
    (request.target.type === "FOOD_DONOR"
      ? Boolean(session?.capabilities.includes("FOOD_REVIEW"))
      : Boolean(
          session?.roles.includes("ADMIN") &&
          session.capabilities.includes("VERIFICATION_REVIEW"),
        ));
  const hasTransition = request.state !== "REJECTED";
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const action =
      submitter instanceof HTMLButtonElement ? submitter.value : "";
    const parsed = VerificationDecisionInputSchema.safeParse({
      action,
      reason,
    });
    if (!parsed.success) {
      setError(
        "Choose a decision and provide a reason between 3 and 1000 characters.",
      );
      return;
    }
    setError("");
    submitting.current = true;
    setBusy(true);
    try {
      await api.decideVerification(request.id, parsed.data);
      setReason("");
      await onReviewed();
    } catch (cause) {
      setError(describeError(cause));
      await onReviewed();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="panel stack">
      <div>
        <Status>{request.state.toLowerCase()}</Status>
        <h3>{verificationTargetLabel(request.target)}</h3>
        <p className="muted">Request {request.id.slice(0, 8)}</p>
        <p className="muted">Applicant account: <code>{request.requesterUserId}</code></p>
      </div>
      <p>{request.details}</p>
      {request.reason && <p>Previous review — {request.reason}</p>}
      {request.evidenceIds.length > 0 && (
        <Notice>
          This request includes evidence references. Secure evidence viewing
          requires an approved reviewer workflow.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {canDecide && hasTransition ? (
        <form className="stack" onSubmit={decide}>
          <Field label="Decision reason">
            <textarea
              required
              minLength={3}
              maxLength={1000}
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          <div className="actions">
            {(request.state === "PENDING" || request.state === "SUSPENDED") && (
              <Button
                name="action"
                value="APPROVE"
                type="submit"
                disabled={busy}
              >
                Approve request
              </Button>
            )}
            {request.state === "PENDING" && (
              <Button
                name="action"
                value="REJECT"
                type="submit"
                disabled={busy}
              >
                Reject request
              </Button>
            )}
            {request.state === "APPROVED" && (
              <Button
                name="action"
                value="SUSPEND"
                type="submit"
                disabled={busy}
              >
                Suspend verification
              </Button>
            )}
          </div>
        </form>
      ) : (
        <p className="muted">
          {request.requesterUserId === session?.userId
            ? "Another reviewer must review your request."
            : hasTransition
              ? "This request needs an authorized reviewer for its application type."
              : "This rejected request has no further review actions."}
        </p>
      )}
    </article>
  );
}

function VerificationQueue({ onReviewed }: { onReviewed: () => void }) {
  const [requests, setRequests] = useState<VerificationDTO[]>([]);
  const [state, setState] = useState("PENDING");
  const [cursor, setCursor] = useState<string | undefined>();
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const requestVersion = useRef({ value: 0 });
  const load = useCallback(() => {
    const version = ++requestVersion.current.value;
    return api
      .reviewQueue({
        limit: 20,
        cursor,
        state: VerificationStateSchema.parse(state),
      })
      .then((result) => {
        if (version === requestVersion.current.value) {
          setRequests(result.data);
          setNextCursor(result.meta.nextCursor);
          setError("");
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
  }, [cursor, state]);
  useEffect(() => {
    const requestState = requestVersion.current;
    void load();
    return () => {
      requestState.value++;
    };
  }, [load]);
  async function reviewed() {
    await load();
    onReviewed();
    setNotice(
      "Review list refreshed. Each request shows its current server status.",
    );
  }
  return (
    <section className="stack">
      <h2>Verification queue</h2>
      <Field label="Verification status">
        <select
          value={state}
          onChange={(event) => {
            setState(event.target.value);
            setCursor(undefined);
            setLoading(true);
            setNotice("");
          }}
        >
          {VerificationStateSchema.options.map((value) => (
            <option key={value} value={value}>
              {value.toLowerCase()}
            </option>
          ))}
        </select>
      </Field>
      {notice && <Notice tone="success">{notice}</Notice>}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <Notice tone="error">
          {error}{" "}
          <Button
            type="button"
            onClick={() => {
              setLoading(true);
              void load();
            }}
          >
            Try again
          </Button>
        </Notice>
      ) : requests.length === 0 ? (
        <EmptyState title="No requests in this queue">
          Select another status to view previous decisions.
        </EmptyState>
      ) : (
        requests.map((request) => (
          <VerificationReview
            key={`${request.id}-${request.updatedAt}`}
            request={request}
            onReviewed={reviewed}
          />
        ))
      )}
      <div className="actions">
        {cursor && (
          <Button
            disabled={loading}
            type="button"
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
            disabled={loading}
            type="button"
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
  );
}

function UserModeration({
  user,
  currentUserId,
  onUpdated,
}: {
  user: AdminUserDTO;
  currentUserId: string;
  onUpdated: () => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const action = user.state === "ACTIVE" ? "SUSPEND" : "REINSTATE";
  async function moderate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const parsed = AdminUserActionInputSchema.safeParse({ action, reason });
    if (!parsed.success) {
      setError("Provide a reason between 3 and 1000 characters.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await api.actOnUser(user.userId, parsed.data);
      setReason("");
      await onUpdated();
    } catch (cause) {
      setError(describeError(cause));
      await onUpdated();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="panel stack">
      <h3>{user.displayName}</h3>
      <p className="muted">Account: <code>{user.userId}</code></p>
      <Status>{user.state.toLowerCase()}</Status>
      <p>
        {user.roles
          .map((role) => role.toLowerCase().replaceAll("_", " "))
          .join(", ")}
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      {user.userId === currentUserId ? (
        <p className="muted">This is your account.</p>
      ) : (
        <form className="stack" onSubmit={moderate}>
          <Field label="Moderation reason">
            <textarea
              rows={2}
              required
              minLength={3}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          <Button type="submit" disabled={busy}>
            {busy
              ? "Updating…"
              : action === "SUSPEND"
                ? "Suspend account"
                : "Reinstate account"}
          </Button>
        </form>
      )}
    </article>
  );
}

function UserDirectory({ currentUserId, reviewVersion }: { currentUserId: string; reviewVersion: number }) {
  const [users, setUsers] = useState<AdminUserDTO[]>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("");
  const [accountState, setAccountState] = useState("");
  const requestVersion = useRef({ value: 0 });
  const load = useCallback(() => {
    const version = ++requestVersion.current.value;
    return api
      .listUsers({
        limit: 20,
        cursor,
        ...(role && { role: RoleSchema.parse(role) }),
        ...(accountState && { state: AccountStateSchema.parse(accountState) }),
      })
      .then((result) => {
        if (version === requestVersion.current.value) {
          setUsers(result.data);
          setNextCursor(result.meta.nextCursor);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (version === requestVersion.current.value) {
          setError(describeError(cause));
          setUsers([]);
        }
      })
      .finally(() => {
        if (version === requestVersion.current.value) setLoading(false);
      });
  }, [cursor, role, accountState]);
  useEffect(() => {
    const requestState = requestVersion.current;
    void load();
    return () => {
      requestState.value++;
    };
  }, [load, reviewVersion]);
  return (
    <section className="stack">
      <h2>Account moderation</h2>
      <div className="actions">
        <Field label="Filter by role">
          <select value={role} onChange={(event) => { setRole(event.target.value); setCursor(undefined); setLoading(true); }}>
            <option value="">All roles</option>
            {RoleSchema.options.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ").toLowerCase()}</option>)}
          </select>
        </Field>
        <Field label="Filter by account status">
          <select value={accountState} onChange={(event) => { setAccountState(event.target.value); setCursor(undefined); setLoading(true); }}>
            <option value="">All statuses</option>
            {AccountStateSchema.options.map((value) => <option key={value} value={value}>{value.toLowerCase()}</option>)}
          </select>
        </Field>
      </div>
      {loading ? (
        <LoadingState />
      ) : error ? (
        <Notice tone="error">
          {error}{" "}
          <Button
            type="button"
            onClick={() => {
              setLoading(true);
              void load();
            }}
          >
            Try again
          </Button>
        </Notice>
      ) : users.length === 0 ? (
        <EmptyState title="No accounts found" />
      ) : (
        users.map((user) => (
          <UserModeration
            key={`${user.userId}-${user.updatedAt}`}
            user={user}
            currentUserId={currentUserId}
            onUpdated={load}
          />
        ))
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
  );
}

export function AdminPage() {
  const { session, status } = useSession();
  const [reviewVersion, setReviewVersion] = useState(0);
  if (status === "loading") return <LoadingState />;
  const review = session?.capabilities.includes("VERIFICATION_REVIEW");
  const moderate = session?.capabilities.includes("USER_MODERATE");
  if (!session || (!review && !moderate))
    return (
      <Notice>
        Your account needs verification review or account moderation permission
        to open this page.
      </Notice>
    );
  return (
    <div className="stack">
      <PageHeading icon="shield" title={<> Review and moderation </>}>
        <p>
          Review applications and record the reason for every
          decision.
        </p>
      </PageHeading>
      {review && <VerificationQueue key={`reviews-${session.userId}`} onReviewed={() => setReviewVersion((value) => value + 1)} />}
      {moderate && (
        <UserDirectory
          key={`users-${session.userId}`}
          currentUserId={session.userId}
          reviewVersion={reviewVersion}
        />
      )}
    </div>
  );
}
