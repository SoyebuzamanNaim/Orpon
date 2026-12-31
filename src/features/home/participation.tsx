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

export { RescueJourney } from "./rescue-story";
