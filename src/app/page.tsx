import Link from "next/link";
import { SharingIllustration } from "@/components/sharing-illustration";

const startingPoints = [
  {
    href: "/portal/donations/new",
    title: "Share a resource",
    description:
      "Give surplus food and useful items a purpose in your community.",
    action: "Offer a donation",
    icon: "M4 8h16v12H4zM3 4h18v4H3zm9 0v16m-4-7h8",
  },
  {
    href: "/needs",
    title: "Find the right support",
    description:
      "Connect available resources with the needs of people around you.",
    action: "Browse community needs",
    icon: "M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  },
  {
    href: "/partners",
    title: "Build a partnership",
    description:
      "Bring your organization, your skills or your time to a shared goal.",
    action: "Meet the partners",
    icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M13 3.13a4 4 0 0 1 0 7.75M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  },
];
const steps = [
  {
    title: "Make an offer",
    text: "Share what is available, with a clear quantity and collection window.",
  },
  {
    title: "Find a match",
    text: "Request a resource or connect with a partner around a community need.",
  },
  {
    title: "Coordinate pickup",
    text: "Agree on collection and follow the required checks at handover.",
  },
  {
    title: "Confirm the outcome",
    text: "The receiver confirms delivery before it counts toward shared impact.",
  },
];

export default function Home() {
  return (
    <div className="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <p className="mission-line">
            <span aria-hidden="true">✳</span> A community built on sharing
          </p>
          <h1 id="home-title">
            Good things
            <br />
            go further
            <br />
            together.
          </h1>
          <p className="hero-description">
            Connect surplus food, useful items and willing hands with the
            communities that need them. Make every shared resource part of a
            lasting partnership.
          </p>
          <div className="actions hero-actions">
            <Link href="/explore" className="button">
              Explore resources
            </Link>
            <Link href="/portal/donations/new" className="button secondary">
              Share a resource
            </Link>
          </div>
          <p className="hero-footnote">
            For individuals, businesses and community organizations.
          </p>
        </div>
        <SharingIllustration />
      </section>
      <section className="starting-points" aria-labelledby="starting-title">
        <div className="section-introduction">
          <h2 id="starting-title">There’s a place for what you can give.</h2>
          <p className="muted">
            A useful item. A few hours. A new connection. Start where you are.
          </p>
        </div>
        <div className="starting-grid">
          {startingPoints.map((point) => (
            <article className="starting-point" key={point.href}>
              <span className="starting-icon" aria-hidden="true">
                <svg width="25" height="25" viewBox="0 0 24 24" fill="none">
                  <path
                    d={point.icon}
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <h3>{point.title}</h3>
              <p>{point.description}</p>
              <Link className="text-link" href={point.href}>
                {point.action}
              </Link>
            </article>
          ))}
        </div>
      </section>
      <section className="handover-story" aria-labelledby="handover-title">
        <div className="handover-introduction">
          <h2 id="handover-title">
            Good intentions.
            <br />
            Clear next steps.
          </h2>
          <p>
            From the first offer to the final handover, everyone has a part to
            play.
          </p>
          <Link href="/safety" className="text-link">
            Our safety approach
          </Link>
        </div>
        <ol className="handover-steps">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="step-number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="purpose-section" aria-labelledby="purpose-title">
        <div>
          <p className="mission-line">Partnerships for the goals · SDG 17.17</p>
          <h2 id="purpose-title">
            Stronger communities
            <br />
            begin with each other.
          </h2>
        </div>
        <div className="stack">
          <p>
            Orpon brings food businesses, community organizations, volunteers
            and neighbors into one shared space. Find common ground and turn it
            into action.
          </p>
          <div className="actions">
            <Link href="/register" className="button">
              Join the community
            </Link>
            <Link href="/campaigns" className="text-link">
              Discover campaigns
            </Link>
          </div>
          <p className="hero-footnote">
            Synthetic demonstration only. Real prepared-food operations require
            validated local policy and authorization.
          </p>
        </div>
      </section>
    </div>
  );
}
