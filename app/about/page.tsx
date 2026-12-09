import type { Metadata } from "next";
import { TopBar, SiteFooter } from "@/components/Chrome";
import { links } from "@/lib/data";

export const metadata: Metadata = {
  title: "About · Aiman Uddin Siam",
  description:
    "Web developer in Chattogram, Bangladesh. React and Next.js websites and web apps for businesses, shipped live and built to last.",
};

export default function About() {
  return (
    <main className="page-dark">
      <TopBar />
      <div className="page-inner">
        <div className="label" style={{ marginBottom: 20 }}>About</div>
        <div className="about-grid">
          <div>
            <h1>
              I build websites businesses can <span className="accent-it">rely on</span>
            </h1>
            <div className="bio" style={{ marginTop: 36 }}>
              <p>
                I&rsquo;m <strong>Aiman Uddin Siam</strong>, a web developer
                from Chattogram, Bangladesh. I build fast, modern websites and
                web apps with <strong>React and Next.js</strong> — the kind
                that load quickly on a phone, look hand-made rather than
                templated, and keep working after launch day.
              </p>
              <p>
                I trained through Programming Hero and completed a paid web
                developer internship at <strong>Growthly IT</strong> (August
                2025 – January 2026), shipping real client work with a remote
                team. Before development, I served in the{" "}
                <strong>Bangladesh Navy</strong> — which is where the
                discipline, punctuality and straight answers come from.
              </p>
              <p>
                My own products are live and public:{" "}
                <strong>CineOrbit</strong> for legal movie discovery,{" "}
                <strong>FreshHire</strong> for fresher-only jobs,{" "}
                <strong>Wavvy</strong> for music, and{" "}
                <strong>Falcon Warriors</strong> for eFootball tournaments.
                If I can build and run those, I can build yours.
              </p>
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 10 }}>
              <a className="pill" href={`mailto:${links.email}?subject=Website%20project`}>
                Email your brief
              </a>
              <a className="pill ghost" href={links.fiverr} target="_blank" rel="noreferrer">
                Hire me on Fiverr
              </a>
            </div>
          </div>
          <figure className="portrait">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/aiman-portrait.webp" alt="Aiman Uddin Siam" />
            <figcaption>Aiman Uddin Siam · Chattogram, Bangladesh</figcaption>
          </figure>
        </div>

        <div className="label" style={{ marginTop: 90 }}>What I build</div>
        <div className="build-grid" style={{ marginTop: 26 }}>
          <article className="build-card">
            <div className="num">01</div>
            <h3>Business websites</h3>
            <p>
              Landing pages and full business sites that explain what you do,
              load in a blink, and turn visitors into calls, bookings and
              orders.
            </p>
          </article>
          <article className="build-card">
            <div className="num">02</div>
            <h3>Full-stack web apps</h3>
            <p>
              Logins, dashboards, databases and payments — job boards, music
              platforms and tournament systems like the ones on my work page.
            </p>
          </article>
          <article className="build-card">
            <div className="num">03</div>
            <h3>3D &amp; interactive web</h3>
            <p>
              Scroll-driven 3D journeys and animated experiences with Three.js
              and GSAP, for brands that want to be remembered — like this site.
            </p>
          </article>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
