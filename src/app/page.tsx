import Image from "next/image";
import Link from "next/link";
import { ProductIcon, type ProductIconName } from "@/components/product-icon";
import { Participation, RescueJourney } from "@/features/home/participation";
import photo from "../../public/images/community-handover.png";
import styles from "@/features/home/home.module.css";

const resources: {
  icon: ProductIconName;
  title: string;
  detail: string;
  href: string;
}[] = [
  {
    icon: "food",
    title: "Rescue surplus food",
    detail: "Produce, packaged food & eligible prepared food",
    href: "/explore?kind=FOOD",
  },
  {
    icon: "items",
    title: "Give useful items a next home",
    detail: "Books, clothing, furniture & equipment",
    href: "/explore?kind=ITEM",
  },
  {
    icon: "volunteer",
    title: "Help with the handover",
    detail: "Availability, pickup & delivery",
    href: "/portal/tasks",
  },
];

export default function Home() {
  return (
    <div className={styles.home}>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heroCopy}>
          <p className={styles.context}>
            <span aria-hidden="true" />
            Food rescue. Resource sharing. Community action.
          </p>
          <h1 id="home-title">
            Surplus shouldn’t
            <br />
            mean waste.
          </h1>
          <p className={styles.heroDescription}>
            Your extra food, books or equipment could meet a need nearby. Orpon
            connects donors, community organizations and volunteers to make the
            handover happen.
          </p>
          <div className={styles.heroActions}>
            <Link href="/portal/donations/new" className="button">
              Share your surplus
              <ProductIcon name="arrow" size={18} />
            </Link>
            <Link href="/explore" className="button secondary">
              Find resources
            </Link>
          </div>
          <a className={styles.howLink} href="#how-it-works">
            See how a rescue comes together
            <ProductIcon name="arrow" size={17} />
          </a>
        </div>
        <figure className={styles.heroFigure}>
          <div className={styles.heroImage}>
            <Image
              src={photo}
              alt="Illustrative scene of two community volunteers handing over a crate of whole produce and pantry staples"
              fill
              sizes="(max-width: 800px) 100vw, 50vw"
              loading="eager"
              placeholder="blur"
            />
            <div className={styles.photoNote}>
              <ProductIcon name="partners" size={22} />
              <p>
                Good resources.
                <br />
                <strong>A shared responsibility.</strong>
              </p>
            </div>
          </div>
          <figcaption>
            Illustrative scene generated with AI. No real distribution pictured.
          </figcaption>
        </figure>
      </section>
      <nav className={styles.resourceStrip} aria-label="Ways to share and help">
        {resources.map((item) => (
          <Link key={item.title} href={item.href}>
            <span className={styles.resourceIcon}>
              <ProductIcon name={item.icon} size={27} />
            </span>
            <span>
              <strong>{item.title}</strong>
              <span>{item.detail}</span>
            </span>
            <ProductIcon name="arrow" size={18} />
          </Link>
        ))}
      </nav>
      <Participation />
      <RescueJourney />
      <section
        className={styles.partnership}
        aria-labelledby="partnership-title"
      >
        <div>
          <p className={styles.context}>Built for cross-sector cooperation</p>
          <h2 id="partnership-title">
            Build the partnership
            <br />
            behind the next rescue.
          </h2>
          <p className={styles.partnershipDescription}>
            A food business brings resources. A community organization knows the
            need. A volunteer helps close the distance. Orpon gives them a
            shared place to agree, coordinate and follow through.
          </p>
          <div className={styles.heroActions}>
            <Link className="button" href="/partners">
              Find partner organizations
              <ProductIcon name="arrow" size={18} />
            </Link>
            <Link href="/campaigns" className="text-link">
              Explore campaigns
            </Link>
          </div>
        </div>
        <div className={styles.partnershipBoard}>
          <div>
            <span>
              <ProductIcon name="partners" />
            </span>
            <div>
              <h3>Agree on a shared purpose</h3>
              <p>Formal requests, mutual consent and clear responsibilities.</p>
            </div>
          </div>
          <div>
            <span>
              <ProductIcon name="items" />
            </span>
            <div>
              <h3>Contribute to one campaign</h3>
              <p>
                Combine food, useful items and in-kind support toward typed
                resource targets.
              </p>
            </div>
          </div>
          <div>
            <span>
              <ProductIcon name="check" />
            </span>
            <div>
              <h3>See what was delivered</h3>
              <p>
                Confirmed handovers count. Promises and completed outcomes stay
                separate.
              </p>
            </div>
          </div>
          <Link href="/impact">
            Explore how impact is recorded
            <ProductIcon name="arrow" size={18} />
          </Link>
        </div>
      </section>
      <section className={styles.join} aria-labelledby="join-title">
        <div>
          <h2 id="join-title">
            Something to share.
            <br />
            Someone to work with.
          </h2>
          <p>Bring your resources, your organization or your time.</p>
        </div>
        <div>
          <Link className="button" href="/register">
            Join the community
            <ProductIcon name="arrow" size={18} />
          </Link>
          <p>Built around SDG 17, target 17.17.</p>
        </div>
      </section>
    </div>
  );
}
