"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import Scene from "./Scene";
import SafeBoundary from "./ErrorBoundary";
import { TopBar, CreditsMarquee } from "./Chrome";
import { projects, favourites, seedStars, links, type StarEntry } from "@/lib/data";
import { scrollStore } from "@/lib/store";
import { ambient } from "@/lib/ambient";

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

/* Selected work, Room 1 of the palace: split panel — device
   mockup (laptop/tablet/mobile) on one side, description on the
   other, no overlap with the 3D poster behind. BOTH scrolling
   (scrollIndex from the journey progress) and the arrows advance
   one project at a time; arrows also scroll the page to that
   project's stop so scroll + camera + card stay in sync. */
function WorkWall({ interactive, scrollIndex }: { interactive: boolean; scrollIndex: number }) {
  const [index, setIndex] = useState(0);
  const project = projects[index];

  useEffect(() => {
    setIndex((prev) => (prev === scrollIndex ? prev : scrollIndex));
    scrollStore.projectIndex = scrollIndex;
  }, [scrollIndex]);

  const go = (next: number) => {
    const i = (next + projects.length) % projects.length;
    setIndex(i);
    scrollStore.projectIndex = i;
    // scroll the journey to this project's stop (0.28 .. 0.346)
    window.dispatchEvent(
      new CustomEvent("project-jump", { detail: 0.28 + i * 0.022 })
    );
  };

  return (
    <div className="work-wall-ui">
      <article
        className="work-split"
        key={project.name}
        style={{ pointerEvents: interactive ? "auto" : "none", ["--proj-accent" as string]: project.accent }}
      >
        {/* mockup lives in a frame ON the hall wall (3D scene);
            this panel sits beside it, never on top of the model */}
        <div className="work-desc">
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
            <a className="visit" href={project.url} target="_blank" rel="noreferrer">
              Visit live site ↗
            </a>
            <a href="/work">All work</a>
          </div>
        </div>
      </article>
      <div
        className="carousel-nav"
        style={{ pointerEvents: interactive ? "auto" : "none" }}
      >
        <button onClick={() => go(index - 1)} aria-label="Previous project">←</button>
        <div className="dots">
          {projects.map((p, i) => (
            <button
              key={p.name}
              className={i === index ? "dot on" : "dot"}
              onClick={() => go(i)}
              aria-label={`Show ${p.name}`}
            />
          ))}
        </div>
        <button onClick={() => go(index + 1)} aria-label="Next project">→</button>
      </div>
      <p className="work-hint">
        {index === projects.length - 1
          ? "Keep scrolling — through the door to the movies room ↓"
          : "Scroll or tap the arrows — next project"}
      </p>
    </div>
  );
}

function SoundToggle() {
  // Default ON; browsers block audio before interaction, so the
  // engine starts on the visitor's first touch/click/key/scroll.
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!on) return;
    const start = () => { ambient.start(); ambient.setProgress(scrollStore.progress); };
    start();
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, start, { passive: true }));
    const id = setInterval(() => ambient.setProgress(scrollStore.progress), 120);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, start));
      clearInterval(id);
    };
  }, [on]);
  return (
    <button
      className="sound-toggle"
      aria-pressed={on}
      aria-label={on ? "Sound on, tap to mute" : "Sound off, tap to unmute"}
      title={on ? "Sound on" : "Sound off"}
      onClick={() => {
        if (on) { ambient.stop(); setOn(false); }
        else { ambient.start(); ambient.setProgress(scrollStore.progress); setOn(true); }
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none" />
        {on ? (<><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.4 5.6a9 9 0 0 1 0 12.8" /></>) : (<><line x1="16" y1="9" x2="22" y2="15" /><line x1="22" y1="9" x2="16" y2="15" /></>)}
      </svg>
    </button>
  );
}

type Quality = "high" | "low";
function detectQuality(): Quality {
  try {
    const saved = localStorage.getItem("aiman-graphics");
    if (saved === "high" || saved === "low") return saved;
  } catch { /* ignore */ }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  const mem = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  const conn = nav.connection;
  const mobile = window.innerWidth < 820;
  // Low-end phones/tablets start in Low so the palace stays smooth;
  // the visitor can switch to High any time (choice is remembered).
  if (mem <= 4 || cores <= 4 || conn?.saveData || /2g|3g/.test(conn?.effectiveType ?? "")) return "low";
  if (mobile && (mem <= 6 || cores <= 6)) return "low";
  return "high";
}

function LaptopDesktop({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="laptop-desktop-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Aiman's laptop">
      <div className="laptop-desktop" onClick={(e) => e.stopPropagation()}>
        <div className="laptop-desktop-bar">
          <span className="ld-dot" /><span className="ld-dot" /><span className="ld-dot" />
          <strong>AimanOS — my desk</strong>
          <button className="laptop-desktop-close" onClick={onClose} aria-label="Close laptop">✕</button>
        </div>
        <p className="laptop-desktop-sub">You opened my laptop. Pick a project, or say hello:</p>
        <div className="laptop-desktop-grid">
          {projects.map((pr) => (
            <a key={pr.name} href={pr.url} target="_blank" rel="noreferrer">
              <strong>{pr.name}</strong><span>{pr.kind}</span>
            </a>
          ))}
        </div>
        <div className="laptop-desktop-links">
          <a href={`mailto:${links.email}?subject=My%20website%20project`}>Email me</a>
          <a href={links.fiverr} target="_blank" rel="noreferrer">Hire me on Fiverr</a>
          <a href="https://t.me/au_siaam" target="_blank" rel="noreferrer">Telegram</a>
          <a href={links.github} target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </div>
    </div>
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
  const [cinemaIndex, setCinemaIndex] = useState(0);
  const [projectIndex, setProjectIndex] = useState(0);
  const mobile = useMemo(
    () => typeof window !== "undefined" && window.innerWidth < 820,
    []
  );
  const [quality, setQuality] = useState<Quality>("high");
  const [laptopOpen, setLaptopOpen] = useState(false);
  const baseDpr = quality === "low" ? 0.75 : mobile ? 1 : 1.25;
  const [dpr, setDpr] = useState(1);
  useEffect(() => { setQuality(detectQuality()); }, []);
  useEffect(() => { setDpr(baseDpr); }, [baseDpr]);
  // Adaptive: if frames stay slow, step resolution down (never below
  // 0.6) so scrolling stays smooth on weak GPUs. Resets on toggle.
  useEffect(() => {
    let frames = 0, last = performance.now(), raf = 0, stopped = false;
    const tick = (now: number) => {
      if (stopped) return;
      frames++;
      if (now - last >= 2000) {
        const fps = (frames * 1000) / (now - last);
        frames = 0; last = now;
        if (fps < 34) setDpr((d) => Math.max(0.6, Math.round((d - 0.15) * 100) / 100));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, [quality]);
  useEffect(() => {
    const open = () => setLaptopOpen(true);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setLaptopOpen(false); };
    window.addEventListener("laptop-open", open);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("laptop-open", open); window.removeEventListener("keydown", esc); };
  }, []);
  const chooseQuality = (q: Quality) => {
    setQuality(q);
    try { localStorage.setItem("aiman-graphics", q); } catch { /* ignore */ }
  };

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

    const onProjectJump = (e: Event) => {
      const p = (e as CustomEvent<number>).detail;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = p * max;
      if (lenis) lenis.scrollTo(y, { duration: 1.4 });
      else window.scrollTo({ top: y, behavior: "smooth" });
    };
    window.addEventListener("project-jump", onProjectJump);

    /* Arrow/WASD drive: holding ↑/W walks the character AND the whole
       journey forward into the palace; ↓/S turns him around and walks
       back toward the camera. Velocity eases in/out like real walking
       instead of jumping. (←/→ strafe is handled by the Walker.) */
    const driveKeys = new Set<string>();
    const isTyping = () => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    };
    const driveDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "s"].includes(k) || isTyping()) return;
      if (k.startsWith("arrow")) e.preventDefault();
      driveKeys.add(k);
    };
    const driveUp = (e: KeyboardEvent) => driveKeys.delete(e.key.toLowerCase());
    const driveBlur = () => driveKeys.clear();
    window.addEventListener("keydown", driveDown);
    window.addEventListener("keyup", driveUp);
    window.addEventListener("blur", driveBlur);
    let driveVel = 0; // px per second, signed
    let driveLast = performance.now();
    let driveRaf = 0;
    const driveTick = (now: number) => {
      driveRaf = requestAnimationFrame(driveTick);
      const dt = Math.min((now - driveLast) / 1000, 0.05);
      driveLast = now;
      const fwd = driveKeys.has("arrowup") || driveKeys.has("w");
      const back = driveKeys.has("arrowdown") || driveKeys.has("s");
      const target = (fwd ? 1 : 0) - (back ? 1 : 0);
      const maxSpeed = window.innerHeight * 1.35; // px/s — a brisk walk
      const accel = window.innerHeight * 2.4;
      if (target !== 0) {
        driveVel += Math.sign(target) * accel * dt;
        driveVel = Math.max(-maxSpeed, Math.min(maxSpeed, driveVel));
      } else {
        // ease to a stop, no sudden halt
        const dec = accel * 1.4 * dt;
        driveVel = Math.abs(driveVel) <= dec ? 0 : driveVel - Math.sign(driveVel) * dec;
      }
      if (driveVel === 0) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.max(0, Math.min(max, window.scrollY + driveVel * dt));
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    };
    driveRaf = requestAnimationFrame(driveTick);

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
              p < 0.07 ? "hero"
              : p < 0.2 ? "what"
              : p < 0.26 ? "hall"
              : p < 0.365 ? "work"
              : p < 0.475 ? "favourites"
              : p < 0.55 ? "office"
              : p < 0.64 ? "history"
              : p < 0.71 ? "services"
              : p < 0.785 ? "contact"
              : p < 0.875 ? "stars"
              : p < 0.93 ? "next"
              : "finale";
            setSection((prev) => (prev === next ? prev : next));
            // cinema gallery: which poster the scroll camera is on
            const ci = Math.round(
              Math.min(1, Math.max(0, (p - 0.39) / 0.075)) *
                (favourites.length - 1)
            );
            setCinemaIndex((prev) => (prev === ci ? prev : ci));
            // projects: scrolling through the work range walks them one by one
            const pi = Math.round(
              Math.min(1, Math.max(0, (p - 0.28) / 0.066)) * (projects.length - 1)
            );
            setProjectIndex((prev) => (prev === pi ? prev : pi));
          },
        },
      });

      // Each overlay fades in, holds, and is FULLY gone before the
      // next stage starts — no two overlays ever overlap on screen.
      const show = (sel: string, at: number, until: number) => {
        const fade = Math.min(1.6, (until - at) / 3);
        tl.fromTo(sel, { autoAlpha: 0, y: 46 }, { autoAlpha: 1, y: 0, duration: fade }, at)
          .to(sel, { autoAlpha: 0, y: -40, duration: fade }, until - fade);
      };

      // hero starts visible, fades as the camera moves in
      tl.fromTo(
        ".ov-hero",
        { autoAlpha: 1, y: 0 },
        { autoAlpha: 0, y: -60, duration: 4, immediateRender: true },
        5
      );
      show(".ov-what", 8.5, 15);
      show(".ov-hall", 20.5, 25);
      show(".ov-work", 26.5, 35.8);
      show(".ov-favourites", 38, 46.8);
      show(".ov-office", 48.5, 50.6);
      show(".ov-history", 56, 59.5);
      show(".ov-services", 64.5, 67.5);
      show(".ov-contact", 71.5, 73.6);
      show(".ov-stars", 83.5, 88);
      show(".ov-next", 89.5, 92.5);
      tl.fromTo(
        ".ov-finale",
        { autoAlpha: 0, y: 46 },
        { autoAlpha: 1, y: 0, duration: 3.4 },
        93.5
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
      cancelAnimationFrame(driveRaf);
      window.removeEventListener("keydown", driveDown);
      window.removeEventListener("keyup", driveUp);
      window.removeEventListener("blur", driveBlur);
      window.removeEventListener("project-jump", onProjectJump);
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
      <SoundToggle />
      <div className="graphics-toggle" role="group" aria-label="Graphics quality">
        <span>Graphics</span>
        <button className={quality === "high" ? "on" : ""} onClick={() => chooseQuality("high")} aria-pressed={quality === "high"}>High</button>
        <button className={quality === "low" ? "on" : ""} onClick={() => chooseQuality("low")} aria-pressed={quality === "low"}>Low</button>
      </div>
      <LaptopDesktop open={laptopOpen} onClose={() => setLaptopOpen(false)} />
      {(section === "office" || section === "contact") && !laptopOpen && (
        <button className="laptop-hint" onClick={() => setLaptopOpen(true)}>💻 Click the laptop on the desk</button>
      )}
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
            key={quality}
            shadows={quality === "high"}
            dpr={dpr}
            gl={{ antialias: quality === "high" && !mobile, powerPreference: "high-performance", stencil: false }}
            onCreated={({ gl }) => {
              gl.toneMappingExposure = 1.12;
              // Shadow map re-renders only when Rig asks (outdoors,
              // every few frames) — indoors it stays frozen, which
              // removes a full extra scene render per frame.
              gl.shadowMap.autoUpdate = false;
              gl.shadowMap.needsUpdate = true;
            }}
            camera={{ fov: mobile ? 64 : 46, near: 0.1, far: 420, position: [0, 5.6, 27] }}
          >
            <Suspense fallback={null}>
              <Scene mobile={mobile} lite={quality === "low"} />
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
        <p className="hero-tag">
          Web developer in Chattogram, Bangladesh — I build fast, modern
          websites for businesses.
        </p>
        <div className="scroll-cue">
          Scroll
          <i />
        </div>
        <div className="controls-hint">Scroll to walk · ← ↑ ↓ → / WASD move him · mouse turns him</div>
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
        <div className="label">Inside the palace</div>
        <h2>
          Seven rooms, everything built for <span className="accent-it">someone</span>
        </h2>
        <p className="lede">
          Projects, movies, my office, my story, services and contact —
          room by room, then the guestbook under the stars. Everything in
          here was shipped, live, and used.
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
        <WorkWall interactive={section === "work"} scrollIndex={projectIndex} />
      </section>

      {/* Cinema gallery — scrolling walks the camera poster to poster */}
      <section className="overlay ov-favourites">
        <div className="cinema-caption">
          <div className="label">My favourites · keep scrolling</div>
          <h2 key={favourites[cinemaIndex].title}>
            {favourites[cinemaIndex].title}
          </h2>
          <div className="cinema-count">
            {String(cinemaIndex + 1).padStart(2, "0")} / {String(favourites.length).padStart(2, "0")}
            {cinemaIndex === favourites.length - 1
              ? " · the wall that became CineOrbit"
              : ""}
          </div>
        </div>
      </section>

      {/* Room 3 office */}
      <section className="overlay ov-office">
        <div className="label">Room 3 · My office</div>
        <h2>
          Aiman Uddin <span className="accent-it">Siam</span>
        </h2>
        <p className="lede">
          Web developer in Chattogram, Bangladesh. I build fast, modern
          websites for businesses — React and Next.js, from first sketch to
          a live site your customers can actually use.
        </p>
      </section>

      {/* Room 4 history + skills */}
      <section className="overlay ov-history">
        <div className="label">Room 4 · History &amp; skills</div>
        <h2>
          Navy to <span className="accent-it">code</span>, step by step
        </h2>
        <p className="lede">
          Bangladesh Navy (2021–2024), Programming Hero, a paid web dev
          internship at Growthly IT — now building live sites as a freelancer.
          React, Next.js, TypeScript, Tailwind, Supabase, Three.js.
        </p>
      </section>

      {/* Room 5 services */}
      <section className="overlay ov-services">
        <div className="label">Room 5 · Services</div>
        <h2>
          Honest work, <span className="accent-it">honest prices</span>
        </h2>
        <p className="lede">
          Business website from $80. Bug fixes from $30. Full-stack apps
          with auth and databases from $80 — fixed price, agreed up front.
        </p>
      </section>

      {/* Room 6 contact */}
      <section className="overlay ov-contact">
        <div className="label">Room 6 · Contact</div>
        <h2>
          Tell me about <span className="accent-it">yours</span>
        </h2>
        <p className="lede">
          ausiaam83@gmail.com · Fiverr: aimanuddin · Telegram: @au_siaam.
          I reply within a day with a straight plan and a fair price.
        </p>
        <div
          className="cta-row"
          style={{ pointerEvents: section === "contact" ? "auto" : "none" }}
        >
          <a className="pill" href={`mailto:${links.email}?subject=My%20website%20project`}>
            Email me
          </a>
          <a className="pill ghost" href={links.fiverr} target="_blank" rel="noreferrer">
            Hire me on Fiverr
          </a>
          <a className="pill ghost" href="https://t.me/au_siaam" target="_blank" rel="noreferrer">
            Telegram
          </a>
        </div>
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
        <div style={{ pointerEvents: section === "finale" ? "auto" : "none" }}>
          <CreditsMarquee />
        </div>
      </section>
    </div>
  );
}
