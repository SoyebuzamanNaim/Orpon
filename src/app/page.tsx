import Image from "next/image";
import Link from "next/link";
import { ProductIcon, type ProductIconName } from "@/components/product-icon";
import { Participation, RescueJourney } from "@/features/home/participation";
import { HomeHero } from "@/features/home/hero";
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
    <div className={`home-experience ${styles.home}`}>
      <HomeHero />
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
      <RescueJourney />
      <Participation />
      <section
        className={styles.partnership}
        aria-labelledby="partnership-title"
      >
        <figure className={styles.partnershipFigure}>
          <div className={styles.partnershipImage}>
            <Image
              src={photo}
              alt="AI-generated illustrative scene of two community volunteers sharing a crate of produce"
              fill
              sizes="(max-width: 600px) 100vw, 45vw"
              placeholder="blur"
            />
          </div>
          <div className={styles.photoNote}>
            <ProductIcon name="partners" size={25} />
            <p>
              A shared purpose.
              <br />
              <strong>People who follow through.</strong>
            </p>
          </div>
          <figcaption>
            AI-generated illustration. No real distribution pictured.
          </figcaption>
        </figure>
        <div>
          <p className={styles.context}>
            <span aria-hidden="true">✳</span>Partnerships are how the good
            happens.
          </p>
          <h2 id="partnership-title">
            A local effort.
            <br />A shared responsibility.
          </h2>
          <p className={styles.partnershipDescription}>
            A donor has something to give. A community partner knows where it’s
            needed. A volunteer helps close the distance. Bring them into one
            agreement, and a single offer can become a lasting partnership.
          </p>
          <ul className={styles.partnershipRoles}>
            <li>
              <ProductIcon name="partners" size={19} />
              <span>
                <strong>Agree</strong> on the purpose and responsibilities
              </span>
            </li>
            <li>
              <ProductIcon name="items" size={19} />
              <span>
                <strong>Contribute</strong> toward a shared campaign
              </span>
            </li>
            <li>
              <ProductIcon name="check" size={19} />
              <span>
                <strong>Record</strong> what was independently confirmed
              </span>
            </li>
          </ul>
          <div className={styles.heroActions}>
            <Link className="button" href="/partners">
              Find partner organizations
              <ProductIcon name="arrow" size={17} />
            </Link>
            <Link href="/campaigns" className="text-link">
              Explore campaigns
            </Link>
          </div>
        </div>
      </section>
      <section className={styles.join} aria-labelledby="join-title">
        <span className={styles.joinMark} aria-hidden="true">
          ✳
        </span>
        <h2 id="join-title">
          The next good thing
          <br />
          starts with someone.
        </h2>
        <p>Bring what you can share. Find someone to work with.</p>
        <Link className="button" href="/register">
          Join the community
          <ProductIcon name="arrow" size={18} />
        </Link>
        <small>Partnerships for the goals. SDG 17, target 17.17.</small>
      </section>
    </div>
  );
}
