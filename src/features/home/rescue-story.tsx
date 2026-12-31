"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ProductIcon } from "@/components/product-icon";
import { RescueScene } from "./rescue-scene";
import styles from "./story.module.css";

const journey = [
  {
    title: "A food business has surplus.",
    actor: "The offer",
    text: "The market is closing. Good produce is still on the counter. A business makes it visible, with a clear quantity, collection window and pickup area.",
    details: [
      "Quantity and collection window are explicit",
      "Food follows source-specific review requirements",
    ],
    href: "/portal/donations/new",
    action: "See the donation flow",
  },
  {
    title: "A community partner can use it.",
    actor: "The connection",
    text: "Across the neighborhood, a community partner has a need. They request what they can receive. The donor reviews the request and both sides agree on the handover.",
    details: [
      "A request becomes a reservation after approval",
      "Partial quantities can meet more than one need",
    ],
    href: "/needs",
    action: "Explore community needs",
  },
  {
    title: "Someone closes the distance.",
    actor: "The movement",
    text: "A resource still needs a way to get there. The recipient collects it, or an eligible volunteer helps. Pickup checks and a one-time handover PIN keep responsibility clear.",
    details: [
      "Pickup and delivery have separate, visible stages",
      "A one-time PIN or QR supports the handover",
    ],
    href: "/portal/tasks",
    action: "View pickup & delivery",
  },
  {
    title: "Delivery becomes a shared outcome.",
    actor: "The follow-through",
    text: "The receiving partner confirms it arrived. An offer becomes a completed handover, and a shared campaign records what was actually delivered.",
    details: [
      "Pledges stay separate from confirmed delivery",
      "Each resource retains its own quantity and unit",
    ],
    href: "/impact",
    action: "Understand shared impact",
  },
];

export function RescueJourney() {
  const [selected, setSelected] = useState(0);
  const panelId = useId();
  const chapters = useRef<(HTMLElement | null)[]>([]);
  const manualSelection = useRef(false);
  const manualTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (manualSelection.current) return;
      const nodes = chapters.current.filter(
        (node): node is HTMLElement => !!node,
      );
      if (!nodes.length) return;
      const target =
        window.innerHeight * (window.innerWidth <= 800 ? 0.75 : 0.55);
      if (
        nodes[0].getBoundingClientRect().top > target ||
        nodes[nodes.length - 1].getBoundingClientRect().bottom < target
      )
        return;
      let nearest = 0;
      let distance = Infinity;
      nodes.forEach((node, index) => {
        const rect = node.getBoundingClientRect();
        const candidate = Math.abs(rect.top + rect.height * 0.35 - target);
        if (candidate < distance) {
          distance = candidate;
          nearest = index;
        }
      });
      setSelected((previous) => (previous === nearest ? previous : nearest));
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(manualTimer.current);
    };
  }, []);
  function select(index: number) {
    manualSelection.current = true;
    window.clearTimeout(manualTimer.current);
    manualTimer.current = window.setTimeout(() => {
      manualSelection.current = false;
    }, 1100);
    setSelected(index);
    const node = chapters.current[index];
    if (node) {
      const offset = window.innerWidth <= 800 ? 350 : window.innerHeight * 0.3;
      window.scrollTo({
        top: window.scrollY + node.getBoundingClientRect().top - offset,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }
  return (
    <section
      className={styles.story}
      id="how-it-works"
      aria-labelledby="rescue-story-title"
    >
      <header className={styles.heading}>
        <p className={styles.kicker}>
          <span aria-hidden="true">✳</span>One resource. A few people. A better
          ending.
        </p>
        <h2 id="rescue-story-title">
          A donation is only
          <br />
          the beginning.
        </h2>
        <p>Follow a simple offer through the hands that make it happen.</p>
        <span>An illustrative rescue, not a live listing.</span>
      </header>
      <div className={styles.layout}>
        <div className={styles.visualColumn}>
          <div
            className={styles.visualInner}
            id={panelId}
            data-story-step={selected}
          >
            <RescueScene step={selected} />
            <div
              className={styles.controls}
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
                  type="button"
                  key={label}
                  aria-pressed={selected === index}
                  aria-controls={panelId}
                  onClick={() => select(index)}
                >
                  <span>{index + 1}</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className={styles.stepControls}>
              <button
                type="button"
                disabled={selected === 0}
                onClick={() => select(selected - 1)}
              >
                Previous step
              </button>
              <span>Step {selected + 1} of 4</span>
              <button
                type="button"
                disabled={selected === 3}
                onClick={() => select(selected + 1)}
              >
                Next step
                <ProductIcon name="arrow" size={16} />
              </button>
            </div>
          </div>
        </div>
        <div className={styles.chapters}>
          {journey.map((item, index) => (
            <article
              className={styles.chapter}
              key={item.title}
              ref={(node) => {
                chapters.current[index] = node;
              }}
              data-active={selected === index}
            >
              <p className={styles.chapterNumber}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                {item.actor}
              </p>
              <h3>{item.title}</h3>
              <p className={styles.chapterCopy}>{item.text}</p>
              <ul>
                {item.details.map((detail) => (
                  <li key={detail}>
                    <ProductIcon name="check" size={16} />
                    {detail}
                  </li>
                ))}
              </ul>
              <Link href={item.href}>
                {item.action}
                <ProductIcon name="arrow" size={17} />
              </Link>
            </article>
          ))}
        </div>
      </div>
      <div className={styles.safetyNote}>
        <ProductIcon name="shield" size={19} />
        <p>
          Good intentions need a careful process.{" "}
          <Link href="/safety">Read the safety & privacy approach.</Link>
        </p>
      </div>
    </section>
  );
}
