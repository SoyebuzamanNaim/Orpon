"use client";

import { PageHeading } from "@/components/page-heading";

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
import { ProductIcon, type ProductIconName } from "@/components/product-icon";

const workspaceIcons: Record<string, ProductIconName> = {
  portal: "building",
  donations: "items",
  needs: "need",
  claims: "check",
  tasks: "volunteer",
  messages: "message",
  notifications: "bell",
  profile: "account",
  verification: "shield",
  organizations: "partners",
  admin: "shield",
};
const workspaceSections: Record<string, string> = {
  donations: "Donations",
  needs: "Needs",
  claims: "Claims",
  tasks: "Pickup & delivery",
  handover: "Handover",
  messages: "Messages",
  notifications: "Notifications",
  profile: "Profile",
  verification: "Verification",
  organizations: "Organizations",
  admin: "Administration",
  partnerships: "Partnerships",
  campaigns: "Campaigns",
  availability: "Availability",
  capacity: "Receiving capacity",
  "pickup-points": "Pickup points",
  recurrences: "Recurring commitments",
  moderation: "Safety & moderation",
  analytics: "Analytics",
  receipts: "Receipts",
  sponsor: "In-kind support",
  templates: "Templates",
  team: "Team",
};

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
        <div className="workspace-identity">
          <span className="workspace-avatar" aria-hidden="true">
            {Array.from(session.displayName.trim())[0] || "O"}
          </span>
          <div>
            <strong>{session.displayName}</strong>
            <p className="muted">
              {session.roles
                .map((role) => role.replaceAll("_", " ").toLowerCase())
                .join(", ") || "Account"}
            </p>
          </div>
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
                  <ProductIcon
                    name={
                      workspaceIcons[link.href.split("/")[2] || "portal"] ||
                      "building"
                    }
                    size={18}
                  />
                  <span>{link.label}</span>
                </Link>
              ))}
            <details
              className="workspace-nav-group"
              open={
                path.startsWith("/portal/partnerships") ||
                path.startsWith("/portal/campaigns")
              }
            >
              <summary>
                <ProductIcon name="partners" size={17} /> Partnerships &
                campaigns
              </summary>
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
              <summary>
                <ProductIcon name="calendar" size={17} /> Coordination tools
              </summary>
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
              <summary>
                <ProductIcon name="chart" size={17} /> Reports & organization
                tools
              </summary>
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
            <ProductIcon name="exit" size={17} />
            {busy ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </aside>
      <div
        className="workspace-content"
        key={`${session.userId}:${activeOrganizationId}`}
      >
        <nav className="workspace-breadcrumb" aria-label="Breadcrumb">
          <Link href="/portal">Workspace</Link>
          {path !== "/portal" && (
            <>
              <ProductIcon name="chevron" size={13} />
              <span aria-current="page">
                {workspaceSections[path.split("/")[2]] || "Workspace tool"}
              </span>
            </>
          )}
        </nav>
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
    <section className="stack workspace-overview">
      <div className="page-heading workspace-welcome">
        <p className="workspace-greeting">Welcome, {session.displayName}</p>
        <h1>Your workspace</h1>
        <p>Move a shared resource from an offer to a confirmed handover.</p>
      </div>
      <div className="workspace-actions">
        <article>
          <span className="workspace-action-icon">
            <ProductIcon name="items" />
          </span>
          <div>
            <h2>Have something to share?</h2>
            <p>List surplus food or a useful item with a collection window.</p>
            <Link href="/portal/donations/new">
              Create a donation
              <ProductIcon name="arrow" size={16} />
            </Link>
          </div>
        </article>
        <article>
          <span className="workspace-action-icon">
            <ProductIcon name="need" />
          </span>
          <div>
            <h2>Know what is needed?</h2>
            <p>Post a need or find an offer your community can use.</p>
            <div className="actions">
              <Link href="/portal/needs/new">Post a need</Link>
              <Link href="/explore">Explore resources</Link>
            </div>
          </div>
        </article>
      </div>
      {(activeOrganizationId || session.roles.includes("VOLUNTEER")) && (
        <div className="workspace-coordination">
          <div>
            <ProductIcon
              name={activeOrganizationId ? "partners" : "volunteer"}
            />
            <div>
              <h2>
                {activeOrganizationId
                  ? "Coordinate as an organization"
                  : "Help close the distance"}
              </h2>
              <p>
                {activeOrganizationId
                  ? "Agree on responsibilities and bring contributions into a shared campaign."
                  : "Keep your availability current and find eligible pickups you can help with."}
              </p>
            </div>
          </div>
          <div className="actions">
            {activeOrganizationId && (
              <>
                <Link href="/portal/partnerships">Manage partnerships</Link>
                <Link href="/portal/campaigns">Your campaigns</Link>
              </>
            )}
            {session.roles.includes("VOLUNTEER") && (
              <>
                <Link href="/portal/tasks">View tasks</Link>
                <Link href="/portal/availability">Set availability</Link>
              </>
            )}
          </div>
        </div>
      )}
      <WorkspaceActivity />
      <details className="workspace-account panel">
        <summary>Account & organization setup</summary>
        <div className="stack">
          <div>
            <h2>Your approved roles</h2>
            <div className="actions">
              {session.roles.map((role) => (
                <Status key={role}>
                  {role.replaceAll("_", " ").toLowerCase()}
                </Status>
              ))}
            </div>
            <p className="field-hint">
              Roles and organization permissions follow reviewed account
              records.
            </p>
          </div>
          <div className="workspace-setup-links">
            {session.capabilities.includes("PROFILE_UPDATE") && (
              <Link href="/portal/profile">
                <ProductIcon name="account" size={20} />
                <span>
                  <strong>Make an introduction</strong>
                  <span>Update your name and service area</span>
                </span>
              </Link>
            )}
            {session.capabilities.includes("VERIFICATION_APPLY") && (
              <Link href="/portal/verification">
                <ProductIcon name="shield" size={20} />
                <span>
                  <strong>Manage verification</strong>
                  <span>Apply for an approved role</span>
                </span>
              </Link>
            )}
            {session.capabilities.includes("ORGANIZATION_CREATE") && (
              <Link href="/portal/organizations">
                <ProductIcon name="partners" size={20} />
                <span>
                  <strong>Bring your organization</strong>
                  <span>Manage membership and capabilities</span>
                </span>
              </Link>
            )}
          </div>
          {activeOrganizationId && (
            <p className="field-hint">
              Use the active organization selector to choose which membership
              you are viewing.
            </p>
          )}
        </div>
      </details>
      <p className="workspace-confirmation-note">
        <ProductIcon name="shield" size={18} />
        Requests and handovers need an online confirmation. If a response is
        interrupted, refresh the current record before retrying.
      </p>
    </section>
  );
}

export function ProfileForm() {
  const resource = useResource(
    "/me/profile",
    completionEndpoints.getProfile.output,
  );
  if (!resource.data)
    return <ResourceState {...resource} retry={resource.reload} />;
  return <ProfileEditor initial={resource.data.data} />;
}
function ProfileEditor({
  initial,
}: {
  initial: z.output<typeof ProfileSchema>;
}) {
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
      <PageHeading icon="account" title={<> Your profile </>}>
        <p>A simple introduction for your community.</p>
      </PageHeading>
      <p>
        Your member reference: <code>{initial.userId}</code>. Share this only
        with an organization you want to join. Invitations require your consent.
      </p>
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
