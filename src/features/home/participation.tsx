"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ProductIcon, type ProductIconName } from "@/components/product-icon";
import styles from "./home.module.css";

const roles = [
  {
    id: "donor",
    label: "I have surplus to share",
    icon: "items",
    title: "Give something useful its next purpose.",
    text: "A business with surplus produce. A household with books to pass on. Make a clear offer so the right people can respond.",
    steps: [
      "Describe the resource and available quantity",
      "Set a collection window and pickup area",
      "Review requests and coordinate the handover",
    ],
    href: "/portal/donations/new",
    action: "Create a donation",
    secondary: "/needs",
    secondaryAction: "See what communities need",
  },
  {
    id: "receiver",
    label: "We need resources",
    icon: "need",
    title: "Make the need visible. Find a way to meet it.",
    text: "Browse available resources or post what your community needs. Organizations can connect requests with their receiving capacity and campaigns.",
    steps: [
      "Find resources by type and neighborhood",
      "Request the quantity you can receive",
      "Confirm receipt after the handover",
    ],
    href: "/explore",
    action: "Explore resources",
    secondary: "/portal/needs/new",
    secondaryAction: "Post a community need",
  },
  {
    id: "volunteer",
    label: "I can help with delivery",
    icon: "volunteer",
    title: "Be the connection between an offer and a handover.",
    text: "Resources need more than a willing donor. Share your availability and help approved pickups reach the people expecting them.",
    steps: [
      "Apply for the volunteer role",
      "Set your availability and transport capacity",
      "Accept eligible tasks and follow pickup checks",
    ],
    href: "/portal/tasks",
    action: "Find pickup & delivery tasks",
    secondary: "/portal/verification",
    secondaryAction: "Apply to volunteer",
  },
] as const;

export function Participation() {
  const [selected, setSelected] = useState(0);
  const panelId = useId();
  const role = roles[selected];
  return (
    <section
      className={styles.participation}
      aria-labelledby="participation-title"
      id="get-involved"
    >
      <div className={styles.sectionHeading}>
        <h2 id="participation-title">What brings you to Orpon?</h2>
        <p>Start with what you have, what you need, or how you can help.</p>
      </div>
      <div
        className={styles.roleButtons}
        role="group"
        aria-label="Choose how to participate"
      >
        {roles.map((item, index) => (
          <button
            type="button"
            key={item.id}
            aria-pressed={index === selected}
            aria-controls={panelId}
            onClick={() => setSelected(index)}
          >
            <ProductIcon name={item.icon as ProductIconName} size={22} />
            {item.label}
          </button>
        ))}
      </div>
      <div className={styles.rolePanel} id={panelId}>
        <div className={styles.roleCopy}>
          <h3>{role.title}</h3>
          <p>{role.text}</p>
          <div className={styles.roleActions}>
            <Link className="button" href={role.href}>
              {role.action}
              <ProductIcon name="arrow" size={18} />
            </Link>
            <Link className="text-link" href={role.secondary}>
              {role.secondaryAction}
            </Link>
          </div>
        </div>
        <ol className={styles.roleSteps} aria-label="Your next steps">
          {role.steps.map((step, index) => (
            <li key={step}>
              <span aria-hidden="true">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const journey = [
  {
    title: "A food business has surplus.",
    actor: "The donor",
    icon: "food",
    text: "Instead of leaving a useful resource unseen, a business publishes what it can share, where it can be collected and when.",
    details: [
      "Quantity and collection window are explicit",
      "Food follows source-specific review requirements",
    ],
    href: "/portal/donations/new",
    action: "See the donation flow",
  },
  {
    title: "A community partner can use it.",
    actor: "The receiving partner",
    icon: "partners",
    text: "A community organization finds a suitable offer, requests a quantity it can receive and agrees with the donor before stock is reserved.",
    details: [
      "A request becomes a reservation after approval",
      "Partial quantities can meet more than one need",
    ],
    href: "/needs",
    action: "Explore community needs",
  },
  {
    title: "Someone closes the distance.",
    actor: "The pickup team",
    icon: "volunteer",
    text: "The recipient collects the resource or an eligible volunteer takes the task. The handover stays tied to the people responsible for it.",
    details: [
      "Pickup and delivery have separate, visible stages",
      "A one-time PIN or QR supports the handover",
    ],
    href: "/portal/tasks",
    action: "View pickup & delivery",
  },
  {
    title: "Delivery becomes a shared outcome.",
    actor: "The receiving partner",
    icon: "check",
    text: "The receiver confirms the resource arrived. Only then can the handover contribute to confirmed campaign progress and shared impact.",
    details: [
      "Pledges stay separate from confirmed delivery",
      "Each resource retains its own quantity and unit",
    ],
    href: "/impact",
    action: "Understand shared impact",
  },
] as const;

export function RescueJourney() {
  const [selected, setSelected] = useState(0);
  const panelId = useId();
  const current = journey[selected];
  return (
    <section
      className={styles.journeySection}
      id="how-it-works"
      aria-labelledby="rescue-story-title"
    >
      <div className={styles.journeyHeading}>
        <h2 id="rescue-story-title">
          A donation is only
          <br />
          the beginning.
        </h2>
        <div>
          <p>
            Orpon connects the offer, the need and the people who make the
            handover happen.
          </p>
          <span>An illustrative rescue, not a live listing.</span>
        </div>
      </div>
      <div
        className={styles.journeyButtons}
        role="group"
        aria-label="Explore a resource rescue"
      >
        {[
          "Offer surplus",
          "Agree a match",
          "Coordinate pickup",
          "Confirm delivery",
        ].map((label, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={index === selected}
            aria-controls={panelId}
            onClick={() => setSelected(index)}
          >
            <span>{index + 1}</span>
            {label}
          </button>
        ))}
      </div>
      <div className={styles.journeyPanel} id={panelId}>
        <div className={styles.journeyActor}>
          <span className={styles.actorIcon}>
            <ProductIcon name={current.icon as ProductIconName} size={42} />
          </span>
          <p>{current.actor}</p>
          <span>
            Step {selected + 1} of {journey.length}
          </span>
        </div>
        <div className={styles.journeyCopy}>
          <h3>{current.title}</h3>
          <p>{current.text}</p>
          <ul>
            {current.details.map((detail) => (
              <li key={detail}>
                <ProductIcon name="check" size={17} />
                {detail}
              </li>
            ))}
          </ul>
          <Link href={current.href} className="text-link">
            {current.action}
            <ProductIcon name="arrow" size={18} />
          </Link>
        </div>
      </div>
      <div className={styles.journeyFooter}>
        <Link href="/safety">
          <ProductIcon name="shield" size={18} />
          Read the safety & privacy approach
        </Link>
        <div>
          <button
            type="button"
            disabled={selected === 0}
            onClick={() => setSelected((value) => value - 1)}
          >
            Previous step
          </button>
          <button
            type="button"
            disabled={selected === journey.length - 1}
            onClick={() => setSelected((value) => value + 1)}
          >
            Next step
            <ProductIcon name="arrow" size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
