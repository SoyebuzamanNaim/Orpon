import Link from "next/link";
import { ProductIcon } from "@/components/product-icon";
import styles from "./hero.module.css";

export function HomeHero() {
  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.copy}>
        <p className={styles.introduction}>
          <span className={styles.smallMark} aria-hidden="true">
            ✳
          </span>
          A little surplus. A world of possibility.
        </p>
        <h1 id="home-title">
          Too useful
          <br />
          to go to waste.
        </h1>
        <p className={styles.description}>
          Surplus food. Books no longer opened. Equipment with more to give.
          Connect what you can share with the people who can put it to use.
        </p>
        <div className={styles.actions}>
          <Link className="button" href="/portal/donations/new">
            Share your surplus
            <ProductIcon name="arrow" size={18} />
          </Link>
          <Link className="button secondary" href="/explore">
            Find resources
          </Link>
        </div>
        <div className={styles.forPeople}>
          <span className={styles.peopleIcons} aria-hidden="true">
            <ProductIcon name="food" size={17} />
            <ProductIcon name="partners" size={17} />
            <ProductIcon name="volunteer" size={17} />
          </span>
          <p>
            Donors, community partners and volunteers.
            <br />
            <strong>One shared plan, all the way to handover.</strong>
          </p>
        </div>
      </div>
      <div
        className={styles.composition}
        role="img"
        aria-label="Illustrative connection: surplus produce offered by a donor, a community need, and an agreed pickup. This is not live inventory."
      >
        <div className={styles.orbit} aria-hidden="true" />
        <div className={styles.orbitInner} aria-hidden="true" />
        <svg
          className={styles.connection}
          viewBox="0 0 570 530"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M190 150C380 100 390 245 290 262S180 420 383 401"
            stroke="#9caf8e"
            strokeWidth="2"
            strokeDasharray="5 8"
          />
          <path
            className={styles.drawnConnection}
            d="M190 150C380 100 390 245 290 262S180 420 383 401"
            stroke="#37674c"
            strokeWidth="3"
            pathLength="1"
          />
        </svg>
        <article
          className={`${styles.previewCard} ${styles.offerCard}`}
          aria-hidden="true"
        >
          <div className={styles.cardTop}>
            <span className={styles.iconTile}>
              <ProductIcon name="food" size={22} />
            </span>
            <span>A resource to share</span>
            <span className={styles.cardDot} />
          </div>
          <h2>
            Good produce.
            <br />A second destination.
          </h2>
          <div className={styles.produce}>
            <svg viewBox="0 0 260 130" fill="none">
              <ellipse
                cx="132"
                cy="117"
                rx="91"
                ry="8"
                fill="#c6d3b5"
                opacity=".4"
              />
              <path
                d="M88 80C55 43 76 10 94 36c-7-33 29-34 30 4 17-32 45-10 19 22 35-6 40 21 4 31"
                fill="#6c9658"
              />
              <path
                d="m113 92-11-56m12 52 19-32"
                stroke="#bbcf93"
                strokeWidth="3"
              />
              <path
                d="M71 67c-24-12-35 14-19 29 16 15 38 1 40-11 2-10-10-24-21-18Z"
                fill="#df9c55"
              />
              <path
                d="M161 61c-28-11-41 15-27 36s49 17 52-6c3-19-9-35-25-30Z"
                fill="#d57e59"
              />
              <path
                d="m159 65 7-15m-5 9c-12-9-14-16-8-20 12 3 15 10 8 20"
                stroke="#648850"
                strokeWidth="3"
                fill="#648850"
              />
              <path d="m70 90 127-4-13 35H83Z" fill="#b1b991" />
              <path
                d="M86 95v19m20-20v20m21-21v21m21-21v21m21-22v21"
                stroke="#e9e6cb"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className={styles.cardMeta}>
            <ProductIcon name="need" size={14} />
            <span>Shared in your community</span>
            <span className={styles.kind}>Food</span>
          </div>
        </article>
        <div className={styles.connectorBadge} aria-hidden="true">
          <ProductIcon name="partners" size={29} />
          <span>
            A connection
            <br />
            <strong>worth making.</strong>
          </span>
        </div>
        <article
          className={`${styles.previewCard} ${styles.needCard}`}
          aria-hidden="true"
        >
          <div className={styles.cardTop}>
            <span className={`${styles.iconTile} ${styles.apricot}`}>
              <ProductIcon name="need" size={20} />
            </span>
            <span>A community need</span>
          </div>
          <h2>
            The right resource.
            <br />
            The right hands.
          </h2>
          <p>
            A partner who can receive it.
            <br />A purpose you can agree on.
          </p>
          <div className={styles.needFooter}>
            <span>
              <ProductIcon name="partners" size={15} />
              Community partner
            </span>
            <span className={styles.tinyArrow}>
              <ProductIcon name="arrow" size={16} />
            </span>
          </div>
        </article>
        <div className={styles.pickupCard} aria-hidden="true">
          <span className={styles.pickupIcon}>
            <ProductIcon name="volunteer" size={22} />
          </span>
          <span>
            <strong>And a way to get it there.</strong>
            <small>Pickup, handover & independent confirmation</small>
          </span>
        </div>
        <span className={styles.starOne} aria-hidden="true">
          ✳
        </span>
        <span className={styles.starTwo} aria-hidden="true">
          ✧
        </span>
        <p className={styles.exampleNote}>
          A rescue, illustrated. Not live availability.
        </p>
      </div>
      <a className={styles.scrollCue} href="#how-it-works">
        <span>Follow the connection</span>
        <ProductIcon name="arrow" size={19} />
      </a>
    </section>
  );
}
