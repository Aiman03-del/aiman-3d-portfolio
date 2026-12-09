"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import Scene from "./Scene";
import SafeBoundary from "./ErrorBoundary";
import { TopBar } from "./Chrome";
import { projects, seedStars, links, type StarEntry } from "@/lib/data";
import { scrollStore } from "@/lib/store";

const PHRASES = [
  "Planting the cherry trees",
  "Raising the old stone walls",
  "Polishing the poster wall",
  "Scattering the stars",
  "Warming up the engine",
  "Clear for take-off",
];

function Loader() {
  const { progress, active } = useProgress();
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const target = active ? progress : 100;
    const id = setInterval(() => {
      setShown((s) => {
        const next = s + Math.max(0.6, (target - s) * 0.18);
        return next >= target ? target : next;
      });
    }, 60);
    return () => clearInterval(id);
  }, [progress, active]);

  useEffect(() => {
    if (shown >= 100) {
      const id = setTimeout(() => {
        setDone(true);
        scrollStore.ready = true;
      }, 450);
      return () => clearTimeout(id);
    }
  }, [shown]);

  // Safety: never trap the visitor behind the loader.
  useEffect(() => {
    const id = setTimeout(() => {
      setDone(true);
      scrollStore.ready = true;
    }, 6500);
    return () => clearTimeout(id);
  }, []);

  const phrase = PHRASES[Math.min(PHRASES.length - 1, Math.floor(shown / 18))];
  return (
    <div className={`loader${done ? " done" : ""}`} aria-hidden={done}>
      <div className="name serif">Aiman Uddin Siam</div>
      <div className="phrase">{phrase}…</div>
      <div className="bar">
        <i style={{ width: `${shown}%` }} />
      </div>
      <div className="pct">{Math.floor(shown)}%</div>
    </div>
  );
}

function WorkCarousel({ interactive }: { interactive: boolean }) {
  const [index, setIndex] = useState(0);
  const project = projects[index];
  const go = (dir: number) =>
    setIndex((i) => (i + dir + projects.length) % projects.length);
  const host = project.url.replace("https://", "").replace(/\/$/, "");

  return (
    <>
      <div
        className="carousel"
        style={{ pointerEvents: interactive ? "auto" : "none" }}
      >
        <div className="browser-frame">
          <div className="browser-bar">
            <i />
            <i />
            <i />
            <span>{host}</span>
          </div>
          <div className="browser-body" style={{ background: project.surface }}>
            {project.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={project.image} alt={`${project.name} homepage`} loading="eager" decoding="async" />
            ) : (
              <div
                className="mock-site"
                style={{
                  color: "#f3ede2",
                  background: `radial-gradient(circle at 82% 18%, ${project.accent}cc, transparent 46%), linear-gradient(145deg, ${project.accent} 0%, ${project.surface} 72%)`,
                }}
              >
                <div className="mock-nav"><span>{project.name}</span><i /><i /><i /></div>
                <div className="mock-kind">{project.kind}</div>
                <div className="mock-name">{project.name}</div>
                <div className="mock-line" style={{ background: "#f6efdd" }} />
                <div className="mock-bars"><i /><i /><i /></div>
              </div>
            )}
          </div>
        </div>
        <article className="parchment" key={project.name}>
          <div className="count">
            {String(index + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
          </div>
          <h3>{project.name}</h3>
          <div className="kind">{project.kind}</div>
          <p>{project.description}</p>
          <div className="tags">
            {project.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <div className="links">
            <a href={project.url} target="_blank" rel="noreferrer">
              Visit live site ↗
            </a>
            <a href="/work">All work</a>
          </div>
        </article>
      </div>
      <div
        className="carousel-nav"
        style={{ pointerEvents: interactive ? "auto" : "none" }}
      >
        <button onClick={() => go(-1)} aria-label="Previous project">←</button>
        <div className="dots">
          {projects.map((p, i) => (
            <i key={p.name} className={i === index ? "on" : ""} />
          ))}
        </div>
        <button onClick={() => go(1)} aria-label="Next project">→</button>
      </div>
    </>
  );
}

function Guestbook({ interactive }: { interactive: boolean }) {
  const [stars, setStars] = useState<StarEntry[]>(seedStars);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("aiman-guestbook-stars");
      if (saved) setStars([...seedStars, ...JSON.parse(saved)]);
    } catch {
      /* localStorage unavailable — seed stars only */
    }
  }, []);

  const add = () => {
    if (!name.trim() || !title.trim()) return;
    const entry: StarEntry = {
      name: name.trim().slice(0, 24),
      title: title.trim().slice(0, 40),
      x: 8 + Math.random() * 84,
      y: 10 + Math.random() * 42,
      size: 5 + Math.random() * 3,
    };
    setStars((s) => [...s, entry]);
    try {
      const saved = JSON.parse(
        localStorage.getItem("aiman-guestbook-stars") || "[]"
      );
      localStorage.setItem(
        "aiman-guestbook-stars",
        JSON.stringify([...saved, entry])
      );
    } catch {
      /* ignore */
    }
    setName("");
    setTitle("");
  };

  return (
    <>
      <div className="star-field">
        {stars.map((s, i) => (
          <button
            key={`${s.name}-${i}`}
            className="guest-star"
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              pointerEvents: interactive ? "auto" : "none",
            }}
            aria-label={`${s.name}'s favourite: ${s.title}`}
          >
            <i
              style={{
                width: s.size * 2.4,
                height: s.size * 2.4,
                animationDelay: `${(i % 7) * 0.45}s`,
              }}
            />
            <span className="star-tip">
              <b>{s.name}</b> loves {s.title}
            </span>
          </button>
        ))}
      </div>
      <div className="label">Guestbook</div>
      <h2>
        Every golden star is someone&rsquo;s <span className="accent-it">favourite</span>
      </h2>
      <p className="lede">
        Tap a star to see whose it is. Add yours to the sky — it stays here
        for your next visit.
      </p>
      <form
        className="star-form"
        style={{ pointerEvents: interactive ? "auto" : "none" }}
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          aria-label="Your name"
          maxLength={24}
        />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Favourite film / series"
          aria-label="Favourite film or series"
          maxLength={40}
        />
        <button type="submit" className="pill">
          Add yours to the sky
        </button>
      </form>
    </>
  );
}

export default function Experience() {
  const root = useRef<HTMLDivElement>(null!);
  const [section, setSection] = useState("hero");
  const mobile = useMemo(
    () => typeof window !== "undefined" && window.innerWidth < 820,
    []
  );

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lenis: Lenis | null = null;
    if (!reduced) {
      lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (time: number) => lenis?.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      (root.current as unknown as { _raf: typeof raf })._raf = raf;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: ".journey",
          start: "top top",
          end: "bottom bottom",
          scrub: reduced ? true : 0.6,
          onUpdate: (self) => {
            scrollStore.progress = self.progress;
            const p = self.progress;
            const next =
              p < 0.09 ? "hero"
              : p < 0.24 ? "what"
              : p < 0.36 ? "hall"
              : p < 0.505 ? "work"
              : p < 0.64 ? "favourites"
              : p < 0.8 ? "stars"
              : p < 0.9 ? "next"
              : "finale";
            setSection((prev) => (prev === next ? prev : next));
          },
        },
      });

      const show = (sel: string, at: number, until: number) => {
        tl.fromTo(
          sel,
          { autoAlpha: 0, y: 46 },
          { autoAlpha: 1, y: 0, duration: 3.2 },
          at
        ).to(sel, { autoAlpha: 0, y: -40, duration: 3 }, until);
      };

      // hero starts visible, fades as the camera moves in
      tl.fromTo(
        ".ov-hero",
        { autoAlpha: 1, y: 0 },
        { autoAlpha: 0, y: -60, duration: 4, immediateRender: true },
        5
      );
      show(".ov-what", 10.5, 19.5);
      show(".ov-hall", 25.5, 33);
      show(".ov-work", 36.5, 47.5);
      show(".ov-favourites", 51.5, 59.5);
      show(".ov-stars", 65, 76.5);
      show(".ov-next", 81.5, 87);
      tl.fromTo(
        ".ov-finale",
        { autoAlpha: 0, y: 46 },
        { autoAlpha: 1, y: 0, duration: 3.4 },
        91.5
      );
      tl.fromTo(
        ".progress-rail i",
        { height: "0%" },
        { height: "100%", duration: 100 },
        0
      );
      // pad the timeline to exactly 100 units
      tl.to({}, { duration: 0.01 }, 99.99);
    }, root);

    return () => {
      ctx.revert();
      if (lenis) {
        const raf = (root.current as unknown as { _raf?: (t: number) => void })._raf;
        if (raf) gsap.ticker.remove(raf);
        lenis.destroy();
      }
      scrollStore.progress = 0;
    };
  }, []);

  return (
    <div ref={root}>
      <Loader />
      <TopBar />
      {/* If WebGL/the canvas itself fails, keep the page (text, links,
          scroll journey) alive over a calm sky gradient instead of
          crashing to an error screen. Scene groups have their own
          boundaries inside the canvas. */}
      <SafeBoundary
        label="canvas"
        fallback={<div className="canvas-wrap canvas-fallback" aria-hidden />}
      >
        <div className="canvas-wrap">
          <Canvas
            shadows
            dpr={[1, 1.5]}
            gl={{ antialias: true, powerPreference: mobile ? "default" : "high-performance" }}
            onCreated={({ gl }) => { gl.toneMappingExposure = 1.12; }}
            camera={{ fov: mobile ? 64 : 46, near: 0.1, far: 420, position: [0, 5.6, 27] }}
          >
            <Suspense fallback={null}>
              <Scene mobile={mobile} />
            </Suspense>
          </Canvas>
        </div>
      </SafeBoundary>
      <div className="progress-rail">
        <i />
      </div>

      <div className="journey" aria-label="Scroll journey through Aiman's portfolio" />

      {/* Hero */}
      <section className="overlay hero-overlay ov-hero">
        <h1 className="hero-name serif">Aiman Uddin Siam</h1>
        <p className="hero-tag">
          Web developer in Chattogram, Bangladesh — I build fast, modern
          websites for businesses.
        </p>
        <div className="scroll-cue">
          Scroll
          <i />
        </div>
      </section>

      {/* What I do */}
      <section className="overlay ov-what">
        <div className="label">What I do</div>
        <h2>
          I build the <span className="accent-it">websites</span> behind the
          businesses people <span className="accent-it">trust</span>
        </h2>
        <p className="lede">
          React and Next.js, from first sketch to a live site your customers
          can actually use — fast on a phone, honest in price, built to last.
        </p>
      </section>

      {/* Interior hall */}
      <section className="overlay ov-hall">
        <div className="label">Inside</div>
        <h2>
          Everything in here was built for <span className="accent-it">someone</span>
        </h2>
        <p className="lede">
          A movie platform for people who can never decide what to watch. A
          job board for freshers tired of “experience required”. A music site,
          a tournament home — each one shipped, live, and used.
        </p>
      </section>

      {/* Selected work */}
      <section className="overlay work-overlay ov-work">
        <div className="work-head">
          <div className="label">Selected work</div>
          <h2>
            Four sites, <span className="accent-it">live</span> right now
          </h2>
        </div>
        <WorkCarousel interactive={section === "work"} />
      </section>

      {/* Favourites */}
      <section className="overlay ov-favourites" style={{ justifyContent: "flex-end", paddingBottom: "8vh" }}>
        <div className="label">My favourites</div>
        <h2 style={{ fontSize: "clamp(30px, 4.6vw, 54px)" }}>
          The wall that became <span className="accent-it">CineOrbit</span>
        </h2>
        <p className="lede">
          I love films and series enough to build a whole platform around
          finding the next one legally.
        </p>
      </section>

      {/* Guestbook stars */}
      <section className="overlay stars-overlay ov-stars">
        <Guestbook interactive={section === "stars"} />
      </section>

      {/* Next one's yours */}
      <section className="overlay ov-next">
        <h2>
          Next one&rsquo;s <span className="accent-it">yours</span>
        </h2>
      </section>

      {/* Finale */}
      <section
        className="overlay ov-finale"
        style={{ justifyContent: "flex-end", paddingBottom: "10vh" }}
      >
        <div className="label">Contact</div>
        <h2>
          Let&rsquo;s <span className="accent-it">take off</span>
        </h2>
        <p className="lede">
          Tell me about your business and what you want it to do online.
          I&rsquo;ll reply with a straight plan and a fair price.
        </p>
        <div
          className="cta-row"
          style={{ pointerEvents: section === "finale" ? "auto" : "none" }}
        >
          <a className="pill" href={`mailto:${links.email}?subject=My%20website%20project`}>
            Tell me about yours
          </a>
          <a className="pill ghost" href="/about">
            About me
          </a>
          <a className="pill ghost" href={links.fiverr} target="_blank" rel="noreferrer">
            Hire me on Fiverr
          </a>
        </div>
        <p className="credits" style={{ pointerEvents: section === "finale" ? "auto" : "none" }}>
          © 2026 Aiman Uddin Siam. Built in Bangladesh. · “Small church” by
          mthirshath, “Low Poly Black Castle” by Bl4ckGh0st, “Starry night
          sky” by Aliaksandr.melas — CC Attribution · “Simple grass chunks” by 3dhdscan, “Tileable
          Stylized Wooden Floor Texture” by JennyB, “Historic Pillar” by
          PionX, “Metal hanging lantern” by Qwert Models, “Stylized clouds” by lavakongen, “Fireball” by DaBoRi, “Pink Beach Skybox” by skybox3dArchitect, “Free Rock Assets Pack” by JonhGillessen, “Low
          Poly Airliner” by Mauro3D, “Sakura Tree 01” by Jogoss, “Pine Tree” by Wersaus33, “Generic grass” by Aartee, “Grass” by Cosmic_dust, “Flower” by alexerhart, “Flowering Plant” by yanix, “Coconut Palm” by iGauravRajput, “Street Lamp” by kotelev, “Old table” by EricKos, “Mosswood chair” by iGauravRajput, “Victorian Bookshelf” by Jonnie, “moon” by Waiz — CC
          Attribution · “Birds” by Zacxophone, Sketchfab Standard · “Wooden Park Bench” by TheMadraver, CC Attribution · “Slate Stepping Stones” by Oyugi Mark, CC BY 4.0 · Poster images via TMDB, © respective owners; not endorsed or certified by TMDB
        </p>
      </section>
    </div>
  );
}
