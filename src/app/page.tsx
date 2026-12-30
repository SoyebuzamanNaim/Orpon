import Link from "next/link";

export default function Home() {
  return (
    <div className="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <p className="mission-line">A little surplus. A shared purpose.</p>
          <h1 id="home-title">
            Good things
            <br />
            go further
            <br />
            together.
          </h1>
          <p className="hero-description">
            Bring your organization, your time or your resources. Orpon helps
            communities build partnerships around what they can share.
          </p>
          <div className="actions">
            <Link href="/register" className="button">
              Join the community
            </Link>
            <Link href="/partners" className="text-link">
              Meet the partners
            </Link>
            <Link href="/explore" className="text-link">
              Explore resources
            </Link>
          </div>
          <p className="hero-footnote">
            Explore public resources, then sign in to share or request.
          </p>
        </div>
        <aside className="community-board" aria-label="How collaboration works">
          <div className="board-intro">
            <span className="board-symbol" aria-hidden="true">
              ✳
            </span>
            <p>
              More than a donation.
              <br />
              <strong>A connection that lasts.</strong>
            </p>
          </div>
          <ol className="journey">
            <li>
              <span className="journey-number">1</span>
              <div>
                <h2>Bring what you can</h2>
                <p>
                  Food businesses, community groups, volunteers and individuals
                  all have a place.
                </p>
              </div>
            </li>
            <li>
              <span className="journey-number">2</span>
              <div>
                <h2>Find common ground</h2>
                <p>
                  Make your service area and capabilities visible to potential
                  partners.
                </p>
              </div>
            </li>
            <li>
              <span className="journey-number">3</span>
              <div>
                <h2>Build toward shared action</h2>
                <p>
                  Coordinate resources and follow each request through approval,
                  pickup and independent confirmation.
                </p>
              </div>
            </li>
          </ol>
          <div className="board-note">
            Synthetic demonstration. Actions require the connected service and
            the appropriate permissions.
          </div>
        </aside>
      </section>
      <section className="purpose-section" aria-labelledby="purpose-title">
        <div>
          <p className="mission-line">Partnerships for the goals</p>
          <h2 id="purpose-title">
            Stronger communities
            <br />
            begin with each other.
          </h2>
        </div>
        <div className="stack">
          <p>
            Orpon brings cross-sector cooperation into one shared space. Its
            purpose is to connect surplus resources with community needs through
            accountable, lasting collaboration.
          </p>
          <p className="muted">
            This demonstration uses synthetic data. Real prepared-food
            operations require validated local policy and authorization.
          </p>
          <Link href="/safety" className="text-link">
            Read our safety approach
          </Link>
        </div>
      </section>
    </div>
  );
}
