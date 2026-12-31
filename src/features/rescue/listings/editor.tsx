"use client";

import { PageHeading } from "@/components/page-heading";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  CreateDonationInputSchema,
  DonorClassSchema,
  IdSchema,
  type DonationDTO,
} from "@/contracts";
import { donationPhotoUploadEndpoint } from "@/contracts/rescue";
import {
  enhancementEndpoints,
  ListingTemplateSchema,
} from "@/contracts/enhancements";
import { coordinationEndpoints, PickupPointSchema } from "@/contracts/coordination";
import { Button, Field, LoadingState, Notice, Status } from "@/components/ui";
import { ApiRequestError, requestEndpoint } from "@/lib/client/api";
import { uploadPhoto } from "@/lib/client/photos";
import { rescueApi } from "@/lib/client/rescue-api";
import { useSession } from "@/lib/client/session";
import { DonationPhotos } from "./photos";
import {
  dateLabel,
  foodCategories,
  itemCategories,
  label,
  serviceError,
  units,
} from "./shared";
import { AiListingAssistant } from "@/features/community/business";

type DonationInput = z.output<typeof CreateDonationInputSchema>;
function localDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
function iso(value: FormDataEntryValue | null) {
  const date = new Date(String(value));
  return Number.isFinite(date.getTime())
    ? date.toISOString()
    : String(value ?? "");
}

export function DonationEditor({ id }: { id?: string }) {
  const params = useSearchParams();
  const templateId = params.get("templateId");
  const recurrenceId = params.get("recurrenceId");
  return (
    <ScopedDonationEditor
      key={`${id ?? ""}:${templateId ?? ""}:${recurrenceId ?? ""}`}
      id={id}
      templateId={templateId}
      recurrenceId={recurrenceId}
    />
  );
}

function ScopedDonationEditor({
  id,
  templateId,
  recurrenceId,
}: {
  id?: string;
  templateId: string | null;
  recurrenceId: string | null;
}) {
  const [template, setTemplate] = useState<z.output<
    typeof ListingTemplateSchema
  > | null>(null);
  const [initial, setInitial] = useState<DonationDTO | null>(null);
  const [loading, setLoading] = useState(
    Boolean(id || templateId || recurrenceId),
  );
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    if (id)
      void rescueApi
        .getDonation(id)
        .then((result) => {
          if (alive) {
            setInitial(result.data);
            setLoading(false);
          }
        })
        .catch((error) => {
          if (alive) {
            setError(serviceError(error));
            setLoading(false);
          }
        });
    else if (templateId)
      void requestEndpoint(enhancementEndpoints.getListingTemplate, {
        id: templateId,
      })
        .then((result) => {
          if (alive) {
            setTemplate(result.data);
            setLoading(false);
          }
        })
        .catch((failure) => {
          if (alive) {
            setError(serviceError(failure));
            setLoading(false);
          }
        });
    else if (recurrenceId)
      void requestEndpoint(coordinationEndpoints.getRecurrence, {
        id: recurrenceId,
      })
        .then((result) => {
          if (alive) {
            setTemplate({
              id: result.data.id,
              name: result.data.template.title,
              organizationId: result.data.organizationId,
              template: result.data.template,
            });
            setLoading(false);
          }
        })
        .catch((failure) => {
          if (alive) {
            setError(serviceError(failure));
            setLoading(false);
          }
        });
    return () => {
      alive = false;
    };
  }, [id, templateId, recurrenceId]);
  if (loading) return <LoadingState />;
  if ((id && !initial) || ((templateId || recurrenceId) && !template))
    return (
      <section className="stack">
        <h1>Donation unavailable</h1>
        <Notice tone="error">{error}</Notice>
        <Link href="/portal/donations">Your donations</Link>
      </section>
    );
  if (
    initial &&
    (initial.status !== "DRAFT" || !initial.eligibleActions.includes("EDIT"))
  )
    return (
      <section className="stack">
        <h1>Editing is unavailable</h1>
        <p>
          The service only permits the donor to edit an eligible draft. Return
          to your donations to check the current state.
        </p>
        <Link href={`/donations/${initial.id}`}>View donation</Link>
      </section>
    );
  return (
    <DonationForm
      key={id ?? templateId ?? recurrenceId ?? "new"}
      initial={initial}
      template={template}
    />
  );
}

function DonationForm({
  initial,
  template,
}: {
  initial: DonationDTO | null;
  template: z.output<typeof ListingTemplateSchema> | null;
}) {
  const { session, activeOrganizationId } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const recurrenceReference = params.get("recurrenceId");
  const [kind, setKind] = useState<"FOOD" | "ITEM">(
    initial?.kind ?? template?.template.kind ?? "ITEM",
  );
  const [source, setSource] = useState(
    initial?.food?.source ?? "HOUSEHOLD_PACKAGED",
  );
  const [unit, setUnit] = useState(
    initial?.unit ?? template?.template.unit ?? "UNIT",
  );
  const [category, setCategory] = useState(
    initial?.category ?? template?.template.category ?? (kind === "FOOD" ? "PACKAGED_FOOD" : "HOUSEHOLD"),
  );
  const [condition, setCondition] = useState(
    initial?.condition ?? template?.template.condition ?? "GOOD",
  );
  const [review, setReview] = useState<DonationInput | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [saved, setSaved] = useState<DonationDTO | null>(null);
  const [draftPhotosState, setDraftPhotosState] = useState<DonationDTO | null>(initial);
  const [queuedPhotos, setQueuedPhotos] = useState<
    Array<{ key: string; file: File; preview: string }>
  >([]);
  const [photoError, setPhotoError] = useState("");
  const [photoNotice, setPhotoNotice] = useState("");
  const [photoUploading, setPhotoUploading] = useState(false);
  const previewUrlsRef = useRef<string[]>([]);
  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  const existingPhotoCount = (draftPhotosState ?? initial)?.photos.length ?? 0;
  const maxSelectablePhotos = Math.max(0, 3 - existingPhotoCount);
  function addQueuedPhotos(fileList: FileList | null) {
    if (!fileList?.length) return;
    setPhotoError("");
    const next: Array<{ key: string; file: File; preview: string }> = [];
    const remaining = maxSelectablePhotos - queuedPhotos.length;
    if (remaining <= 0) {
      setPhotoError("You can attach up to three photos per listing.");
      return;
    }
    for (const file of Array.from(fileList)) {
      if (next.length >= remaining) {
        setPhotoError("Only up to three photos can be attached per listing.");
        break;
      }
      if (
        file.size > donationPhotoUploadEndpoint.maxBytes ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      ) {
        setPhotoError("Choose JPEG, PNG or WebP images up to 4 MiB each.");
        continue;
      }
      const preview = URL.createObjectURL(file);
      previewUrlsRef.current.push(preview);
      next.push({ key: crypto.randomUUID(), file, preview });
    }
    if (next.length) setQueuedPhotos((current) => [...current, ...next]);
  }
  function removeQueuedPhoto(key: string) {
    setQueuedPhotos((current) => {
      const target = current.find((entry) => entry.key === key);
      if (target) {
        URL.revokeObjectURL(target.preview);
        previewUrlsRef.current = previewUrlsRef.current.filter(
          (url) => url !== target.preview,
        );
      }
      return current.filter((entry) => entry.key !== key);
    });
  }
  async function reloadSaved(id: string) {
    try {
      const refreshed = await rescueApi.getDonation(id);
      setSaved(refreshed.data);
    } catch {
      /* Existing saved state stays visible. */
    }
  }
  async function reloadDraft(id: string) {
    try {
      const refreshed = await rescueApi.getDonation(id);
      setDraftPhotosState(refreshed.data);
    } catch {
      /* Existing draft state stays visible. */
    }
  }
  const [pickupPoints, setPickupPoints] = useState<z.output<typeof PickupPointSchema>[]>([]);
  const [pickupPointId, setPickupPointId] = useState(initial?.editDetails?.pickupPointId ?? "");
  const [pointsLoaded, setPointsLoaded] = useState(false);
  const [pointsError, setPointsError] = useState("");
  const pointsId = useId();
  const formElement = useRef<HTMLFormElement>(null);
  const [assistantNotice, setAssistantNotice] = useState("");
  useEffect(() => {
    let alive = true;
    void requestEndpoint(coordinationEndpoints.listPickupPoints, {
      query: { limit: 100 },
    })
      .then((result) => {
        if (!alive) return;
        setPickupPoints(result.data);
        setPointsLoaded(true);
      })
      .catch(() => {
        if (alive) {
          setPointsLoaded(true);
          setPointsError("Pickup point suggestions could not be loaded. Browse approved points or enter a known approved reference.");
        }
      });
    return () => {
      alive = false;
    };
  }, []);
  const eligiblePickupPoints = pickupPoints.filter(
    (point) => point.approved && (kind !== "FOOD" || point.foodAllowed),
  );
  const fieldError = (name: string) => fields[name]?.join(" ");
  function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || review) return;
    const form = new FormData(event.currentTarget);
    const candidate = {
      kind,
      title: String(form.get("title")),
      description: String(form.get("description")),
      category: form.get("category"),
      unit,
      quantity: Number(form.get("quantity")),
      area: String(form.get("area")),
      publicPin: {
        latitude: Number(form.get("latitude")),
        longitude: Number(form.get("longitude")),
      },
      pickupPointId: String(form.get("pickupPointId")),
      pickupWindow: {
        start: iso(form.get("pickupStart")),
        end: iso(form.get("pickupEnd")),
      },
      ...(form.get("organizationId")
        ? { organizationId: form.get("organizationId") }
        : {}),
      ...(kind === "ITEM"
        ? { condition: form.get("condition") }
        : {
            food: {
              source,
              ingredients: String(form.get("ingredients")),
              allergens: String(form.get("allergens")),
              preparedAt: iso(form.get("preparedAt")),
              bestBefore: iso(form.get("bestBefore")),
              storage: form.get("storage"),
              storageHistory: String(form.get("storageHistory")),
              historyKnown: form.get("historyKnown") === "on",
              sealed: form.get("sealed") === "on",
              contaminationFree: form.get("contaminationFree") === "on",
              temperatureCelsius: Number(form.get("temperature")),
            },
          }),
    };
    const parsed = CreateDonationInputSchema.safeParse(
      template
        ? {
            ...candidate,
            ...template.template,
            ...(template.organizationId
              ? { organizationId: template.organizationId }
              : {}),
          }
        : candidate,
    );
    if (!parsed.success) {
      const errors: Record<string, string[]> = {};
      parsed.error.issues.forEach((issue) => {
        const path = issue.path.join(".") || "form";
        (errors[path] ??= []).push(issue.message);
      });
      setFields(errors);
      setError("Check the details below before continuing.");
      return;
    }
    if (Date.parse(parsed.data.pickupWindow.end) <= Date.now()) {
      setFields({ pickupWindow: ["Pickup must close in the future."] });
      setError("Choose a future pickup window.");
      return;
    }
    if (
      parsed.data.food &&
      (Date.parse(parsed.data.food.bestBefore) <= Date.now() ||
        Date.parse(parsed.data.food.preparedAt) > Date.now())
    ) {
      setFields({
        food: [
          "Use an actual preparation or packaging time and a future declared best-before time.",
        ],
      });
      setError("Food dates need attention. Do not offer expired food.");
      return;
    }
    if (
      source === "HOUSEHOLD_PREPARED" &&
      kind === "FOOD" &&
      !session?.demoMode
    ) {
      setError(
        "Household prepared-food offers are unavailable for real distribution.",
      );
      return;
    }
    if (parsed.data.food) {
      const expectedCategory = {
        HOUSEHOLD_PACKAGED: "PACKAGED_FOOD",
        HOUSEHOLD_PRODUCE: "PRODUCE",
        HOUSEHOLD_PREPARED: "PREPARED_FOOD",
      }[
        parsed.data.food.source as
          "HOUSEHOLD_PACKAGED" | "HOUSEHOLD_PRODUCE" | "HOUSEHOLD_PREPARED"
      ];
      if (expectedCategory && parsed.data.category !== expectedCategory) {
        setFields({
          category: [
            "Choose the category matching this household food source.",
          ],
        });
        setError("Food source and category must match.");
        return;
      }
      if (
        (parsed.data.food.source === "BUSINESS_SURPLUS") !==
        Boolean(parsed.data.organizationId)
      ) {
        setError(
          "Business-surplus food must use an approved business organization. Household food must be offered personally.",
        );
        return;
      }
    }
    setError("");
    setFields({});
    setReview(parsed.data);
  }
  async function finishSave(savedListing: DonationDTO) {
    if (!queuedPhotos.length) {
      setSaved(savedListing);
      return;
    }
    setPhotoUploading(true);
    setPhotoError("");
    setPhotoNotice("");
    const failures: string[] = [];
    let uploaded = 0;
    for (const item of queuedPhotos) {
      try {
        await uploadPhoto(savedListing.id, item.file, item.key);
        uploaded += 1;
        URL.revokeObjectURL(item.preview);
      } catch (cause) {
        failures.push(`${item.file.name}: ${serviceError(cause)}`);
      }
    }
    setQueuedPhotos([]);
    setPhotoUploading(false);
    if (uploaded) {
      setPhotoNotice(
        `${uploaded} photo${uploaded === 1 ? "" : "s"} uploaded and attached to this draft.`,
      );
    }
    if (failures.length) {
      setPhotoError(
        `Some photos could not be uploaded. You can add them below before publishing. ${failures.join(" · ")}`,
      );
    }
    try {
      const refreshed = await rescueApi.getDonation(savedListing.id);
      setSaved(refreshed.data);
    } catch {
      setSaved(savedListing);
    }
  }
  async function save() {
    if (!review || busy) return;
    setBusy(true);
    setError("");
    try {
      if (!initial && template && !recurrenceReference) {
        const result = await requestEndpoint(
          enhancementEndpoints.createTemplateDraft,
          { id: template.id, body: review },
        );
        await finishSave(result.data);
      } else if (!initial && recurrenceReference) {
        const recurrenceId = IdSchema.safeParse(recurrenceReference);
        if (!recurrenceId.success)
          throw new ApiRequestError(
            "This schedule reference is invalid. Reopen the recurring commitment before creating a draft.",
            "VALIDATION_ERROR",
          );
        const result = await requestEndpoint(
          coordinationEndpoints.recurrenceAction,
          {
            id: recurrenceId.data,
            body: {
              action: "CREATE_DRAFT",
              reason: "Fresh donation details reviewed by the donor.",
              donation: review,
            },
          },
        );
        if (!result.data.donation)
          throw new ApiRequestError(
            "The schedule did not return a new donation. Refresh its current status before retrying.",
            "INVALID_RESPONSE",
          );
        await finishSave(result.data.donation);
      } else {
        const result = initial
          ? await rescueApi.updateDonation(initial.id, review)
          : await rescueApi.createDonation(review);
        await finishSave(result.data);
      }
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.code === "EXPIRED") {
          setError(
            "This pickup window, preparation time, or food safety cutoff has passed or falls outside the allowed policy window. Check your pickup, prepared, and best-before dates.",
          );
        } else if (error.code === "FORBIDDEN") {
          setError(
            "You do not have permission to post this food source or organization donation. Check that you selected the matching verified organization and donor type.",
          );
        } else if (error.code === "INELIGIBLE") {
          setError(
            "This donation does not meet the current eligibility rules (for example: pickup point food allowance, donor verification, or storage/source policy).",
          );
        } else {
          setError(serviceError(error));
        }
        setFields(error.fieldErrors);
      } else {
        setError(serviceError(error));
      }
    } finally {
      setBusy(false);
    }
  }
  if (saved)
    return (
      <section className="stack">
        <h1>Donation saved</h1>
        <Notice tone="success">
          The service saved your donation. Current status: {label(saved.status)}
          . Saving does not publish a listing or certify food safety.
        </Notice>
        {photoNotice && <Notice tone="success">{photoNotice}</Notice>}
        {photoError && <Notice tone="error">{photoError}</Notice>}
        <div className="actions">
          <Link className="button" href={`/donations/${saved.id}`}>
            View saved donation
          </Link>
          <Link href="/portal/donations">Your donations</Link>
        </div>
        <DonationPhotos
          listing={saved}
          reload={() => void reloadSaved(saved.id)}
        />
        <DonationLifecycle
          item={saved}
          onChange={setSaved}
          onDeleted={() => router.push("/portal/donations")}
        />
      </section>
    );
  return (
    <section className="stack">
      <PageHeading
        icon="items"
        title={<> {initial ? "Edit your donation" : "Offer a donation"} </>}
      >
        <p>
          Share usable resources with your community.
        </p>
      </PageHeading>
      <Link href="/portal/donations">Back to your donations</Link>
      <Notice>
        Customer plate leftovers, spoiled or recalled food, unknown storage
        history, medicine and unsafe items cannot be offered. Publication and
        eligibility are checked by the service.
      </Notice>
      {initial && (
        <>
          <Notice>
            Editing replaces the complete draft and may require a fresh review.
            Reconfirm the acting organization and approved pickup point.
          </Notice>
          <DonationPhotos
            listing={draftPhotosState ?? initial}
            reload={() => void reloadDraft(initial.id)}
          />
        </>
      )}
      {!initial && recurrenceReference && (
        <Notice>
          This is a fresh donation for a recurring commitment. Enter current
          quantity, pickup times and handling information; no previous batch’s
          safety approval is copied.
        </Notice>
      )}
      {template && (
        <Notice>
          The reusable fields below come from your saved template. Enter fresh
          operational details; you can edit other fields after saving the new
          draft.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {Object.keys(fields).length > 0 && (
        <ul className="rescue-muted-list" aria-label="Details to correct">
          {Object.entries(fields).map(([field, messages]) => (
            <li key={field}>
              {label(field)}: {messages.join(" ")}
            </li>
          ))}
        </ul>
      )}
      <form ref={formElement} className="stack" onSubmit={validate}>
        <fieldset
          className="rescue-form-section stack"
          disabled={busy || Boolean(review)}
        >
          <legend>Resource details</legend>
          <div className="form-grid">
            <Field label="Resource type">
              <select
                value={kind}
                disabled={Boolean(template)}
                onChange={(event) => {
                  const nextKind = event.target.value as "FOOD" | "ITEM";
                  setKind(nextKind);
                  setCategory(initial?.kind === nextKind ? initial.category : nextKind === "FOOD" ? "PACKAGED_FOOD" : "HOUSEHOLD");
                }}
              >
                <option value="ITEM">Non-food item</option>
                <option value="FOOD">Food</option>
              </select>
            </Field>
            <Field label="Offer for">
              <select
                name="organizationId"
                disabled={Boolean(template)}
                defaultValue={
                  initial
                    ? (initial.editDetails?.organizationId ?? "")
                    : template
                      ? (template.organizationId ?? "")
                      : activeOrganizationId
                }
              >
                <option value="">Myself</option>
                {session?.memberships
                  .filter((member) => member.state === "ACTIVE")
                  .map((member) => (
                    <option
                      key={member.organizationId}
                      value={member.organizationId}
                    >
                      {member.organizationId === activeOrganizationId
                        ? "Active organization"
                        : `Organization ${member.organizationId.slice(0, 8)}`}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
          <Field label="Title" error={fieldError("title")}>
            <input
              name="title"
              readOnly={Boolean(template)}
              minLength={3}
              maxLength={160}
              defaultValue={initial?.title ?? template?.template.title}
              required
              placeholder="What are you sharing?"
            />
          </Field>
          <Field
            label="Description"
            error={fieldError("description")}
            hint="Describe the resource, not the people who might receive it. Leave out private contact details."
          >
            <textarea
              name="description"
              readOnly={Boolean(template)}
              minLength={3}
              maxLength={3000}
              defaultValue={
                initial?.description ?? template?.template.description
              }
              required
            />
          </Field>
          <div className="form-grid">
            <Field label="Category" error={fieldError("category")}>
              <select
                name="category"
                disabled={Boolean(template)}
                key={kind}
                value={category}
                onChange={(event) => setCategory(event.target.value as typeof category)}
              >
                {(kind === "FOOD" ? foodCategories : itemCategories).map(
                  (value) => (
                    <option key={value} value={value}>
                      {label(value)}
                    </option>
                  ),
                )}
              </select>
            </Field>
            <Field label="Unit">
              <select
                value={unit}
                disabled={Boolean(template)}
                onChange={(event) => setUnit(event.target.value as typeof unit)}
              >
                {units.map((value) => (
                  <option key={value} value={value}>
                    {label(value)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Quantity"
              error={fieldError("quantity")}
              hint={
                ["KG", "L"].includes(unit)
                  ? "Up to three decimal places."
                  : "Use a whole number for counted units."
              }
            >
              <input
                name="quantity"
                type="number"
                min={["KG", "L"].includes(unit) ? 0.001 : 1}
                max={1_000_000}
                step={["KG", "L"].includes(unit) ? 0.001 : 1}
                defaultValue={initial?.offeredQuantity}
                required
              />
            </Field>
            {kind === "ITEM" && (
              <Field label="Condition">
                <select
                  name="condition"
                  disabled={Boolean(template)}
                  value={condition}
                  onChange={(event) => setCondition(event.target.value as typeof condition)}
                >
                  <option value="NEW">New</option>
                  <option value="GOOD">Good</option>
                  <option value="FAIR">Fair, usable condition</option>
                </select>
              </Field>
            )}
          </div>
        </fieldset>
        {kind === "FOOD" && (
          <fieldset
            className="rescue-form-section stack"
            disabled={busy || Boolean(review)}
          >
            <legend>Food source and handling</legend>
            <Field label="Food source">
              <select
                value={source}
                onChange={(event) =>
                  setSource(event.target.value as typeof source)
                }
              >
                {DonorClassSchema.options.map((value) => (
                  <option
                    key={value}
                    value={value}
                    disabled={
                      value === "HOUSEHOLD_PREPARED" && !session?.demoMode
                    }
                  >
                    {label(value)}
                    {value === "HOUSEHOLD_PREPARED"
                      ? " (restricted)"
                      : ""}
                  </option>
                ))}
              </select>
            </Field>
            {source === "HOUSEHOLD_PREPARED" && (
              <Notice>
                Home-prepared food operations are disabled pending validated safety
                procedures and permissions.
              </Notice>
            )}
            <Field label="Ingredients" error={fieldError("food.ingredients")}>
              <textarea
                name="ingredients"
                required
                minLength={1}
                maxLength={2000}
                defaultValue={initial?.food?.ingredients}
              />
            </Field>
            <Field
              label="Allergens"
              error={fieldError("food.allergens")}
              hint="Use the actual known allergen information. Do not guess."
            >
              <textarea
                name="allergens"
                required
                minLength={1}
                maxLength={1000}
                defaultValue={initial?.food?.allergens}
              />
            </Field>
            <div className="form-grid">
              <Field label="Prepared or packaged at">
                <input
                  name="preparedAt"
                  type="datetime-local"
                  defaultValue={localDate(initial?.food?.preparedAt)}
                  required
                />
              </Field>
              <Field label="Declared best before">
                <input
                  name="bestBefore"
                  type="datetime-local"
                  defaultValue={localDate(initial?.food?.bestBefore)}
                  required
                />
              </Field>
              <Field label="Storage method">
                <select
                  name="storage"
                  defaultValue={initial?.food?.storage ?? "AMBIENT"}
                >
                  <option value="AMBIENT">Ambient</option>
                  <option value="CHILLED">Chilled</option>
                  <option value="HOT">Hot held</option>
                </select>
              </Field>
              <Field label="Declared temperature (°C)">
                <input
                  name="temperature"
                  type="number"
                  min={-30}
                  max={100}
                  step="any"
                  required
                  defaultValue={initial?.food?.temperatureCelsius}
                />
              </Field>
            </div>
            <Field
              label="Storage and handling history"
              error={fieldError("food.storageHistory")}
            >
              <textarea
                name="storageHistory"
                required
                minLength={3}
                maxLength={2000}
                defaultValue={initial?.food?.storageHistory}
              />
            </Field>
            <label className="rescue-check">
              <input type="checkbox" name="historyKnown" required />I know and
              have described the complete storage and handling history for this
              batch.
            </label>
            <label className="rescue-check">
              <input type="checkbox" name="sealed" required />
              The food has intact, appropriate packaging and has not been
              exposed to customer consumption.
            </label>
            <label className="rescue-check">
              <input type="checkbox" name="contaminationFree" required />I am
              not offering spoiled, contaminated, recalled or customer-returned
              food.
            </label>
            <Notice>
              A declared best-before time does not set the final collection
              cutoff. The service applies the configured policy and may reject
              this offer.
            </Notice>
          </fieldset>
        )}
        <fieldset
          className="rescue-form-section stack"
          disabled={busy || Boolean(review)}
        >
          <legend>Pickup and public area</legend>
          <Field
            label="Neighborhood or town"
            error={fieldError("area")}
            hint="This is public. Do not enter a home address."
          >
            <input
              name="area"
              minLength={2}
              maxLength={120}
              required
              defaultValue={initial?.area}
            />
          </Field>
          <div className="form-grid">
            <Field
              label="Approximate latitude"
              error={fieldError("publicPin.latitude")}
              hint="Round to two decimal places; never use an exact home pin."
            >
              <input
                name="latitude"
                type="number"
                min={-90}
                max={90}
                step={0.01}
                required
                defaultValue={initial?.publicPin.latitude}
              />
            </Field>
            <Field
              label="Approximate longitude"
              error={fieldError("publicPin.longitude")}
            >
              <input
                name="longitude"
                type="number"
                min={-180}
                max={180}
                step={0.01}
                required
                defaultValue={initial?.publicPin.longitude}
              />
            </Field>
            <Field label="Pickup opens" error={fieldError("pickupWindow")}>
              <input
                name="pickupStart"
                type="datetime-local"
                defaultValue={localDate(initial?.pickupWindow.start)}
                required
              />
            </Field>
            <Field label="Pickup closes">
              <input
                name="pickupEnd"
                type="datetime-local"
                defaultValue={localDate(initial?.pickupWindow.end)}
                required
              />
            </Field>
          </div>
          {eligiblePickupPoints.length > 0 && (
            <Field label="Choose a pickup point">
              <select
                value={eligiblePickupPoints.some((point) => point.id === pickupPointId) ? pickupPointId : ""}
                onChange={(event) => setPickupPointId(event.target.value)}
              >
                <option value="">Choose a public pickup point…</option>
                {eligiblePickupPoints.map((point) => (
                  <option key={point.id} value={point.id}>
                    {point.name} — {point.area}{point.foodAllowed ? " (food & items)" : " (items only)"}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field
            label="Approved pickup point"
            error={fieldError("pickupPointId")}
            hint={
              pointsError || (eligiblePickupPoints.length > 0
                ? "Choose a suggested public pickup point or enter another approved reference. Suggestions show up to 100 points; private home pickup is not offered."
                : pointsLoaded
                  ? "No matching suggestions on this page. Browse approved points or enter an approved reference for this resource type."
                  : "Loading approved pickup point suggestions…")
            }
          >
              <input
                name="pickupPointId"
                list={pointsId}
                value={pickupPointId}
                onChange={(event) => setPickupPointId(event.target.value)}
                required
                pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
                placeholder="Approved point reference"
              />
          </Field>
          <datalist id={pointsId}>
            {eligiblePickupPoints.map(point => <option key={point.id} value={point.id}>{point.name} — {point.area}{point.foodAllowed ? " (food & items)" : " (items only)"}</option>)}
          </datalist>
          <Link href="/portal/pickup-points" target="_blank" rel="noreferrer">
            Browse approved pickup points in a new tab
          </Link>
        </fieldset>
        <fieldset
          className="rescue-form-section stack"
          disabled={busy || Boolean(review)}
        >
          <legend>Resource photos (optional)</legend>
          <p className="muted">
            Add up to three still JPEG, PNG or WebP photos (up to 4 MiB each).
            Photos are uploaded automatically when you save this donation.
            Location metadata is removed.
          </p>
          {maxSelectablePhotos > 0 ? (
            <Field label="Select photos">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={busy || queuedPhotos.length >= maxSelectablePhotos}
                onChange={(event) => {
                  addQueuedPhotos(event.target.files);
                  event.currentTarget.value = "";
                }}
              />
            </Field>
          ) : (
            <p className="muted">
              This draft already has the maximum of three photos.
            </p>
          )}
          {photoError && <Notice tone="error">{photoError}</Notice>}
          {queuedPhotos.length > 0 && (
            <div className="card-grid">
              {queuedPhotos.map((entry) => (
                <figure className="stack" key={entry.key}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={entry.preview}
                    alt={`Selected photo preview: ${entry.file.name}`}
                    style={{
                      maxWidth: "100%",
                      height: "auto",
                      borderRadius: "0.5rem",
                    }}
                  />
                  <figcaption className="muted">{entry.file.name}</figcaption>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => removeQueuedPhoto(entry.key)}
                  >
                    Remove selected photo
                  </Button>
                </figure>
              ))}
            </div>
          )}
        </fieldset>
        {!review && (
          <Button type="submit" disabled={busy}>
            Review donation
          </Button>
        )}
        {review && (
          <section
            className="panel stack rescue-review"
            aria-labelledby="review-title"
          >
            <h2 id="review-title">Review before saving</h2>
            <p>{review.title}</p>
            <p>{review.description}</p>
            <dl className="rescue-facts">
              <div>
                <dt>Resource</dt>
                <dd>{label(review.category)}</dd>
              </div>
              <div>
                <dt>Quantity</dt>
                <dd>
                  {review.quantity} {label(review.unit)}
                </dd>
              </div>
              <div>
                <dt>Area</dt>
                <dd>{review.area}</dd>
              </div>
              <div>
                <dt>Pickup closes</dt>
                <dd>{dateLabel(review.pickupWindow.end)}</dd>
              </div>
              {review.food && (
                <>
                  <div>
                    <dt>Allergens</dt>
                    <dd>{review.food.allergens}</dd>
                  </div>
                  <div>
                    <dt>Source</dt>
                    <dd>{label(review.food.source)}</dd>
                  </div>
                </>
              )}
              <div>
                <dt>Selected photos</dt>
                <dd>
                  {queuedPhotos.length
                    ? `${queuedPhotos.length} photo${queuedPhotos.length === 1 ? "" : "s"} queued for upload`
                    : existingPhotoCount
                      ? `${existingPhotoCount} already attached`
                      : "None selected (you can add photos after saving)"}
                </dd>
              </div>
            </dl>
            <p>
              Saving sends these details to the service. Publication and food
              review are separate actions.
            </p>
            <div className="actions">
              <Button disabled={busy} onClick={() => void save()}>
                {busy
                  ? photoUploading
                    ? "Uploading photos…"
                    : "Saving…"
                  : initial
                    ? "Save replacement draft"
                    : "Save donation"}
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => setReview(null)}
              >
                Edit details
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => router.push("/portal/donations")}
              >
                Cancel
              </Button>
            </div>
          </section>
        )}
      </form>
      {!review && !busy && !template && (
        <details className="panel stack">
          <summary>Optional help writing a description</summary>
          <AiListingAssistant
            key={`${kind}:${category}:${unit}:${condition}`}
            facts={{ category, unit, ...(kind === "ITEM" ? { condition } : {}) }}
            onSuggestion={({ description }) => {
              const input =
                formElement.current?.elements.namedItem("description");
              if (input instanceof HTMLTextAreaElement) {
                input.value = description;
                setAssistantNotice(
                  "Your reviewed description has been added. Check the resource details before reviewing the donation.",
                );
              }
            }}
          />
          {assistantNotice && <Notice>{assistantNotice}</Notice>}
        </details>
      )}
    </section>
  );
}

export function DonationLifecycle({
  item,
  onChange,
  onDeleted,
}: {
  item: DonationDTO;
  onChange?: (item: DonationDTO) => void;
  onDeleted?: () => void;
}) {
  const { session } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const allowed = ["SUBMIT", "PUBLISH", "CANCEL", "REJECT"].filter((action) =>
    item.eligibleActions.includes(action),
  );
  const canDelete = item.eligibleActions.includes("DELETE");
  const owner = item.eligibleActions.some((action) =>
    ["EDIT", "SUBMIT", "PUBLISH", "CANCEL", "DELETE"].includes(action),
  );
  const canReview =
    session?.capabilities.includes("FOOD_REVIEW") &&
    item.status === "PENDING_REVIEW" &&
    !owner;
  async function action(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const action = String(form.get("action"));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = action.startsWith("REVIEW_")
        ? await rescueApi.reviewFood(item.id, {
            decision: action === "REVIEW_APPROVE" ? "APPROVE" : "REJECT",
            reason: String(form.get("reason")),
          })
        : await rescueApi.donationAction(item.id, {
            action: action as "SUBMIT" | "PUBLISH" | "CANCEL" | "REJECT",
            reason: String(form.get("reason")),
          });
      formElement.reset();
      onChange?.(result.data);
      setNotice(`The service returned status: ${label(result.data.status)}.`);
    } catch (error) {
      setError(serviceError(error));
      if (
        error instanceof ApiRequestError &&
        [409, 410].includes(error.status)
      ) {
        try {
          const latest = await rescueApi.getDonation(item.id);
          onChange?.(latest.data);
        } catch {
          /* Original request error remains visible. */
        }
      }
    } finally {
      setBusy(false);
    }
  }
  async function removeListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const reason = String(form.get("reason") ?? "").trim();
    if (reason.length < 3) {
      setError("Enter a short reason before deleting this listing.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await rescueApi.deleteDonation(item.id, { reason });
      setNotice("Listing deleted.");
      onDeleted?.();
    } catch (cause) {
      setError(serviceError(cause));
    } finally {
      setBusy(false);
    }
  }
  if (!allowed.length && !canReview && !canDelete) return null;
  return (
    <section className="panel stack">
      <h2>Manage donation</h2>
      <Status>{label(item.status)}</Status>
      {error && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      {(allowed.length > 0 || canReview) && (
        <form
          key={`${item.id}-${item.status}-${allowed.join(",")}`}
          className="stack"
          onSubmit={action}
        >
          <Field label="Available action">
            <select name="action">
              {allowed.map((action) => (
                <option key={action} value={action}>
                  {action === "CANCEL" ? "Cancel / hide listing" : label(action)}
                </option>
              ))}
              {canReview && (
                <>
                  <option value="REVIEW_APPROVE">Approve food review</option>
                  <option value="REVIEW_REJECT">Reject food review</option>
                </>
              )}
            </select>
          </Field>
          <Field label="Reason">
            <textarea name="reason" required minLength={3} maxLength={1000} />
          </Field>
          <Notice>
            Only actions permitted by the service are applied. Review approval
            does not guarantee food safety.
          </Notice>
          <Button type="submit" disabled={busy}>
            {busy ? "Updating…" : "Apply action"}
          </Button>
        </form>
      )}
      {canDelete && (
        <form className="stack" onSubmit={removeListing}>
          <h3>Delete listing</h3>
          <p className="muted">
            Permanently deletes this listing and its attached photos because it
            has no claims, contributions or safety incidents.
          </p>
          <Field label="Deletion reason">
            <textarea name="reason" required minLength={3} maxLength={1000} />
          </Field>
          <Button type="submit" variant="danger" disabled={busy}>
            {busy ? "Deleting…" : "Delete listing"}
          </Button>
        </form>
      )}
    </section>
  );
}
