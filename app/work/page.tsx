"use client";

import { useEffect, useRef } from "react";
import { TopBar, SiteFooter } from "@/components/Chrome";
import { projects, extraProjects } from "@/lib/data";

const all = [...projects, ...extraProjects];

export default function Work() {
  const rail = useRef<HTMLDivElement>(null!);
  const drag = useRef({ down: false, startX: 0, startScroll: 0, moved: false });

  // Gentle curve: cards tilt based on distance from the centre.
  useEffect(() => {
    const el = rail.current;
    let raf = 0;
    const update = () => {
      const mid = el.getBoundingClientRect().left + el.clientWidth / 2;
      el.querySelectorAll<HTMLElement>(".work-card").forEach((card) => {
        const r = card.getBoundingClientRect();
        const offset = (r.left + r.width / 2 - mid) / el.clientWidth;
        card.style.transform = `perspective(1100px) rotateY(${offset * -16}deg) translateY(${Math.abs(offset) * 26}px)`;
      });
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <main className="page-dark">
      <TopBar />
      <div className="page-inner">
        <div className="label" style={{ marginBottom: 20 }}>Work</div>
        <h1>
          Shipped, live, <span className="accent-it">in use</span>
        </h1>
        <p className="sub">
          Every project below is a real site you can open right now. Drag to
          explore — then click through and judge the work yourself.
        </p>

        <div
          className="drag-gallery"
          ref={rail}
          onPointerDown={(e) => {
            drag.current = {
              down: true,
              startX: e.clientX,
              startScroll: rail.current.scrollLeft,
              moved: false,
            };
            rail.current.classList.add("dragging");
          }}
          onPointerMove={(e) => {
            if (!drag.current.down) return;
            const dx = e.clientX - drag.current.startX;
            if (Math.abs(dx) > 6) drag.current.moved = true;
            rail.current.scrollLeft = drag.current.startScroll - dx;
          }}
          onPointerUp={() => {
            drag.current.down = false;
            rail.current.classList.remove("dragging");
          }}
          onPointerLeave={() => {
            drag.current.down = false;
            rail.current.classList.remove("dragging");
          }}
        >
          {all.map((p) => (
            <a
              key={p.name}
              className="work-card"
              href={p.url}
              target="_blank"
              rel="noreferrer"
              draggable={false}
              onClick={(e) => {
                if (drag.current.moved) e.preventDefault();
              }}
            >
              <div className="thumb" style={{ background: p.surface }}>
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt={`${p.name} homepage`} draggable={false} />
                ) : (
                  <div className="mock-site" style={{ color: "#f3ede2" }}>
                    <div className="mock-kind">{p.kind}</div>
                    <div className="mock-name">{p.name}</div>
                    <div className="mock-line" style={{ background: p.accent }} />
                  </div>
                )}
              </div>
              <div className="meta">
                <div className="kind">{p.kind}</div>
                <h3>{p.name}</h3>
                <p>{p.description}</p>
                <div className="tags">
                  {p.tags.map((t) => (
                    <span
                      key={t}
                      style={{ borderColor: "rgba(243,237,226,0.3)", color: "var(--ink-dim)" }}
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <div className="visit">Visit live site ↗</div>
              </div>
            </a>
          ))}
        </div>
        <p className="sub" style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase" }}>
          ← Drag to explore →
        </p>
      </div>
      <SiteFooter />
    </main>
  );
}
