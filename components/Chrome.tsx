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
      <div className="col">
        <span className="label">Credits</span>
        <span>“Ruined Chapel” by vinish.dev, CC BY 4.0</span>
        <span>
          “Simple grass chunks” by{" "}
          <a
            href="https://sketchfab.com/3d-models/simple-grass-chunks-eb4f6dc9d4e3455ea3435385faf58b60"
            target="_blank"
            rel="noreferrer"
          >
            3dhdscan
          </a>
          , CC Attribution
        </span>
        <span>“Tileable Stylized Wooden Floor Texture” by JennyB, CC Attribution</span>
        <span>“Historic Pillar” by PionX, CC Attribution</span>
        <span>“Metal hanging lantern” by Qwert Models, CC Attribution</span>
        <span>“Low-Poly Clouds pack” by Mahdi.G, CC Attribution</span>
        <span>“Free Rock Assets Pack” by JonhGillessen, CC Attribution</span>
        <span>“Low Poly Airliner” by Mauro3D, CC Attribution</span>
        <span>“Sakura Tree 01” by Jogoss, CC BY 4.0</span>
        <span>“Birds” by Zacxophone, Sketchfab Standard</span>
        <span>“Wooden Park Bench” by TheMadraver, CC Attribution</span>
        <span>“Slate Stepping Stones” by Oyugi Mark, CC BY 4.0</span>
        <span>Cherry tree &amp; HDRI, CC0</span>
      </div>
      <div className="copy">© 2026 Aiman Uddin Siam. Built in Bangladesh.</div>
    </footer>
  );
}
