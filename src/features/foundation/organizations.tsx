"use client";

import { Reliability } from "@/features/community/completion";

import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { ProductIcon } from "@/components/product-icon";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  CreateOrganizationInputSchema,
  OrganizationTypeSchema,
  type CreateOrganizationInput,
  type PublicOrganizationDTO,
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

export function OrganizationDirectory() {
  const [organizations, setOrganizations] = useState<PublicOrganizationDTO[]>(
    [],
  );
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("");
  const [capability, setCapability] = useState("");
  const [query, setQuery] = useState<{ search?: string; area?: string; capability?: string }>({});
  const [type, setType] = useState("");
  const [cursor, setCursor] = useState<string | undefined>();
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    api
      .listOrganizations({
        limit: 20,
        ...query,
        type: OrganizationTypeSchema.safeParse(type).data,
        cursor,
      })
      .then((result) => {
        if (!current) return;
        setOrganizations(result.data);
        setNextCursor(result.meta.nextCursor);
      })
      .catch((cause: unknown) => {
        if (current) setError(describeError(cause));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [query, type, cursor, retry]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setCursor(undefined);
    setQuery({
      search: search.trim() || undefined,
      area: area.trim() || undefined,
      capability: capability.trim() || undefined,
    });
    setRetry((value) => value + 1);
  }

  return (
    <div className="stack">
      <PageHeading icon="partners" title="Find your next partner">
        Explore approved organizations and the resources they can share.
      </PageHeading>
      <form
        onSubmit={filter}
        className="inline-form directory-filter"
        role="search"
      >
        <Field label="Search organizations">
          <input
            value={search}
            maxLength={120}
            onChange={(event) => setSearch(event.target.value)}
            type="search"
            placeholder="Organization name"
          />
        </Field>
        <Field label="Organization type">
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setCursor(undefined);
              setLoading(true);
              setError("");
            }}
          >
            <option value="">All types</option>
            {OrganizationTypeSchema.options.map((value) => (
              <option key={value} value={value}>
                {organizationTypeLabel(value)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Community area" hint="Match the community area shown on a partner profile.">
          <input value={area} minLength={2} maxLength={120} onChange={(event) => setArea(event.target.value)} />
        </Field>
        <Field label="Capability" hint="Use the capability label from a partner profile, for example PACKAGING.">
          <input value={capability} maxLength={80} onChange={(event) => setCapability(event.target.value)} />
        </Field>
        <Button type="submit" disabled={loading}>
          Search
        </Button>
      </form>
      {loading ? (
        <LoadingState />
      ) : error ? (
        <Notice tone="error">
          {error}{" "}
          <Button
            type="button"
            onClick={() => {
              setError("");
              setLoading(true);
              setRetry((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </Notice>
      ) : (
        <>
          {organizations.length === 0 ? (
            <EmptyState title="No organizations found">
              Try a different name, type, area or capability.
            </EmptyState>
          ) : (
            <div className="card-grid">
              {organizations.map((organization) => (
                <article className="panel partner-card" key={organization.id}>
                  <div className="partner-card-identity">
                    <span className="partner-monogram" aria-hidden="true">
                      {Array.from(organization.name.trim())[0] || "O"}
                    </span>
                    <Status>{organizationTypeLabel(organization.type)}</Status>
                  </div>
                  <h2>
                    <Link href={`/partners/${organization.id}`}>
                      {organization.name}
                    </Link>
                  </h2>
                  <p>
                    {organization.description ||
                      "This organization has not added an introduction yet."}
                  </p>
                  <p className="partner-area">
                    <ProductIcon name="need" size={16} />
                    {organization.area}
                  </p>
                  {organization.capabilities.length > 0 && (
                    <ul className="capability-list" aria-label="Capabilities">
                      {organization.capabilities.map((capability) => (
                        <li key={capability}>
                          {capability.replaceAll("_", " ").toLowerCase()}
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link
                    className="partner-profile-link"
                    href={`/partners/${organization.id}`}
                  >
                    View organization <ProductIcon name="arrow" size={17} />
                  </Link>
                </article>
              ))}
            </div>
          )}
          <div className="actions">
            {cursor && (
              <Button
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
        </>
      )}
    </div>
  );
}

export function organizationTypeLabel(value: string) {
  const labels: Record<string, string> = {
    BUSINESS: "Business",
    NGO: "NGO",
    COMMUNITY: "Community group",
    SPONSOR: "Sponsor",
  };
  return labels[value] ?? value;
}

export function OrganizationDetail({ id }: { id: string }) {
  const { session, activeOrganizationId } = useSession();
  const [organization, setOrganization] =
    useState<PublicOrganizationDTO | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    api
      .getOrganization(id)
      .then(({ data }) => {
        if (current) setOrganization(data);
      })
      .catch((cause: unknown) => {
        if (current) setError(describeError(cause));
      });
    return () => {
      current = false;
    };
  }, [id, retry]);
  if (error)
    return (
      <Notice tone="error">
        {error}{" "}
        <Button
          type="button"
          onClick={() => {
            setError("");
            setRetry((value) => value + 1);
          }}
        >
          Try again
        </Button>
      </Notice>
    );
  if (!organization) return <LoadingState />;
  return (
    <article className="stack">
      <Link href="/partners">Back to partners</Link>
      <PageHeading
        icon="partners"
        title={organization.name}
        actions={<Status>{organizationTypeLabel(organization.type)}</Status>}
      >
        {organization.area}
      </PageHeading>
      <div className="panel stack">
        <h2>About this organization</h2>
        <p>
          {organization.description ||
            "An introduction will appear here when the organization adds one."}
        </p>
        <h3>What they can contribute</h3>
        <p>
          {organization.capabilities.length
            ? organization.capabilities.join(", ")
            : "No capabilities listed yet."}
        </p>
        <Status>{organization.verificationState.toLowerCase()}</Status>
        {organization.verificationState === "APPROVED" &&
          activeOrganizationId &&
          activeOrganizationId !== organization.id && (
            <p>
              <Link
                className="button secondary"
                href={`/portal/partnerships?partner=${encodeURIComponent(organization.id)}`}
              >
                Request a partnership
              </Link>
            </p>
          )}
        {!session && (
          <p>
            <Link href="/login">Sign in to coordinate a partnership</Link>
          </p>
        )}
      </div>
      {organization.verificationState === "APPROVED" && (
        <Reliability organizationId={id} />
      )}
    </article>
  );
}

export function MyOrganizations() {
  const { session } = useSession();
  return (
    <div className="stack">
      <PageHeading icon="partners" title={<> Your organizations </>}>
        <p>Manage the organizations you belong to.</p>
      </PageHeading>
      {session?.capabilities.includes("ORGANIZATION_CREATE") && (
        <Link className="button" href="/portal/organizations/new">
          Create organization
        </Link>
      )}
      {!session?.memberships.length ? (
        <EmptyState title="Start a shared effort">
          Create an organization to represent your business or community.
        </EmptyState>
      ) : (
        <ul className="record-list">
          {session.memberships.map((membership) => (
            <li className="panel" key={membership.organizationId}>
              <h2>
                <Link
                  href={`/portal/organizations/${membership.organizationId}`}
                >
                  Organization {membership.organizationId.slice(0, 8)}
                </Link>
              </h2>
              <p>{membership.role.toLowerCase()} membership</p>
              <Status>{membership.state.toLowerCase()}</Status>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function OrganizationEditor({ id }: { id?: string }) {
  const { session, refresh } = useSession();
  const router = useRouter();
  const [organization, setOrganization] =
    useState<PublicOrganizationDTO | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [revision, setRevision] = useState(0);
  const allowed = id
    ? Boolean(
        session?.capabilities.includes("ORGANIZATION_UPDATE") &&
        session.memberships.some(
          (membership) =>
            membership.organizationId === id &&
            membership.state === "ACTIVE" &&
            membership.role === "OWNER",
        ),
      )
    : Boolean(session?.capabilities.includes("ORGANIZATION_CREATE"));

  const requestVersion = useRef({ value: 0 });
  const load = useCallback(() => {
    if (!id || !allowed) return Promise.resolve();
    const version = ++requestVersion.current.value;
    return api
      .getOrganization(id)
      .then(({ data }) => {
        if (version === requestVersion.current.value) setOrganization(data);
      })
      .catch((cause: unknown) => {
        if (version === requestVersion.current.value)
          setError(describeError(cause));
      })
      .finally(() => {
        if (version === requestVersion.current.value) setLoading(false);
      });
  }, [id, allowed]);
  useEffect(() => {
    const requestState = requestVersion.current;
    void load();
    return () => {
      requestState.value++;
    };
  }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    setSuccess("");
    setFieldErrors({});
    const values = new FormData(event.currentTarget);
    const parsed = CreateOrganizationInputSchema.safeParse({
      name: values.get("name"),
      type: organization?.type ?? values.get("type"),
      description: values.get("description"),
      area: values.get("area"),
      capabilities: String(values.get("capabilities") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    });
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
      let createdId: string | undefined;
      if (id) {
        const { name, description, area, capabilities } = parsed.data;
        const { data } = await api.updateOrganization(id, {
          name,
          description,
          area,
          capabilities,
        });
        setOrganization(data);
        setSuccess("Organization updated.");
      } else {
        const { data } = await api.createOrganization(parsed.data);
        createdId = data.id;
      }
      await refresh();
      if (createdId) router.push(`/portal/organizations/${createdId}`);
    } catch (cause) {
      setError(describeError(cause));
      if (cause instanceof ApiRequestError) setFieldErrors(cause.fieldErrors);
      if (
        cause instanceof ApiRequestError &&
        (cause.code === "CONFLICT" || cause.code === "EXPIRED")
      ) {
        await load();
        setRevision((value) => value + 1);
        setError(
          `${describeError(cause)} The latest organization profile has been loaded. Review it before saving again.`,
        );
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  if (!allowed)
    return (
      <Notice>
        Your account needs an active owner membership to edit this organization,
        or permission to create a new organization.
      </Notice>
    );
  if (loading) return <LoadingState />;
  if (id && !organization)
    return (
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
          Try again
        </Button>
      </Notice>
    );
  const defaults: Partial<CreateOrganizationInput> = organization ?? {};
  return (
    <div className="stack">
      <PageHeading
        icon="partners"
        title={<> {id ? "Organization profile" : "Create an organization"} </>}
      >
        <p>
          Use a community area and synthetic demo details. Creating or editing
          an organization requires a fresh verification review.
        </p>
      </PageHeading>
      {error && <Notice tone="error">{error}</Notice>}
      {success && <Notice tone="success">{success}</Notice>}
      <form
        className="panel stack"
        onSubmit={save}
        key={`${id ?? "new"}-${revision}`}
      >
        <Field label="Organization name" error={fieldErrors.name?.join(". ")}>
          <input
            name="name"
            required
            minLength={2}
            maxLength={160}
            defaultValue={defaults.name}
          />
        </Field>
        <Field label="Organization type" error={fieldErrors.type?.join(". ")}>
          <select
            name="type"
            defaultValue={defaults.type ?? "COMMUNITY"}
            disabled={Boolean(id)}
          >
            {OrganizationTypeSchema.options.map((type) => (
              <option key={type} value={type}>
                {organizationTypeLabel(type)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Community area"
          error={fieldErrors.area?.join(". ")}
          hint="Use a general neighborhood, without a private street address."
        >
          <input
            name="area"
            required
            minLength={2}
            maxLength={120}
            defaultValue={defaults.area}
          />
        </Field>
        <Field label="Introduction" error={fieldErrors.description?.join(". ")}>
          <textarea
            name="description"
            maxLength={2000}
            rows={4}
            defaultValue={defaults.description}
          />
        </Field>
        <Field
          label="Capabilities"
          error={fieldErrors.capabilities?.join(". ")}
          hint="Separate contributions with commas, for example transport, storage."
        >
          <input
            name="capabilities"
            defaultValue={defaults.capabilities?.join(", ")}
            maxLength={1600}
          />
        </Field>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : id ? "Save organization" : "Create organization"}
        </Button>
      </form>
      {id && (
        <Link href="/portal/verification">
          Request organization verification
        </Link>
      )}
    </div>
  );
}
