"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { CategorySchema, IdSchema, successSchema } from "@/contracts";
import {
  CampaignActionSchema,
  CreateCampaignSchema,
  CreateContributionSchema,
  ContributionActionSchema,
} from "@/contracts/partnerships";
import { Button, Field, Notice, Status } from "@/components/ui";
import {
  campaignSchema,
  communityPages,
  communityWrite,
  contributionSchema,
  type Campaign,
} from "@/lib/client/community-api";
import { CampaignRoster } from "./completion";
import { useSession } from "@/lib/client/session";
import {
  EntityForm,
  Heading,
  Inputs,
  NoRecords,
  Pager,
  ResourceState,
  categories,
  dateText,
  encoded,
  readable,
  serviceError,
  toUtc,
  units,
  useResource,
} from "./shared";

const campaignEnvelope = successSchema(campaignSchema);
// An extra UI validation narrows counted units without changing the frozen schema.
const contributionInput = CreateContributionSchema.refine(
  (value) =>
    ["KG", "L"].includes(value.unit) || Number.isInteger(value.quantity),
  "Counted units require whole quantities.",
);

export function CampaignList({ workspace = false }: { workspace?: boolean }) {
  const { activeOrganizationId } = useSession();
  const router = useRouter();
  const [lookup, setLookup] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [area, setArea] = useState("");
  const [query, setQuery] = useState<{ search?: string; category?: string; area?: string }>({});
  const [cursor, setCursor] = useState<string>();
  const resource = useResource(
    workspace ? "/me/campaigns" : "/campaigns",
    communityPages.campaigns,
    {
      cursor,
      ...query,
      organizationId: workspace ? activeOrganizationId || undefined : undefined,
    },
  );
  const visible = resource.data?.data ?? [];
  return (
    <section className="stack">
      <Heading
        icon="partners"
        title={
          workspace
            ? "Your campaigns"
            : "Campaigns that bring partners together"
        }
        actions={
          <Link href="/portal/campaigns/new" className="button">
            Create a campaign
          </Link>
        }
      >
        Shared resource goals, clear responsibilities and progress based on
        confirmed handovers.
      </Heading>
      {workspace && (
        <div className="panel stack">
          <p>
            Your organization’s drafts and invited campaigns appear here. You
            can also open a campaign by its reference.
          </p>
          <form
            className="inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!IdSchema.safeParse(lookup).success) {
                setLookupError("Enter a valid campaign ID.");
                return;
              }
              router.push(`/campaigns/${encoded(lookup)}`);
            }}
          >
            <Field label="Draft or campaign ID">
              <input
                value={lookup}
                required
                maxLength={36}
                onChange={(event) => setLookup(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="secondary">
              Open campaign
            </Button>
          </form>
          {lookupError && <Notice tone="error">{lookupError}</Notice>}
        </div>
      )}
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          setCursor(undefined);
          setQuery({
            search: search.trim() || undefined,
            category: CategorySchema.safeParse(category).data,
            area: area.trim() || undefined,
          });
        }}
      >
        <Field label="Search campaigns">
          <input
            type="search"
            maxLength={120}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </Field>
        <Field label="Resource category">
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {CategorySchema.options.map((value) => (
              <option key={value} value={value}>{readable(value)}</option>
            ))}
          </select>
        </Field>
        <Field label="Organizer community area" hint="Match the area on the organizing partner’s profile.">
          <input value={area} minLength={2} maxLength={120} onChange={(event) => setArea(event.target.value)} />
        </Field>
        <Button type="submit" variant="secondary">
          Search campaigns
        </Button>
      </form>
      <ResourceState {...resource} retry={resource.reload} />
      {resource.data && !visible.length && (
        <NoRecords title="No campaigns found">
          Try another search or category, or start a campaign
          with your partner organization.
        </NoRecords>
      )}
      <div className="card-grid">
        {visible.map((campaign) => (
          <article
            key={campaign.id}
            className="panel community-record campaign-card"
          >
            <Status>{readable(campaign.status)}</Status>
            <h2>
              <Link href={`/campaigns/${encoded(campaign.id)}`}>
                {campaign.title}
              </Link>
            </h2>
            <p>{campaign.objective}</p>
            <p className="muted">
              {campaign.participantCount} participating organizations · Due{" "}
              {dateText(campaign.deadline)}
            </p>
            <CampaignTargets campaign={campaign} />
            {campaign.synthetic && (
              <p className="demo-label">Synthetic demonstration</p>
            )}
          </article>
        ))}
      </div>
      <Pager
        nextCursor={resource.data?.meta.nextCursor}
        cursor={cursor}
        setCursor={setCursor}
      />
    </section>
  );
}

export function CampaignTargets({ campaign }: { campaign: Campaign }) {
  return (
    <div>
      {campaign.targets.map((target) => (
        <section className="campaign-target" key={target.id}>
          <h3>{readable(target.category)}</h3>
          <p>
            {target.confirmed} of {target.quantity} {target.unit} confirmed
          </p>
          <progress
            aria-label={`${readable(target.category)} confirmed progress`}
            max={target.quantity || 1}
            value={Math.min(Math.max(0, target.confirmed), target.quantity)}
          />
          <div className="actions muted">
            <span>
              Pledged: {target.pledged} {target.unit}
            </span>
            <span>
              Reserved: {target.reserved} {target.unit}
            </span>
          </div>
        </section>
      ))}
    </div>
  );
}

export function CampaignCreate() {
  return (
    <section className="stack">
      <Heading icon="partners" title="Create a campaign">
        Bring organizations together around specific, measurable resource goals.
      </Heading>
      <CampaignEditor />
    </section>
  );
}
function CampaignEditor({
  campaign,
  onSaved,
}: {
  campaign?: Campaign;
  onSaved?: () => void;
}) {
  const { session, activeOrganizationId } = useSession();
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({
    title: campaign?.title ?? "",
    objective: campaign?.objective ?? "",
    deadline: campaign
      ? new Date(
          Date.parse(campaign.deadline) -
            new Date(campaign.deadline).getTimezoneOffset() * 60000,
        )
          .toISOString()
          .slice(0, 16)
      : "",
  });
  const [targets, setTargets] = useState<Record<string, string>[]>(
    campaign?.targets.map((target) => ({
      category: target.category,
      quantity: String(target.quantity),
      unit: target.unit,
    })) ?? [{ category: "", quantity: "", unit: "" }],
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const authorized =
    !!activeOrganizationId &&
    !!session?.memberships.some(
      (member) =>
        member.organizationId === activeOrganizationId &&
        member.state === "ACTIVE",
    ) &&
    (!campaign || campaign.organizerOrgId === activeOrganizationId);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !authorized) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const body = {
        organizerOrgId: activeOrganizationId,
        title: values.title,
        objective: values.objective,
        deadline: toUtc(values.deadline ?? ""),
        targets: targets.map((target) => ({
          category: target.category,
          quantity: Number(target.quantity),
          unit: target.unit,
        })),
      };
      const parsed = CreateCampaignSchema.safeParse(body);
      if (!parsed.success) {
        setError(
          parsed.error.issues[0]?.message ?? "Check the campaign details.",
        );
        return;
      }
      if (Date.parse(parsed.data.deadline) <= Date.now()) {
        setError("Choose a deadline in the future.");
        return;
      }
      const result = await communityWrite(
        campaign ? `/campaigns/${encoded(campaign.id)}` : "/campaigns",
        CreateCampaignSchema,
        campaignSchema,
        parsed.data,
        campaign ? "PATCH" : "POST",
      );
      if (campaign) onSaved?.();
      else router.push(`/campaigns/${encoded(result.data.id)}`);
    } catch (failure) {
      setError(serviceError(failure));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>{campaign ? "Edit campaign draft" : "Campaign details"}</h2>
      {!authorized && (
        <Notice>
          An approved organization membership is required. Select the
          organization you represent; the server verifies its eligibility.
        </Notice>
      )}
      <Inputs
        fields={[
          { name: "title", label: "Campaign title", required: true },
          {
            name: "objective",
            label: "Shared objective",
            type: "textarea",
            required: true,
          },
          {
            name: "deadline",
            label: "Campaign deadline",
            type: "datetime-local",
            required: true,
          },
        ]}
        values={values}
        change={(name, value) =>
          setValues((previous) => ({ ...previous, [name]: value }))
        }
      />
      <h3>Resource targets</h3>
      <p className="muted">
        Keep different resources and units separate. Pledges do not count as
        delivered resources.
      </p>
      {targets.map((target, index) => (
        <fieldset className="community-target-editor stack" key={index}>
          <legend>Target {index + 1}</legend>
          <Inputs
            fields={[
              {
                name: "category",
                label: "Category",
                type: "select",
                options: categories,
                required: true,
              },
              {
                name: "quantity",
                label: "Target quantity",
                type: "number",
                min: 0.001,
                step: 0.001,
                required: true,
              },
              {
                name: "unit",
                label: "Unit",
                type: "select",
                options: units,
                required: true,
              },
            ]}
            values={target}
            change={(name, value) =>
              setTargets((previous) =>
                previous.map((item, position) =>
                  position === index ? { ...item, [name]: value } : item,
                ),
              )
            }
          />
          {targets.length > 1 && (
            <div>
              <Button
                variant="secondary"
                onClick={() =>
                  setTargets((previous) =>
                    previous.filter((_, position) => position !== index),
                  )
                }
              >
                Remove target {index + 1}
              </Button>
            </div>
          )}
        </fieldset>
      ))}
      <div>
        <Button
          variant="secondary"
          disabled={targets.length >= 10}
          onClick={() =>
            setTargets((previous) => [
              ...previous,
              { category: "", quantity: "", unit: "" },
            ])
          }
        >
          Add resource target
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div>
        <Button type="submit" disabled={!authorized || busy}>
          {busy
            ? "Saving…"
            : campaign
              ? "Save campaign draft"
              : "Create campaign draft"}
        </Button>
      </div>
    </form>
  );
}

export function CampaignDetail({ id }: { id: string }) {
  const { session, activeOrganizationId } = useSession();
  const validId = IdSchema.safeParse(id).success;
  const campaign = useResource(
    `/campaigns/${encoded(validId ? id : "invalid")}`,
    campaignEnvelope,
    {},
    validId,
  );
  const [cursor, setCursor] = useState<string>();
  const [rosterVersion, setRosterVersion] = useState(0);
  const contributions = useResource(
    `/campaigns/${encoded(validId ? id : "invalid")}/contributions`,
    communityPages.contributions,
    { cursor },
    validId && !!session,
  );
  const value = campaign.data?.data;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const member = session?.memberships.find(
    (item) =>
      item.organizationId === activeOrganizationId && item.state === "ACTIVE",
  );
  const organizer =
    !!value && value.organizerOrgId === activeOrganizationId && !!member;
  const open = value?.status === "ACTIVE" && Date.parse(value.deadline) > now;
  const actions = value
    ? [
        ...(organizer && value.status === "DRAFT" ? ["PUBLISH", "CANCEL"] : []),
        ...(organizer && open ? ["INVITE", "CLOSE", "CANCEL"] : []),
        ...(!organizer && !!member && open ? ["JOIN"] : []),
      ]
    : [];
  return (
    <section className="stack">
      <Heading
        icon="partners"
        title={value?.title ?? "Campaign"}
        actions={<Link href="/campaigns">All campaigns</Link>}
      >
        {value?.objective ??
          "See the shared targets, partner contributions and confirmed progress."}
      </Heading>
      {!validId && (
        <Notice tone="error">
          The campaign identifier is invalid. Choose a campaign from the
          directory.
        </Notice>
      )}
      <ResourceState {...campaign} retry={campaign.reload} />
      {value && (
        <>
          <article className="panel stack">
            <div className="actions">
              <Status>{readable(value.status)}</Status>
              <span>Due {dateText(value.deadline)}</span>
              {value.synthetic && <Status>Synthetic demo</Status>}
            </div>
            <p>{value.participantCount} organizations participating</p>
            <CampaignRoster
              key={`${value.id}:${value.participantCount}:${rosterVersion}`}
              campaignId={value.id}
            />
            <Link href={`/partners/${encoded(value.organizerOrgId)}`}>
              View organizing partner
            </Link>
            <CampaignTargets campaign={value} />
            <Notice>
              Only independently confirmed handovers count toward confirmed
              progress. Pledged and reserved resources are shown separately.
            </Notice>
          </article>
          {value.status === "DRAFT" && organizer && (
            <CampaignEditor
              key={`${value.id}:${activeOrganizationId}`}
              campaign={value}
              onSaved={campaign.reload}
            />
          )}
          {session && actions.length > 0 && (
            <EntityForm
              key={`${value.id}:${activeOrganizationId}`}
              title="Request campaign participation change"
              path={`/campaigns/${encoded(id)}/actions`}
              input={CampaignActionSchema}
              output={campaignSchema}
              fields={[
                {
                  name: "action",
                  label: "Action",
                  type: "select",
                  required: true,
                  options: actions,
                },
                {
                  name: "organizationId",
                  label: "Organization ID for invitation (optional)",
                  hint: "For INVITE, enter the approved partner organization identifier.",
                },
                {
                  name: "reason",
                  label: "Reason",
                  type: "textarea",
                  required: true,
                },
              ]}
              build={(values) => {
                if (values.action === "INVITE" && !values.organizationId)
                  throw new Error("Choose a partner organization to invite.");
                return {
                  action: values.action,
                  reason: values.reason,
                  ...(values.organizationId
                    ? { organizationId: values.organizationId }
                    : values.action === "JOIN" && activeOrganizationId
                      ? { organizationId: activeOrganizationId }
                      : {}),
                };
              }}
              label="Request campaign action"
              onSaved={() => {
                campaign.reload();
                setRosterVersion((version) => version + 1);
              }}
            >
              <p>
                The server validates your organization authority and
                participation. Joining requires an organizer invitation;
                invitations require an accepted partnership.
              </p>
            </EntityForm>
          )}
          {session && open && (
            <EntityForm
              title="Contribute resources"
              initial={{ contributionContext: "PERSONAL" }}
              path={`/campaigns/${encoded(id)}/contributions`}
              input={contributionInput}
              output={contributionSchema}
              fields={[
                {
                  name: "contributionContext",
                  label: "Contribute as",
                  type: "select",
                  required: true,
                  options: [
                    { value: "PERSONAL", label: "My account" },
                    ...(activeOrganizationId && member
                      ? [
                          {
                            value: "ORGANIZATION",
                            label:
                              "My active organization (must have joined this campaign)",
                          },
                        ]
                      : []),
                  ],
                },
                {
                  name: "targetId",
                  label: "Campaign target",
                  type: "select",
                  options: value.targets.map((target) => ({
                    value: target.id,
                    label: `${readable(target.category)} — ${target.unit}`,
                  })),
                  required: true,
                },
                {
                  name: "quantity",
                  label: "Quantity",
                  type: "number",
                  min: 0.001,
                  step: 0.001,
                  required: true,
                },
                {
                  name: "listingId",
                  label: "Your listing ID (optional)",
                  hint: "Leave blank to record a pledge. A pledge does not count as delivery.",
                },
              ]}
              build={(values) => ({
                targetId: values.targetId,
                quantity: Number(values.quantity),
                unit: value.targets.find(
                  (target) => target.id === values.targetId,
                )?.unit,
                ...(values.contributionContext === "ORGANIZATION" &&
                activeOrganizationId
                  ? { organizationId: activeOrganizationId }
                  : {}),
                ...(values.listingId ? { listingId: values.listingId } : {}),
              })}
              label="Record contribution"
              onSaved={() => {
                campaign.reload();
                contributions.reload();
              }}
            >
              <p>
                The server checks donor eligibility and campaign access. Your
                request is not confirmed delivery.
              </p>
            </EntityForm>
          )}
        </>
      )}
      <h2>Contributions</h2>
      <p className="muted">
        Detailed records are restricted to participating organizations and
        contributors. Public confirmed totals are shown above.
      </p>
      {!session && (
        <Notice>
          Sign in to view contribution details or offer resources.
        </Notice>
      )}
      <ResourceState {...contributions} retry={contributions.reload} />
      {contributions.data && !contributions.data.data.length && (
        <NoRecords title="No contributions yet">
          Confirmed contributions will appear after the relevant handovers.
        </NoRecords>
      )}
      <ul className="record-list">
        {contributions.data?.data.map((contribution) => (
          <li className="panel" key={contribution.id}>
            <div className="actions">
              <h3>{readable(contribution.state)}</h3>
              <Status>{contribution.unit}</Status>
            </div>
            <dl className="community-metrics">
              <div>
                <dt>Pledged</dt>
                <dd>{contribution.pledged}</dd>
              </div>
              <div>
                <dt>Reserved</dt>
                <dd>{contribution.reserved}</dd>
              </div>
              <div>
                <dt>Confirmed</dt>
                <dd>{contribution.confirmed}</dd>
              </div>
            </dl>
            <p className="muted">
              Contribution reference: <code>{contribution.id}</code>
            </p>
            {contribution.allocationId && (
              <p>
                Linked allocation: <code>{contribution.allocationId}</code>
              </p>
            )}
          </li>
        ))}
      </ul>
      <Pager
        nextCursor={contributions.data?.meta.nextCursor}
        cursor={cursor}
        setCursor={setCursor}
      />
      {session && (
        <details>
          <summary>Manage a contribution you own</summary>
          <ContributionManager
            refresh={() => {
              campaign.reload();
              contributions.reload();
            }}
          />
        </details>
      )}
    </section>
  );
}

const manageInput = z
  .object({
    contributionId: IdSchema,
    action: z.enum(["LINK_ALLOCATION", "WITHDRAW"]),
    allocationId: IdSchema.optional(),
    reason: z.string().trim().min(3).max(1000),
  })
  .refine(
    (value) => value.action !== "LINK_ALLOCATION" || !!value.allocationId,
    "An allocation ID is required when linking.",
  );
function ContributionManager({ refresh }: { refresh: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const parsed = manageInput.safeParse({
        ...values,
        allocationId: values.allocationId || undefined,
      });
      if (!parsed.success) {
        setError(
          parsed.error.issues[0]?.message ?? "Check the contribution details.",
        );
        return;
      }
      const { contributionId, ...body } = parsed.data;
      await communityWrite(
        `/contributions/${encoded(contributionId)}/actions`,
        ContributionActionSchema,
        contributionSchema,
        body,
      );
      setMessage(
        "The server confirmed the contribution change. Impact still depends on confirmed handover.",
      );
      refresh();
    } catch (failure) {
      setError(serviceError(failure));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>Manage your contribution</h2>
      <p>
        Enter a contribution you own. Linking an allocation never confirms
        delivery; the server validates ownership, units and handover state.
      </p>
      <Inputs
        fields={[
          {
            name: "contributionId",
            label: "Your contribution ID",
            required: true,
          },
          {
            name: "action",
            label: "Contribution action",
            type: "select",
            options: ["LINK_ALLOCATION", "WITHDRAW"],
            required: true,
          },
          {
            name: "allocationId",
            label: "Allocation ID for linking (optional)",
          },
          {
            name: "reason",
            label: "Reason for contribution change",
            type: "textarea",
            required: true,
          },
        ]}
        values={values}
        change={(name, value) =>
          setValues((previous) => ({ ...previous, [name]: value }))
        }
      />
      {error && <Notice tone="error">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}
      <div>
        <Button type="submit" disabled={busy}>
          {busy ? "Requesting…" : "Request contribution change"}
        </Button>
      </div>
    </form>
  );
}
