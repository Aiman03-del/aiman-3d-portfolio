"use client";

import { useEffect } from "react";

/**
 * Last-resort fallback if something outside the 3D scene's own error
 * boundaries still breaks. Styled like the loading screen so it feels
 * like part of the site, not a browser error page.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.warn("[error-page]", error);
  }, [error]);

  return (
    <main
      style={{
        position: "fixed",
        inset: 0,
        background: "#0a0a0c",
        color: "var(--ink)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "90px 22px 60px",
        gap: 18,
      }}
    >
      <div className="label">Aiman Uddin Siam</div>
      <h1
        className="serif"
        style={{ fontSize: "clamp(34px, 6vw, 58px)", lineHeight: 1.12 }}
      >
        Something drifted <span className="accent-it">off course</span>
      </h1>
      <p
        style={{
          maxWidth: 460,
          fontSize: 15,
          lineHeight: 1.65,
          color: "var(--ink-dim)",
        }}
      >
        A piece of this page failed to load. Give it another try — if it
        keeps happening, the plain pages below still work.
      </p>
      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          justifyContent: "center",
          marginTop: 8,
        }}
      >
        <button type="button" className="pill" onClick={() => reset()}>
          Try again
        </button>
        <a className="pill ghost" href="/about">
          About me
        </a>
        <a className="pill ghost" href="/work">
          My work
        </a>
      </div>
    </main>
  );
}
