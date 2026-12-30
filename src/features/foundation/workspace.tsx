"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Field, Notice, Status, LoadingState } from "@/components/ui";
import { api, ApiRequestError, describeError } from "@/lib/client/api";
import { useSession } from "@/lib/client/session";

export function AccountNavigation() {
  const { session } = useSession();
  return (
    <Link href={session ? "/portal" : "/login"} className="button secondary">
      {session ? "Your workspace" : "Sign in"}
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
        {activeOrganizationId && (
          <Field label="Active organization">
            <select
              value={activeOrganizationId}
              onChange={(event) => setActiveOrganizationId(event.target.value)}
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
                aria-current={path === link.href ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
        </nav>
        {logoutError && <Notice tone="error">{logoutError}</Notice>}
        <Button
          variant="secondary"
          onClick={() => void logout()}
          disabled={busy}
        >
          {busy ? "Signing out…" : "Sign out"}
        </Button>
      </aside>
      <div className="workspace-content" key={session.userId}>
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
          Welcome, {session.displayName}. Start with your profile and the people
          you represent.
        </p>
      </div>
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
        Foundation preview. Resource listings, partnerships, campaigns and
        deliveries become available in later phases.
      </Notice>
    </section>
  );
}

export function ProfileForm() {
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
      <form className="panel stack" onSubmit={save} aria-busy={busy}>
        {error && <Notice tone="error">{error}</Notice>}
        {success && <Notice tone="success">{success}</Notice>}
        <Field label="Display name" error={fields.displayName?.[0]}>
          <input
            name="displayName"
            defaultValue={session.displayName}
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
