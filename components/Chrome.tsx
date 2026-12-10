"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { links } from "@/lib/data";

export function useDhakaClock() {
  const [time, setTime] = useState("--:--");
  useEffect(() => {
    const tick = () =>
      setTime(
        new Intl.DateTimeFormat("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "Asia/Dhaka",
        }).format(new Date())
      );
    tick();
    const id = setInterval(tick, 20000);
    return () => clearInterval(id);
  }, []);
  return time;
}

export function TopBar() {
  const time = useDhakaClock();
  return (
    <>
    <header className="topbar">
      <Link href="/" className="brand serif">
        Aiman Uddin Siam
      </Link>
      <div className="clock">Bangladesh · {time}</div>
      <nav>
        <Link href="/about">About</Link>
        <Link href="/work">Work</Link>
      </nav>
    </header>
    <a className="pill topbar-pill" href={`mailto:${links.email}`}>
      Get in touch
    </a>
    </>
  );
}

/* Credits marquee — same elegant ticker as the main-page finale,
   shared by the finale and the About/Work footer. */
export function CreditsMarquee() {
  return (
    <div className="credits">
      <div className="credits-head">
        <span className="credits-copy serif">© 2026 Aiman Uddin Siam</span>
        <span className="credits-built">Built in Bangladesh</span>
      </div>
      <div className="credits-marquee" aria-label="3D model credits">
        <div className="credits-track">
          {[0, 1].map((copy) => (
            <div className="credits-run" key={copy} aria-hidden={copy === 1}>
              {([
                ["The Palace", "Bearded Man — Agor_2012 (CC BY 4.0) · Low Poly Black Castle — Bl4ckGh0st (CC BY 4.0) · Slate Stepping Stones — Oyugi Mark (CC BY 4.0) · Street Lamp — kotelev · Wooden Park Bench — TheMadraver · Ambient sound synthesized in-browser"],
                ["Nature", "Sakura tree — TatianaDevos (CC BY-NC-ND 4.0) · Pine Tree — Wersaus33 · Coconut Palm — iGauravRajput · Generic grass — Aartee · Grass — Cosmic_dust · Simple grass chunks — 3dhdscan · Flower — alexerhart · Flowering Plant — yanix · Free Rock Assets Pack — JonhGillessen"],
                ["The Hall", "Wooden Floor Texture — JennyB · Metal hanging lantern — Qwert Models · Old table — EricKos · Mosswood chair — iGauravRajput · Victorian Bookshelf — Jonnie"],
                ["Sky & Flight", "Starry night sky — Aliaksandr.melas · moon — Waiz · Stylized clouds — lavakongen · Sky Pano - Barcelona Rooftops — MozillaHubs (CC BY-NC-SA 4.0) · Low Poly Airliner — Mauro3D · Birds — Zacxophone (Sketchfab Standard)"],
              ] as [string, string][]).map(([group, items]) => (
                <span className="credits-chunk" key={group}>
                  <span className="credits-group-label">{group}</span>
                  <span className="credits-items">{items}</span>
                  <span className="credits-diamond" aria-hidden="true" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="credits-note">
        3D models under CC Attribution unless noted · Poster images via TMDB, © respective owners;
        not endorsed or certified by TMDB
      </p>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="col">
        <span className="label">Pages</span>
        <Link href="/">Home</Link>
        <Link href="/about">About</Link>
        <Link href="/work">Work</Link>
      </div>
      <div className="col">
        <span className="label">Elsewhere</span>
        <a href={links.github} target="_blank" rel="noreferrer">GitHub</a>
        <a href={links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
        <a href={links.fiverr} target="_blank" rel="noreferrer">Fiverr</a>
        <a href={`mailto:${links.email}`}>{links.email}</a>
      </div>
      <div style={{ width: "100%" }}>
        <CreditsMarquee />
      </div>
    </footer>
  );
}
