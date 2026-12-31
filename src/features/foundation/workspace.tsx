"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Button, Field, Notice, Status, LoadingState } from "@/components/ui";
import { api, ApiRequestError, describeError } from "@/lib/client/api";
import { useSession } from "@/lib/client/session";
import { completionEndpoints } from "@/contracts/completion";
import { ProfileSchema } from "@/contracts/foundation";
import type { z } from "zod";
import { useResource, ResourceState } from "@/features/community/shared";
import { WorkspaceActivity } from "@/features/workspace/activity";

function subscribeWideLayout(notify: () => void) {
  const media = window.matchMedia("(min-width: 701px)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

export function AccountNavigation({ path = "" }: { path?: string }) {
  const { session } = useSession();
  const href = session ? "/portal" : "/login";
  return (
    <Link
      href={href}
      className="button secondary"
      aria-current={
        path === href || path.startsWith(`${href}/`) ? "page" : undefined
      }
    >
      {session ? "Your workspace" : "Sign in"}
    </Link>
  );
}

function WorkspaceLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  return (
    <Link
      href={href}
      aria-current={
        path === href || path.startsWith(`${href}/`) ? "page" : undefined
      }
    >
      {children}
    </Link>
  );
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const {
    session,
    status,
    error,
    refresh,
    activeOrganizationId,
    setActiveOrganizationId,
  } = useSession();
  const path = usePathname();
  const router = useRouter();
  const [logoutError, setLogoutError] = useState("");
  const [busy, setBusy] = useState(false);
  const wideLayout = useSyncExternalStore(
    subscribeWideLayout,
    () => window.matchMedia("(min-width: 701px)").matches,
    () => true,
  );
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [organizationNames, setOrganizationNames] = useState<
    Record<string, string>
  >({});
  useEffect(() => {
    let cancelled = false;
    const memberships =
      session?.memberships.filter((member) => member.state === "ACTIVE") ?? [];
    void Promise.all(
      memberships.map(async (member) => {
        try {
          const result = await api.getOrganization(member.organizationId);
          return [member.organizationId, result.data.name] as const;
        } catch {
          return [
            member.organizationId,
            `Organization ${member.organizationId.slice(0, 8)}`,
          ] as const;
        }
      }),
    ).then((entries) => {
      if (!cancelled) setOrganizationNames(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [session]);
  async function logout() {
    setBusy(true);
    setLogoutError("");
    try {
      await api.logout();
      await refresh();
      router.replace("/login");
    } catch (failure) {
      setLogoutError(describeError(failure));
    } finally {
      setBusy(false);
    }
  }
  if (status === "loading") return <LoadingState />;
  if (status === "error")
    return (
      <section className="panel stack">
        <h1>Workspace unavailable</h1>
        <Notice tone="error">{error}</Notice>
        <Button onClick={() => void refresh()}>Try again</Button>
      </section>
    );
  if (!session)
    return (
      <section className="panel stack">
        <h1>Sign in to your workspace</h1>
        <p>
          Your profile, applications and organizations are available after you
          sign in.
        </p>
        <Link className="button" href="/login">
          Sign in
        </Link>
      </section>
    );
  const nav = [
    { href: "/portal", label: "Workspace", show: true },
    { href: "/portal/donations", label: "My donations", show: true },
    { href: "/portal/needs", label: "My needs", show: true },
    { href: "/portal/claims", label: "Claims", show: true },
    { href: "/portal/tasks", label: "Pickup & delivery", show: true },
    { href: "/portal/messages", label: "Messages", show: true },
    { href: "/portal/notifications", label: "Notifications", show: true },
    {
      href: "/portal/profile",
      label: "Profile",
      show: session.capabilities.includes("PROFILE_UPDATE"),
    },
    {
      href: "/portal/verification",
      label: "Verification",
      show: session.capabilities.includes("VERIFICATION_APPLY"),
    },
    {
      href: "/portal/organizations",
      label: "Organizations",
      show:
        session.capabilities.includes("ORGANIZATION_CREATE") ||
        session.memberships.length > 0,
    },
    {
      href: "/portal/admin",
      label: "Administration",
      show:
        session.capabilities.includes("VERIFICATION_REVIEW") ||
        session.capabilities.includes("USER_MODERATE"),
    },
  ];
  return (
    <div className="workspace-layout">
      <aside
        className="workspace-sidebar stack"
        aria-label="Workspace navigation"
      >
        <div>
          <strong>{session.displayName}</strong>
          <p className="muted">
            {session.roles
              .map((role) => role.replaceAll("_", " ").toLowerCase())
              .join(", ") || "Account"}
          </p>
        </div>
        <Button
          className="mobile-workspace-toggle"
          variant="secondary"
          aria-expanded={navigationOpen}
          aria-controls="workspace-menu"
          onClick={() => setNavigationOpen((value) => !value)}
        >
          Workspace menu
        </Button>
        <div
          id="workspace-menu"
          className="stack"
          hidden={!wideLayout && !navigationOpen}
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("a"))
              setNavigationOpen(false);
          }}
        >
          {activeOrganizationId && (
            <Field label="Active organization">
              <select
                value={activeOrganizationId}
                onChange={(event) =>
                  setActiveOrganizationId(event.target.value)
                }
              >
                {session.memberships
                  .filter((member) => member.state === "ACTIVE")
                  .map((member) => (
                    <option
                      key={member.organizationId}
                      value={member.organizationId}
                    >
                      {organizationNames[member.organizationId] ??
                        `Organization ${member.organizationId.slice(0, 8)}`}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <nav className="workspace-nav">
            {nav
              .filter((link) => link.show)
              .map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={
                    path === link.href ||
                    (link.href !== "/portal" &&
                      path.startsWith(`${link.href}/`))
                      ? "page"
                      : undefined
                  }
                >
                  {link.label}
                </Link>
              ))}
            <details
              className="workspace-nav-group"
              open={
                path.startsWith("/portal/partnerships") ||
                path.startsWith("/portal/campaigns")
              }
            >
              <summary>Partnerships & campaigns</summary>
              <WorkspaceLink href="/portal/partnerships">
                Partnerships
              </WorkspaceLink>
              <WorkspaceLink href="/portal/campaigns">Campaigns</WorkspaceLink>
              <WorkspaceLink href="/impact">Shared impact</WorkspaceLink>
            </details>
            <details
              className="workspace-nav-group"
              open={[
                "/portal/availability",
                "/portal/capacity",
                "/portal/pickup-points",
                "/portal/recurrences",
                "/portal/moderation",
              ].some((href) => path.startsWith(href))}
            >
              <summary>Coordination tools</summary>
              {session.roles.includes("VOLUNTEER") && (
                <WorkspaceLink href="/portal/availability">
                  Volunteer availability
                </WorkspaceLink>
              )}
              {activeOrganizationId && (
                <WorkspaceLink href="/portal/capacity">
                  Receiving capacity
                </WorkspaceLink>
              )}
              <WorkspaceLink href="/portal/pickup-points">
                Public pickup points
              </WorkspaceLink>
              <WorkspaceLink href="/portal/recurrences">
                Recurring commitments
              </WorkspaceLink>
              {(session.roles.includes("ADMIN") ||
                session.capabilities.includes("FOOD_REVIEW")) && (
                <WorkspaceLink href="/portal/moderation">
                  Safety & moderation
                </WorkspaceLink>
              )}
            </details>
            <details
              className="workspace-nav-group"
              open={[
                "/portal/analytics",
                "/portal/receipts",
                "/portal/sponsor",
                "/portal/templates",
                "/portal/team",
              ].some((href) => path.startsWith(href))}
            >
              <summary>Reports & organization tools</summary>
              <WorkspaceLink href="/portal/analytics">
                Analytics & reports
              </WorkspaceLink>
              <WorkspaceLink href="/portal/receipts">
                Handover receipts
              </WorkspaceLink>
              {(activeOrganizationId || session.roles.includes("SPONSOR")) && (
                <WorkspaceLink href="/portal/sponsor">
                  In-kind support
                </WorkspaceLink>
              )}
              <WorkspaceLink href="/portal/templates">
                Listing templates
              </WorkspaceLink>
              <WorkspaceLink href="/portal/team">
                Team members & invitations
              </WorkspaceLink>
            </details>
          </nav>
          {logoutError && <Notice tone="error">{logoutError}</Notice>}
          <Button
            variant="secondary"
            onClick={() => void logout()}
            disabled={busy}
          >
            {busy ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </aside>
      <div
        className="workspace-content"
        key={`${session.userId}:${activeOrganizationId}`}
      >
        {session.demoMode && (
          <p className="demo-label">
            Synthetic demo workspace. Use fictional details only.
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

export function WorkspaceOverview() {
  const { session, activeOrganizationId } = useSession();
  if (!session) return null;
  return (
    <section className="stack">
      <div className="page-heading">
        <h1>Your workspace</h1>
        <p>
          Welcome, {session.displayName}. Coordinate what you can share and what
          your community needs.
        </p>
      </div>
      <div className="card-grid">
        <article className="panel stack">
          <h2>Share a resource</h2>
          <p>
            Offer eligible food or a useful item, with a clear quantity and
            pickup window.
          </p>
          <Link href="/portal/donations/new">Create a donation</Link>
        </article>
        <article className="panel stack">
          <h2>Find what is needed</h2>
          <p>
            Post a need or browse resources. Requests only reserve stock after
            approval.
          </p>
          <div className="actions">
            <Link href="/portal/needs/new">Post a need</Link>
            <Link href="/explore">Explore resources</Link>
          </div>
        </article>
        {activeOrganizationId && (
          <article className="panel stack">
            <h2>Build a partnership</h2>
            <p>
              Agree on responsibilities, then coordinate contributions toward a
              shared campaign.
            </p>
            <div className="actions">
              <Link href="/portal/partnerships">Manage partnerships</Link>
              <Link href="/portal/campaigns">Your campaigns</Link>
            </div>
          </article>
        )}
        {session.roles.includes("VOLUNTEER") && (
          <article className="panel stack">
            <h2>Offer your time</h2>
            <p>
              Set your availability and find eligible pickup and delivery tasks.
            </p>
            <div className="actions">
              <Link href="/portal/availability">Set availability</Link>
              <Link href="/portal/tasks">View tasks</Link>
            </div>
          </article>
        )}
      </div>
      <WorkspaceActivity />
      <div className="panel stack">
        <h2>Your approved roles</h2>
        <div className="actions">
          {session.roles.map((role) => (
            <Status key={role}>
              {role.replaceAll("_", " ").toLowerCase()}
            </Status>
          ))}
        </div>
        <p>
          Account and organization permissions come from reviewed server
          records.
        </p>
        {activeOrganizationId && (
          <p className="muted">
            Use the active organization selector to choose which membership you
            are viewing.
          </p>
        )}
      </div>
      <div className="card-grid">
        {session.capabilities.includes("PROFILE_UPDATE") && (
          <article className="panel stack">
            <h2>Make an introduction</h2>
            <p>Update your display name and the area you serve.</p>
            <Link href="/portal/profile">Edit profile</Link>
          </article>
        )}
        {session.capabilities.includes("VERIFICATION_APPLY") && (
          <article className="panel stack">
            <h2>Find your role</h2>
            <p>
              Apply to volunteer, represent an organization or donate eligible
              food.
            </p>
            <Link href="/portal/verification">Manage verification</Link>
          </article>
        )}
        {session.capabilities.includes("ORGANIZATION_CREATE") && (
          <article className="panel stack">
            <h2>Bring your organization</h2>
            <p>
              Share your organization’s purpose, service area and resources.
            </p>
            <Link href="/portal/organizations">Manage organizations</Link>
          </article>
        )}
      </div>
      <Notice>
        Changes require confirmation from the service. If no confirmation
        arrives, reconnect and refresh the current status before retrying; the
        service may already have received your request.
      </Notice>
    </section>
  );
}

export function ProfileForm() {
  const resource = useResource("/me/profile", completionEndpoints.getProfile.output);
  if (!resource.data) return <ResourceState {...resource} retry={resource.reload} />;
  return <ProfileEditor initial={resource.data.data} />;
}
function ProfileEditor({ initial }: { initial: z.output<typeof ProfileSchema> }) {
  const { session, refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [success, setSuccess] = useState("");
  const [savedArea, setSavedArea] = useState<string | null>(null);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const area = String(form.get("area")).trim();
    setBusy(true);
    setError("");
    setSuccess("");
    setFields({});
    try {
      const { data } = await api.updateProfile({
        displayName: String(form.get("displayName")),
        ...(area ? { area } : {}),
      });
      setSavedArea(data.area);
      setSuccess("Profile saved.");
      await refresh();
    } catch (failure) {
      setError(describeError(failure));
      if (failure instanceof ApiRequestError) setFields(failure.fieldErrors);
    } finally {
      setBusy(false);
    }
  }
  if (!session?.capabilities.includes("PROFILE_UPDATE"))
    return <Notice tone="error">Your account cannot edit this profile.</Notice>;
  return (
    <section className="stack">
      <div className="page-heading">
        <h1>Your profile</h1>
        <p>A simple introduction for your community.</p>
      </div>
      <p>Your member reference: <code>{initial.userId}</code>. Share this only with an organization you want to join. Invitations require your consent.</p>
      <form className="panel stack" onSubmit={save} aria-busy={busy}>
        {error && <Notice tone="error">{error}</Notice>}
        {success && <Notice tone="success">{success}</Notice>}
        <Field label="Display name" error={fields.displayName?.[0]}>
          <input
            name="displayName"
            defaultValue={initial.displayName}
            maxLength={100}
            required
            autoComplete="nickname"
          />
        </Field>
        <Field
          label="Area"
          error={fields.area?.[0]}
          hint="Enter a neighborhood or service area. Keep private addresses out of your profile."
        >
          <input
            name="area"
            minLength={2}
            maxLength={120}
            defaultValue={initial.area ?? ""}
            placeholder="Enter an area to update it"
          />
        </Field>
        {savedArea && <p>Saved area {savedArea}</p>}
        <p className="muted">
          Leaving the area field empty preserves the saved area.
        </p>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save profile"}
        </Button>
      </form>
    </section>
  );
}
